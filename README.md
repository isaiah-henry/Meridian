# Meridian

[Open the terminal](https://isaiah-henry.github.io/Meridian/) · [Compare Nvidia and AMD](https://isaiah-henry.github.io/Meridian/#NVDA/AMD) · [View current coverage](https://isaiah-henry.github.io/Meridian/coverage.csv) · [Check refresh runs](https://github.com/isaiah-henry/Meridian/actions/workflows/financials.yml)

Meridian is a Nasdaq-100 research terminal. Start with the Atlas heatmap, open a company in Studio, and compare a price move with its earnings, headlines and peers. Visitors can save watchlists in their browser and share a comparison by URL.

The roster covers 100 issuers and 101 tickers as of 21 December 2026, including both Alphabet share classes. Prices are daily closes. Check the date on each view before comparing data.

## How it works

- **Interface** — Vanilla JavaScript and SVG charts run in a single HTML file. Hash routes keep research views shareable.
- **Data** — Python and DuckDB prepare daily bars. Separate jobs fetch company headlines, check SEC Company Facts and verify availability of supplementary estimates. Live analyst cards load from their providers.
- **Delivery** — GitHub Actions checks for new data every three hours. Tests cover 101 tickers, all 10,100 ordered peer comparisons and eight financial views. GitHub Pages serves the validated build.

## Run locally

Open index.html directly, or serve this directory with `python3 -m http.server 8000 --bind 127.0.0.1`. The [local terminal](http://127.0.0.1:8000/) supports shareable hash URLs. When opened as a file the Share button copies a search command. The site embeds the fonts, graphics, results, daily prices and headline index. External article links and the optional estimates panel require a connection.

## Explore the market

- In Atlas change the return window, open a sector or sort by price and move. The initial six groups show three stocks each by absolute percentage change. Open any group to see its entire list. Up, Down and Flat filter the directory. Membership of these six groups is editorial.
- Press **/** or **⌘ K** to search by ticker or company. Try **NVDA vs AMD**. **P** opens a peer search. **S** saves the selected stock. **Esc** exits a measurement, enlarged view or research view. **?** lists shortcuts.
- In Studio, change the range or switch between area and candlesticks. Volume uses the primary stock. Focus the plot and use the arrow keys to move between sessions. Click or press Enter to pin one close and inspect a second point. The return uses the earlier close as the starting price. Select Reset to clear. Hovering a headline points to the corresponding daily bar when one is visible. Publication dates do not imply causality.
- [Compare two stocks](https://isaiah-henry.github.io/Meridian/#NVDA/AMD) on the same percentage scale. Daily closes are aligned by shared trading date. Swap their order to change the brief and the stock used by Financials.
- Open [quarterly earnings](https://isaiah-henry.github.io/Meridian/#TSLA/financials/earnings/q) and focus a bar or hover a table value to inspect the same period in both charts. The chart icon switches between columns and trend lines. Statements, statistics, dividends and capitalisation use the same controls. A dash means unavailable. Segments connects an interactive revenue ring to business and geographic breakdowns where those disclosures reconcile.
- Estimates separates published figures, personal inputs and hypothetical scenarios. Check the source, accounting basis, period and currency before comparing. See [coverage by ticker](https://isaiah-henry.github.io/Meridian/coverage.csv) and [data notes](data/SOURCES.md). Live cards can change. For the seven issuers missing one or both Wall Street figures at the December coverage check, the Stock Analysis link opens annual analyst forecasts.

## Build and verify

Node 22 or later is sufficient for the static build and tests. No package install is needed to run the site.

```sh
node build.mjs
node tests/check.cjs
node tests/financials.cjs
```

The checks validate the daily bars, map windows, all 10,100 ordered comparisons and the financial views in both chart styles across available frequencies. The last command writes coverage.csv. Open tests/mobile.html on the local server to compare three phone widths.

See [scheduled refresh instructions](REFRESH.md) for the local pipeline and GitHub workflow. A monthly commit saves a verified offline copy when the underlying data changes. The website and hosted coverage report reflect subsequent refreshes.

## Privacy and motion

Saved stocks, preferences and personal estimates use browser storage. A shared scenario URL includes its growth assumptions. The main site has no analytics or account system. Opening the estimates panel for a supported stock can contact Estimize and Lician. Publisher links open separately. The motion control pauses the header and the app respects the system reduced-motion preference. Compact mode makes more room for data.

See [credits](CREDITS.txt) for fonts, icons, design and data sources.
