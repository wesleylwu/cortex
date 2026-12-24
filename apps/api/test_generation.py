import io
import json
import os
import unittest
from unittest.mock import patch

from fastapi import HTTPException

import main


class Generation(unittest.TestCase):
    def setUp(self):
        self.settings = main.Settings(
            template="Exam Prep", instructions="Explain light", depth="Standard",
            order="Topic", include=["Practice questions"], supplemental=False,
        )
        self.section = dict(
            title="Energy", text="Plants use light.", question="What do plants use?",
            answer="Light", supplement="This is extra.",
            evidence=[dict(passage=0, excerpt="Plants use light energy")],
        )

    def run_model(self, keys):
        draft = {"title": "Plant review", "sections": [self.section]}
        fixture = {"candidates": [{"content": {"parts": [{"text": json.dumps(draft)}]}}]}
        with patch.dict(os.environ, GEMINI_API_KEY="fixture"), patch.object(
            main, "urlopen", return_value=io.BytesIO(json.dumps(fixture).encode())
        ) as send:
            result = main.generate([main.PRACTICE[k] for k in keys], self.settings)
            request = send.call_args.args[0]
            payload = json.loads(request.data)
            self.assertEqual(payload["generationConfig"], {"responseMimeType": "application/json"})
            self.assertIn('"evidence"', payload["systemInstruction"]["parts"][0]["text"])
            self.assertIn("Explain light", request.data.decode())
            self.assertNotIn("fixture", request.full_url)
            return result

    def test_structured_guide(self):
        self.assertEqual(self.run_model(["notes:0"]).sections[0].supplement, "")

    def test_fabricated_quote(self):
        self.section["evidence"][0]["excerpt"] = "invented quotation"
        with self.assertRaises(HTTPException):
            self.run_model(["notes:0"])

    def test_incomplete_coverage(self):
        with self.assertRaises(HTTPException):
            self.run_model(["notes:0", "slides:0"])

    def test_no_key(self):
        with patch.dict(os.environ, GEMINI_API_KEY=""), self.assertRaises(HTTPException) as exc:
            main.generate(["notes"], self.settings)
        self.assertEqual(exc.exception.status_code, 503)

    def test_only_practice(self):
        from starlette.requests import Request
        request = Request({"type":"http","headers":[(b"origin",b"chrome-extension://"+b"a"*32)]})
        for consent, key in [(False, "notes:0"),(True, "upload:0")]:
            data = main.PracticeRequest(consent=consent, passages=[key], settings=self.settings)
            with patch.object(main,"generate") as provider, self.assertRaises(HTTPException):
                main.practice(data, request)
            provider.assert_not_called()

    def test_invalid_citation_index(self):
        self.section["evidence"][0]["passage"] = 8
        with self.assertRaises(HTTPException):
            self.run_model(["notes:0"])


class PdfGeneration(unittest.TestCase):
    def setUp(self):
        from starlette.requests import Request
        self.request = Request({"type": "http", "headers": [(b"origin", b"chrome-extension://" + b"a" * 32)]})
        self.data = main.PdfRequest(
            consent=True, public_or_synthetic=True,
            pages=[main.PdfPage(document=1, page=2, text="Synthetic passage A"),
                   main.PdfPage(document=2, page=2, text="Synthetic passage B")],
            settings=main.Settings(template="Custom", instructions="Compare the examples",
                depth="Standard", order="Topic", include=[], supplemental=False),
        )

    def test_passage_changes_reach_provider(self):
        with patch.object(main, "generate") as provider:
            main.pdf_guide(self.data, self.request)
            texts, settings, positions = provider.call_args.args
            self.assertEqual(texts, ["Synthetic passage A", "Synthetic passage B"])
            self.assertEqual(positions, [{"document": 1, "page": 2}, {"document": 2, "page": 2}])
            self.assertEqual(settings.instructions, "Compare the examples")
            self.data.pages[1].text = "Revised example"
            main.pdf_guide(self.data, self.request)
            self.assertEqual(provider.call_args.args[0][1], "Revised example")

    def test_refusal_before_provider(self):
        for changes in [
            {"consent": False}, {"public_or_synthetic": False},
            {"pages": self.data.pages * 2},
            {"pages": [main.PdfPage(document=i, page=1, text="x"*31000) for i in (1, 2)]},
        ]:
            with self.subTest(case=list(changes)), patch.object(main, "generate") as provider:
                with self.assertRaises(HTTPException):
                    main.pdf_guide(self.data.model_copy(update=changes), self.request)
                provider.assert_not_called()

    def test_reject_file_metadata(self):
        with self.assertRaises(ValueError):
            main.PdfPage(document=1, page=1, text="Synthetic passage", filename="private.pdf")

    def test_network_error(self):
        with patch.dict(os.environ, GEMINI_API_KEY="fixture"), patch.object(
            main, "urlopen", side_effect=TimeoutError()
        ), self.assertRaises(HTTPException) as exc:
            main.pdf_guide(self.data, self.request)
        self.assertEqual(exc.exception.status_code, 502)

    def test_website_requires_server_credentials_and_approved_material(self):
        from starlette.requests import Request
        import tempfile
        from pathlib import Path
        headers = [(b"authorization", b"Bearer test"), (b"x-owner", b"alice")]
        authorized = Request({"type": "http", "headers": headers + [(b"x-job", b"a" * 36)]})
        usage = Request({"type": "http", "headers": headers})
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        main.app.state.jobs = main.Jobs(Path(folder.name) / "jobs.db")
        self.addCleanup(delattr, main.app.state, "jobs")
        with patch.dict(os.environ, CORTEX_WEB_SECRET="test"):
            for request, data in [
                (self.request, self.data),
                (authorized, self.data.model_copy(update={"consent": False})),
                (authorized, self.data.model_copy(update={"public_or_synthetic": False})),
            ]:
                with self.assertRaises(HTTPException) as error:
                    main.website(data, request)
                self.assertEqual(error.exception.status_code, 403)
            self.assertEqual(main.status(usage)["used"], 0)
            main.website(self.data, authorized)
            self.assertEqual(main.status(usage)["used"], 1)
            self.assertEqual(main.cancel(authorized)["state"], "cancelled")
