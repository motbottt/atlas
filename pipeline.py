"""Rebuild from source to capture revisions to historical observations."""

import csv, json, sqlite3, sys, math
from pathlib import Path
from urllib.request import urlopen
from datetime import date

BASE = "https://files.zillowstatic.com/research/public_csvs/"
URLS = {
    "zhvi": BASE + "zhvi/Metro_zhvi_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv",
    "zori": BASE + "zori/Metro_zori_uc_sfrcondomfr_sm_month.csv",
    "rate": "https://fred.stlouisfed.org/graph/fredgraph.csv?id=MORTGAGE30US",
}


def read_series(path, ids):
    data = {}
    with path.open(encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            key = int(row["RegionID"])
            if key not in ids:
                continue
            for col, v in row.items():
                if not col.startswith("20") or col < "2015" or not v:
                    continue
                k = key, date.fromisoformat(col).replace(day=1).isoformat()
                if k in data or not math.isfinite(float(v)) or float(v) <= 0:
                    raise ValueError(k)
                data[k] = float(v)
    return data


def build(db):
    db.execute("PRAGMA foreign_keys=ON")
    db.executescript(Path("model.sql").read_text())
    with open("markets.csv") as f:
        rows = csv.reader(f)
        next(rows)
        db.executemany("INSERT INTO dim_market VALUES(?,?,?,?)", rows)
    markets = db.execute("select * from dim_market order by name").fetchall()
    ids = {r[0] for r in markets}
    h, r = [read_series(Path("raw", s + ".csv"), ids) for s in ["zhvi", "zori"]]
    end = min(max(t for i, t in d) for d in (h, r))
    db.executemany(
        "INSERT INTO fact_housing VALUES(?,?,?,?)",
        [(i, t, h[i, t], r[i, t]) for i, t in sorted(h.keys() & r.keys()) if t <= end],
    )
    with open("raw/rate.csv") as f:
        db.executemany(
            "INSERT INTO fact_rate VALUES(?,?)",
            [
                (
                    date.fromisoformat(v["observation_date"]).isoformat(),
                    float(v["MORTGAGE30US"]),
                )
                for v in csv.DictReader(f)
                if v["MORTGAGE30US"] not in ["", "."]
            ],
        )
    day, rate = db.execute(
        "SELECT * FROM fact_rate WHERE substr(day,1,7)<=? ORDER BY day DESC LIMIT 1",
        (end[:7],),
    ).fetchone()
    if day[:7] != end[:7] or not 0 < rate < 30:
        raise ValueError("Rate does not match report month")
    data = []
    for i, name, x, y in markets:
        hist = db.execute(
            "select round(value),round(rent) from fact_housing where id=? and month between date(?,'-48 months') and ? order by month",
            (i, end, end),
        ).fetchall()
        if len(hist) != 49:
            raise ValueError((name, len(hist)))
        stats = db.execute(
            "select gross,appreciation,rent_growth,score,position from market_ranks where id=? and month=?",
            (i, end),
        ).fetchone()
        data.append(
            dict(
                name=name,
                x=x,
                y=y,
                history=[[int(v), int(z)] for v, z in hist],
                **dict(
                    zip(
                        ["gross", "growth", "rg", "score", "rank"],
                        [round(v, 4) for v in stats],
                    )
                )
            )
        )
    if len(data) != 99:
        raise ValueError("Unexpected cohort")
    cursor = db.execute("SELECT * FROM annual_review ORDER BY month")
    fields = [c[0] for c in cursor.description]
    review = [dict(zip(fields, row)) for row in cursor]
    if not review:
        raise ValueError("No complete annual comparisons")
    return dict(month=end[:7], rate=rate, day=day, markets=data, review=review)


if __name__ == "__main__":
    Path("raw").mkdir(exist_ok=True)
    if "--offline" not in sys.argv:
        for key, url in URLS.items():
            with urlopen(url, timeout=90) as response:
                Path("raw", key + ".csv").write_bytes(response.read())
    tmp = Path("build.sqlite")
    tmp.unlink(missing_ok=True)
    db = sqlite3.connect(tmp)
    with db:
        result = build(db)
    print(
        db.execute("SELECT count(*) FROM fact_housing").fetchone(),
        result["month"],
        result["rate"],
    )
    db.close()
    out = Path("docs/data.tmp")
    out.write_text(
        "const atlas = "
        + json.dumps(result, separators=(",", ":")).replace("<", r"\u003c")
        + ";\n"
    )
    tmp.replace("atlas.sqlite")
    out.replace("docs/data.js")
