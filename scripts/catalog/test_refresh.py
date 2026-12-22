import contextlib
import io
import json
import os
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

import refresh

NOW = datetime(2026, 12, 22, 9, tzinfo=timezone.utc)
FORBIDDEN = RuntimeError("403 Client Error:\nForbidden")


def offer(status, expires, **extra):
    return {"status": status, "updatedAt": "2026-12-16", "expiresAt": expires, **extra}


class OutageTests(unittest.TestCase):
    def test_an_outage_is_a_warning_while_verified_records_remain(self):
        outage = refresh.assess_outage("City of Winnipeg", {"for-sale"}, [offer("for-sale", "2026-12-26T00:00:00Z")], FORBIDDEN, NOW)
        self.assertEqual((outage["lapsed"], outage["records"], outage["checked"], outage["until"]), ([], 1, "2026-12-16", "2026-12-26T00:00:00Z"))
        self.assertNotIn("\n", outage["error"])

    def test_an_outage_is_a_failure_once_the_records_expire(self):
        for records in [[offer("for-sale", "2026-12-22T09:00:00Z")], []]:
            self.assertEqual(refresh.assess_outage("City of Winnipeg", {"for-sale"}, records, FORBIDDEN, NOW)["lapsed"], ["for-sale"])

    def test_one_tenure_expiring_is_a_failure_while_the_other_is_still_shown(self):
        # Sales outlive rentals by five days, which must not hide that every rental has gone.
        records = [offer("for-rent", "2026-12-21T00:00:00Z"), offer("for-sale", "2026-12-26T00:00:00Z")]
        self.assertEqual(refresh.assess_outage("Metrolist", {"for-rent", "for-sale"}, records, FORBIDDEN, NOW)["lapsed"], ["for-rent"])

    def test_the_limit_is_the_last_offer_of_the_first_tenure_to_run_out(self):
        records = [offer("for-rent", "2026-12-23T00:00:00Z"), offer("for-rent", "2026-12-25T00:00:00Z"), offer("for-sale", "2026-12-28T00:00:00Z")]
        self.assertEqual(refresh.assess_outage("Metrolist", {"for-rent", "for-sale"}, records, FORBIDDEN, NOW)["until"], "2026-12-25T00:00:00Z")

    def test_directory_records_do_not_expire(self):
        outage = refresh.assess_outage("City of Toronto", {"housing-directory"}, [{"status": "housing-directory", "updatedAt": "2026-01-01"}], FORBIDDEN, NOW)
        self.assertEqual((outage["lapsed"], outage["until"]), ([], None))


class RunTests(unittest.TestCase):
    """The whole refresh with invented publishers and a temporary snapshot."""
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.target = self.folder / "properties.json"
        self.today = datetime.now(timezone.utc)

    def record(self, uid, source, days):
        return {"id": uid, "title": uid, "address": "1 Elm St", "city": "Winnipeg", "province": "MB", "neighbourhood": None, "kind": "House",
                "status": "for-sale", "price": 1.0, "pricePeriod": "sale", "bedrooms": [], "features": [], "description": "House",
                "source": source, "sourceUrl": {"City of Winnipeg": "https://www.winnipeg.ca/x", "City of Saskatoon": "https://www.saskatoon.ca/x"}[source],
                "latitude": None, "longitude": None, "imageUrl": None, "updatedAt": self.today.date().isoformat(),
                "expiresAt": (self.today + timedelta(days=days)).isoformat()}

    def refresh(self, previous_days, saskatoon_works=True):
        def winnipeg(get):
            raise FORBIDDEN
        def saskatoon(get):
            if not saskatoon_works:
                raise FORBIDDEN
            return [self.record("ssk-1", "City of Saskatoon", 5)]
        self.target.write_text(json.dumps([self.record("wpg-1", "City of Winnipeg", previous_days)]), encoding="utf-8")
        sources = {winnipeg: ("City of Winnipeg", {"for-sale"}), saskatoon: ("City of Saskatoon", {"for-sale"})}
        files = {"GITHUB_OUTPUT": str(self.folder / "output"), "GITHUB_STEP_SUMMARY": str(self.folder / "summary")}
        # GitHub reads a printed ::error:: line as a real one, even from a test.
        quiet = io.StringIO()
        with patch.object(refresh, "SOURCES", sources), patch.object(refresh, "TARGET", self.target), patch.dict(os.environ, files), \
                contextlib.redirect_stderr(quiet), contextlib.redirect_stdout(quiet):
            refresh.run(keep_last_good=True)
        return (self.folder / "output").read_text(encoding="utf-8"), (self.folder / "summary").read_text(encoding="utf-8")

    def published(self):
        ids = {r["id"] for r in json.loads(self.target.read_text(encoding="utf-8"))}
        return ids & {"wpg-1", "ssk-1"}

    def test_an_outage_with_verified_records_passes_and_is_reported(self):
        output, summary = self.refresh(3)
        self.assertIn("failed=false", output)
        self.assertIn("Warning: City of Winnipeg", summary)
        self.assertEqual(self.published(), {"wpg-1", "ssk-1"})

    def test_an_outage_past_expiry_fails_after_publishing_the_other_sources(self):
        output, summary = self.refresh(-1)
        self.assertIn("failed=true", output)
        self.assertIn("Error: City of Winnipeg", summary)
        self.assertEqual(self.published(), {"ssk-1"})

    def test_every_source_failing_stops_the_run_and_keeps_the_file(self):
        with self.assertRaises(RuntimeError):
            self.refresh(3, saskatoon_works=False)
        self.assertEqual(self.published(), {"wpg-1"})
        self.assertIn("Warning: City of Winnipeg", (self.folder / "summary").read_text(encoding="utf-8"))

    def test_an_invalid_snapshot_is_never_published(self):
        with patch.object(refresh, "validate", side_effect=ValueError("invalid")), self.assertRaises(ValueError):
            self.refresh(3)
        self.assertEqual(self.published(), {"wpg-1"})


if __name__ == "__main__":
    unittest.main()
