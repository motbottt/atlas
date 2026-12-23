# Atlas | U.S. housing market analytics

**When does a high rent-to-price ratio translate into positive monthly cash flow?**

Explore 99 U.S. metros using four years of housing trends, compare markets in a sortable table and test financing assumptions against the entire sample.

**[Download the interactive dashboard](https://github.com/motbottt/atlas/raw/refs/heads/main/Atlas.html)** · [SQL model](model.sql) · [Python pipeline](pipeline.py) · [Tests](tests/test_atlas.py)

Open the downloaded HTML file in a browser. It runs offline with no account, API keys or installation.

![Atlas dashboard showing a U.S. yield map, Chicago home values and metro rankings](preview.jpg)

## A 60-second walkthrough

1. Start with **Chicago**. In November 2026 it ranked second on the Atlas score. A typical monthly rent of $2,097 against a typical value of $352,617 implies a 7.14% gross yield.
2. Open **Simulator**. With 20% down, a 7.21% fixed rate, 5% vacancy and $500 in monthly operating expenses, effective rent is $1,992. Principal and interest cost $1,917. That leaves **−$425 per month** after expenses.
3. Change the rate to **6.21%**. The shortfall narrows to $237. Try increasing the down payment and watch the count of markets breaking even change.
4. Search **WI** in Rankings. Madison has a higher gross yield than Milwaukee (5.18% vs. 4.72%), but Milwaukee has stronger annual value growth (4.39% vs. 2.62%). Sort by either measure to see the trade-off.

**Why it matters** — None of the 99 markets covered the modeled costs at the starting assumptions. That result depends heavily on applying the same $500 expense estimate everywhere. Local taxes, insurance and maintenance need property-level research before drawing conclusions.

## Did the score beat a simpler rule?

The **History** tab compares the next 12 months of home value growth after ranking markets each November from 2017 through 2025. The benchmark is the equal-weight average of all 99 metros.

| Top 10 selected by | Years above benchmark | Mean gap |
| --- | ---: | ---: |
| Prior-year value growth | 8 of 9 | +2.40 pp |
| Atlas score | 8 of 9 | +2.23 pp |
| Gross yield | 6 of 9 | +0.64 pp |

**Prior-year growth alone had the largest average advantage.** The combined score adds a rental income consideration, but it did not improve average price growth in this sample. The November 2020 Atlas selection trailed the benchmark by 2.80 percentage points over the following year.

The SQL ranks before joining future outcomes and excludes incomplete cohorts. Revised data, today's fixed cohort and just nine observations limit the conclusions. These are changes in home values, not realized investment returns.

## Engineering design

| Stage | Implementation |
| --- | --- |
| Extract | Python downloads two Zillow CSVs and Freddie Mac mortgage rates via FRED. |
| Transform | Unpivot monthly observations, filter by stable region ID, align dates and join value and rent at metro-month grain. |
| Store | A local SQLite warehouse holds a market dimension, 14,125 matched housing observations in the November release and a weekly rate table. |
| Analyze | A calendar self-join calculates year-over-year changes. SQL window functions rank markets within the same month. |
| Deliver | A static dashboard reads a compact data snapshot. A separate bundler embeds styles, code, data and the map into one HTML file. |

The pipeline rebuilds the small warehouse so historical revisions flow through to the dashboard. It checks keys, positive inputs, rate coverage and 49 consecutive monthly observations per metro before replacing the published data file. A missing prior year stays null. For example, San Jose has a gap in September 2022, so the November 2026 dashboard uses a four-year window.

## Reproduce the analysis

Use Python 3.10+ with SQLite window functions. The pipeline uses the Python standard library.

```bash
python -m unittest discover -s tests
python pipeline.py
python -m unittest discover -s tests
python bundle.py
python -m http.server 8000 --directory docs
```

Visit [localhost:8000](http://localhost:8000). Run `python pipeline.py --offline` to reuse downloaded CSVs. A fresh download can change the reporting month or revise historical data. The committed dashboard preserves the reviewed snapshot.

## Definitions and sources

- **Cohort** — Fixed mainland subset of Zillow’s first 100 metro size ranks at selection time, excluding Honolulu. Locations are approximate city markers. [State outlines](https://github.com/PublicaMundi/MappingAPI/blob/master/data/geojson/us-states.json) were projected and rounded for display.
- **Gross yield proxy** — 12 × monthly [Zillow Observed Rent Index](https://www.zillow.com/research/data/) divided by the typical [Zillow Home Value Index](https://www.zillow.com/research/data/). The series cover different property mixes. Dollar inputs are rounded in the simulator. SQL uses full precision.
- **Atlas score** — Equal weights on gross yield and trailing 12-month value growth percentile ranks. Ties in the combined score are ordered by region ID. The historical comparison is exploratory.
- **Financing** — Last available [Freddie Mac 30-year fixed mortgage rate via FRED](https://fred.stlouisfed.org/series/MORTGAGE30US) in the reporting month. The rate is a national reference. Actual investor financing varies. The simulation excludes closing costs, income taxes and appreciation.

Built by [Anton Motiashov](https://github.com/motbottt) · Data Science & Economics · UW–Madison
