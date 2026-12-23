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
