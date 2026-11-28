# Membership and billing plan

Decided by Ali on 2026-11-28: no free plan. Every membership (today's $19 plan and any future tiers) starts with a **7-day free trial, card required at sign-up, then charged automatically when the trial ends. Cancel anytime.**
Visitors can still use the calculator and see the first 3 houses of a search as a teaser. Everything else needs the membership.

## Plans (2026-11-28)

| Plan | Monthly | Yearly (paid once) | Areas | Highlights |
|---|---|---|---|---|
| Starter | $19 | $144 ($12/mo) | 1 | Every house scored, daily email of new deals |
| Pro (most popular) | $49 | $348 ($29/mo) | 5 | Same-day and price-drop alerts, foreclosure filters, address auto-fill, reports |
| Investor | $99 | $708 ($59/mo) | 15 | Fastest alerts, county auctions, commercial, priority help |

Prices are a starting point modeled on similar deal-alert tools; Ali can change them. Data cost check: RentCast Foundation is $74/mo for 1,000 requests, and each ZIP is fetched at most once a day and shared by every member watching it.

## How it will work (Stripe)

- One Stripe Product per plan (Starter, Pro, Investor), each with a monthly and a yearly recurring Price.
- The 7-day trial: Stripe Checkout in subscription mode with `subscription_data.trial_period_days = 7` and `payment_method_collection: always`, so the card is saved at sign-up and charged $19 when the trial ends. Set the same trial on every plan's checkout, including future tiers. One trial per person (check email and card fingerprint) so people can't restart it.
- Stripe Customer Portal for cancel, card changes and receipts. It cancels at the end of the paid month, so nobody is charged again after canceling.
- A Stripe webhook (Netlify Function) keeps each account's status: `active`, `past_due`, `canceled`.
- Membership is checked on the server. `/api/listings` returns only 3 houses unless the request comes from an active member. The page alone can't be trusted to hide houses.

## Auto-renewal rules we follow

The FTC Negative Option Rule and ROSCA, plus state laws such as California's (Bus. & Prof. Code 17600-17606), require these for a free trial that turns into a paid plan:

1. **Clear terms before payment, next to the button:** that it's free for 7 days, that it then charges automatically, the $19 price, how often, the first full charge date, and how to cancel. The pricing section on the site already shows this text with the real date.
2. **Separate, unchecked checkbox** before checkout: "I understand my free trial ends on [date] and my card will then be charged $19 a month until I cancel." The checkout button stays off until it is checked.
3. **Confirmation email right after sign-up** that repeats the terms and the cancel link.
4. **Reminder email 3 days before the trial ends** (send it on Stripe's `customer.subscription.trial_will_end` event, which fires 3 days before) (California requires a notice for a free or discounted trial that turns into a paid plan; we send it for everyone). Stripe can send trial-ending and upcoming-invoice emails, or we send our own with Resend.
5. **Cancel online as easily as signing up:** a "Cancel membership" button on the account page that opens the Stripe portal. No phone call, no maze.
6. Receipts for every charge (Stripe does this).

Have a lawyer check the final checkout page and terms before taking real payments.

## What Ali needs to do (when ready)

- Create a Stripe account (free; Stripe takes 2.9% + 30¢ per charge, so a $19 charge nets about $18.15).
- Add the Stripe keys to Netlify. No money is spent by HouseFlip without Ali's yes.
