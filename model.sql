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

-- Rank before joining outcomes so next year's values cannot influence selection.
CREATE VIEW annual_review AS
WITH candidates AS (
    SELECT id, month, value, position,
           row_number() OVER (PARTITION BY month ORDER BY gross DESC, id) AS by_yield,
           row_number() OVER (PARTITION BY month ORDER BY appreciation DESC, id) AS by_growth
    FROM market_ranks
    WHERE strftime('%m',month)='11'
), outcomes AS (
    SELECT c.*, 100*(f.value/c.value-1) AS change_pct
    FROM candidates c
    LEFT JOIN fact_housing f
      ON f.id=c.id AND f.month=date(c.month,'+1 year')
)
SELECT month, count(*) AS markets,
       round(avg(change_pct),2) AS benchmark,
       round(avg(CASE WHEN position<=10 THEN change_pct END),2) AS combined,
       round(avg(CASE WHEN by_yield<=10 THEN change_pct END),2) AS income,
       round(avg(CASE WHEN by_growth<=10 THEN change_pct END),2) AS momentum
FROM outcomes
GROUP BY month
HAVING count(change_pct)=(SELECT count(*) FROM dim_market)
   AND count(*)=count(change_pct);
