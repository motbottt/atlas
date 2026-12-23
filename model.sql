CREATE TABLE dim_market(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, x INTEGER, y INTEGER);
CREATE TABLE fact_housing(
    id INTEGER REFERENCES dim_market, month TEXT NOT NULL,
    value REAL NOT NULL CHECK(value>0), rent REAL NOT NULL CHECK(rent>0),
    PRIMARY KEY(id,month)
);
CREATE TABLE fact_rate(day TEXT PRIMARY KEY, rate REAL NOT NULL CHECK(rate>0));
CREATE VIEW market_metrics AS
SELECT h.*, 1200.0*h.rent/h.value AS gross,
       100*(h.value/p.value-1) AS appreciation,
       100*(h.rent/p.rent-1) AS rent_growth
FROM fact_housing h LEFT JOIN fact_housing p
ON p.id=h.id AND p.month=date(h.month,'-1 year');

-- Equal weight on income proxy and price momentum, relative to the same cohort.
CREATE VIEW market_ranks AS
WITH scores AS (
    SELECT *, 50 * (percent_rank() OVER (PARTITION BY month ORDER BY gross)
                 + percent_rank() OVER (PARTITION BY month ORDER BY appreciation)) AS score
    FROM market_metrics WHERE appreciation IS NOT NULL
)
SELECT *, row_number() OVER (PARTITION BY month ORDER BY score DESC, id) AS position
FROM scores;
