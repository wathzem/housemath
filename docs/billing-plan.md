# Membership and billing plan

Decided by Ali on 2026-11-28: no free plan. One membership: **$1 for the first month, then $19 a month, cancel anytime.**
Visitors can still use the calculator and see the first 3 houses of a search as a teaser. Everything else needs the membership.

## How it will work (Stripe)

- One Stripe Product, "HouseMath membership", with a $19/month recurring Price.
- The first month is $1: Stripe Checkout in subscription mode with a one-time $1 coupon or an intro Price (first invoice $1, then $19). Card is collected at sign-up.
- Stripe Customer Portal for cancel, card changes and receipts. It cancels at the end of the paid month, so nobody is charged again after canceling.
- A Stripe webhook (Netlify Function) keeps each account's status: `active`, `past_due`, `canceled`.
- Membership is checked on the server. `/api/listings` returns only 3 houses unless the request comes from an active member. The page alone can't be trusted to hide houses.

## Auto-renewal rules we follow

The FTC Negative Option Rule and ROSCA, plus state laws such as California's (Bus. & Prof. Code 17600-17606), require these for a $1 intro that turns into a paid plan:

1. **Clear terms before payment, next to the button:** the $1 intro, that it renews automatically, the $19 price, how often, the first full charge date, and how to cancel. The pricing section on the site already shows this text with the real date.
2. **Separate, unchecked checkbox** before checkout: "I agree that my membership renews at $19 a month starting [date] until I cancel." The checkout button stays off until it is checked.
3. **Confirmation email right after sign-up** that repeats the terms and the cancel link.
4. **Reminder email 3 to 7 days before the first $19 charge** (California requires a notice for a free or discounted trial that turns into a paid plan; we send it for everyone). Stripe can send trial-ending and upcoming-invoice emails, or we send our own with Resend.
5. **Cancel online as easily as signing up:** a "Cancel membership" button on the account page that opens the Stripe portal. No phone call, no maze.
6. Receipts for every charge (Stripe does this).

Have a lawyer check the final checkout page and terms before taking real payments.

## What Ali needs to do (when ready)

- Create a Stripe account (free; Stripe takes 2.9% + 30¢ per charge, so the $1 month nets about 67¢).
- Add the Stripe keys to Netlify. No money is spent by HouseMath without Ali's yes.
