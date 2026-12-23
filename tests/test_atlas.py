import json
import sqlite3
import unittest
from pathlib import Path


class AtlasTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.executescript(Path("model.sql").read_text())

    def test_calendar_join_skips_missing_year(self):
        self.db.executemany(
            "insert into fact_housing values(?,?,?,?)",
            [(1, "2023-01-01", 100000, 1000), (1, "2024-02-01", 110000, 1100)],
        )
        self.assertEqual(
            self.db.execute("select count(*) from market_ranks").fetchone()[0], 0
        )

    def test_rank_and_growth(self):
        for i, value, rent in [(1, 110000, 1100), (2, 100000, 500)]:
            self.db.executemany(
                "insert into fact_housing values(?,?,?,?)",
                [(i, "2023-01-01", 100000, 1000), (i, "2024-01-01", value, rent)],
            )
        row = self.db.execute(
            "select id,gross,round(appreciation),score from market_ranks where position=1"
        ).fetchone()
        self.assertEqual(row, (1, 12, 10, 100))

    def test_bad_price_fails(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("insert into fact_housing values(1,'2023-01-01',0,10)")

    def test_release(self):
        data = json.loads(
            Path("docs/data.js")
            .read_text()
            .strip()
            .removeprefix("const atlas = ")
            .removesuffix(";")
        )
        self.assertEqual(data["day"][:7], data["month"])
        markets = data["markets"]
        self.assertEqual(sorted(m["rank"] for m in markets), list(range(1, 100)))
        for m in markets:
            self.assertEqual(len(m["history"]), 49)
            self.assertTrue(0 <= m["score"] <= 100)
            price, rent = m["history"][-1]
            self.assertAlmostEqual(m["gross"], 1200 * rent / price, delta=0.01)
            self.assertAlmostEqual(
                m["growth"], 100 * (price / m["history"][-13][0] - 1), delta=0.01
            )
