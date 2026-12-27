import unittest
from datetime import datetime, timedelta, timezone

from backend.repository import _is_provider_sync_stale


class ProviderFreshnessTestSuite(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 28, 12, 0, tzinfo=timezone.utc)

    def test_recent_sync_is_not_stale(self):
        synced_at = (self.now - timedelta(hours=5, minutes=59)).isoformat()
        self.assertFalse(_is_provider_sync_stale(synced_at, now=self.now))

    def test_sync_older_than_six_hours_is_stale(self):
        synced_at = (self.now - timedelta(hours=6, seconds=1)).isoformat()
        self.assertTrue(_is_provider_sync_stale(synced_at, now=self.now))

    def test_missing_or_invalid_timestamp_is_stale(self):
        self.assertTrue(_is_provider_sync_stale(None, now=self.now))
        self.assertTrue(_is_provider_sync_stale("", now=self.now))
        self.assertTrue(_is_provider_sync_stale("not-a-timestamp", now=self.now))

    def test_naive_timestamp_is_interpreted_as_utc(self):
        synced_at = (self.now - timedelta(hours=2)).replace(tzinfo=None).isoformat()
        self.assertFalse(_is_provider_sync_stale(synced_at, now=self.now))


if __name__ == "__main__":
    unittest.main()
