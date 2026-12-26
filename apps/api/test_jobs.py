import tempfile
import unittest
from pathlib import Path

from fastapi import HTTPException
from jobs import Jobs


class Background(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "jobs.db"
        self.jobs = Jobs(self.path, account_limit=1, global_limit=3)
        self.jobs.submit("alice", "one", "Synthetic sunlight.")

    def test_restart_after_provider_checkpoint(self):
        self.jobs.step(lambda text: "draft", None)
        resumed = Jobs(self.path, account_limit=1, global_limit=3)
        resumed.step(None, lambda text, draft: '{"title":"Light"}')
        self.assertNotIn(b"Synthetic sunlight.", self.path.read_bytes())
        resumed.submit("alice", "one", "Synthetic sunlight.")
        self.assertEqual(resumed.status("alice", "one")["result"], {"title": "Light"})
        self.assertEqual(resumed.usage("alice")["used"], 1)
        with self.assertRaises(HTTPException):
            resumed.status("bob", "one")

    def test_cancel_during_generation_discards_late_response(self):
        def provider(text):
            self.jobs.cancel("alice", "one")
            return "late response"
        self.jobs.step(provider, None)
        self.assertEqual(self.jobs.status("alice", "one"), dict(state="cancelled", result=None))
        self.assertNotIn(b"Synthetic sunlight.", self.path.read_bytes())

    def test_expiry(self):
        from unittest.mock import patch
        import time
        with patch("jobs.time.time", return_value=time.time() + 3700):
            self.assertEqual(self.jobs.status("alice", "one")["state"], "expired")
        self.assertNotIn(b"Synthetic sunlight.", self.path.read_bytes())

    def test_account_and_provider_caps(self):
        with self.assertRaises(HTTPException):
            self.jobs.submit("alice", "two", "Another source")
        calls = []
        def timeout(text):
            calls.append(text)
            raise HTTPException(502)
        for _ in range(5):
            self.jobs.step(timeout, None)
        self.assertEqual(len(calls), 2)
        self.assertEqual(self.jobs.usage("alice")["used"], 1)
        self.assertEqual(self.jobs.status("alice", "one")["state"], "failed")
        self.jobs.reserve_call()
        with self.assertRaises(HTTPException):
            self.jobs.submit("bob", "two", "Another source")

    def test_restart_with_unknown_provider_outcome_does_not_resend(self):
        calls = []
        def interrupted(text):
            calls.append(text)
            raise SystemExit()
        with self.assertRaises(SystemExit):
            self.jobs.step(interrupted, None)
        resumed = Jobs(self.path)
        resumed.step(calls.append, None)
        self.assertEqual(len(calls), 1)
        self.assertEqual(resumed.status("alice", "one")["state"], "failed")

    def test_monthly_jobs_survive_cleanup_and_reset_at_utc_month_boundary(self):
        from unittest.mock import patch
        from datetime import datetime, timezone

        def midnight(month, day):
            return datetime(2027, month, day, tzinfo=timezone.utc).timestamp()

        with patch("jobs.time.time", return_value=midnight(1, 1)) as clock:
            jobs = Jobs(self.path, monthly_limit=2)
            jobs.submit("lee", "1", "First")
            jobs.submit("lee", "1", "First")
            jobs.submit("lee", "2", "Second")
            clock.return_value = midnight(1, 31)
            jobs.step(None, None)
            jobs = Jobs(self.path, monthly_limit=2)
            self.assertEqual(jobs.usage("lee")["monthly_used"], 2)
            self.assertEqual(jobs.usage("lee")["monthly_reset"], midnight(2, 1))
            with self.assertRaises(HTTPException) as limited:
                jobs.submit("lee", "3", "Third")
            self.assertEqual(limited.exception.status_code, 429)
            jobs.submit("another", "3", "Third")
            clock.return_value = midnight(2, 1)
            jobs.submit("lee", "3", "Third")
            self.assertEqual(jobs.usage("lee")["monthly_used"], 1)
