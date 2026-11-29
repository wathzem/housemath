# HouseFlip

**Is this house a good deal?** A free, simple calculator for anyone buying a house: flippers, landlords and first-time buyers.

Answer four questions (price, size, how much work it needs, what fixed-up homes nearby sell for) and HouseFlip shows:

- **Fix and sell it:** the most you should offer (70% rule), repair cost, value after repairs, profit and a worst case
- **Rent it out:** monthly cash flow, cash needed, return on cash and cap rate
- **Live in it:** monthly payment (with taxes, insurance and PMI), cash to close, and value after repairs vs. your cost

It also links to HUD Homes, Fannie Mae HomePath, Freddie Mac HomeSteps, USDA, VA (Vendee), GSA auctions, county tax sales and foreclosure auctions, with plain-English buying rules for each. Saved deals stay in the visitor's browser.

## Principles

- Every number is an estimate and is labelled that way. Nothing is invented: pasted listing text only fills in numbers that are written in it.
- No scraping. Listing sites are linked, never copied.

## Develop

```bash
npm install
npm test          # deal math unit tests
npm run build     # writes dist/index.html
```

`site/page.html` is the page; `src/lib/analyze.ts` is the tested math, bundled into the page at build time.

## Deploy

Netlify (free): connect this repository. `netlify.toml` already sets the build command and publish folder.

## Roadmap

1. ~~Address lookup~~ and ~~house search by ZIP~~ (done, on with the RentCast key set in Netlify).
2. Accounts and a Pro plan (Stripe): unlimited saved deals, house and price-drop alerts by email.
3. County sheriff and tax sale lists, added county by county from public sources.

## House search and address lookup

Set these in Netlify → Site configuration → Environment variables:

- `RENTCAST_API_KEY`: from https://app.rentcast.io (free Developer plan: 50 requests a month)
- `RENTCAST_MONTHLY_LIMIT` (optional, default 48): shared cap for both features. A house search uses 1 request (up to 500 homes) and each ZIP's results are kept for the day, so repeat searches are free. An address lookup uses 2. The cap keeps you inside the free plan.

Without a key the house search shows a "turns on once online" note, the address box stays hidden, and the calculator still works.
