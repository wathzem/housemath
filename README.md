# HouseMath

**Is this house a good deal?** A free, simple calculator for anyone buying a house: flippers, landlords and first-time buyers.

Answer four questions (price, size, how much work it needs, what fixed-up homes nearby sell for) and HouseMath shows:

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

1. Address lookup that fills in size, value and rent automatically (RentCast API).
2. Accounts and a Pro plan (Stripe): unlimited saved deals, house and price-drop alerts by email.
3. County sheriff and tax sale lists, added county by county from public sources.
