# Roast Planner

Say when you're eating. It works out every job, tells you when to do it, and adjusts when things run late.

- `engine.js` works out the timings. No screen code in it. `node test/engine.test.js` checks thousands of random menus.
- `app.js`, `index.html` are the app: Dinner (what and when), Shopping, Cook. `push.js`, `sw.js` handle alerts and working offline.
- `worker/index.js` is the alert server for Cloudflare (free plan). It holds one meal's jobs per phone and deletes them after the last alert.

## Turning on locked-phone alerts
Cloudflare dashboard > Workers & Pages > Create application > GitHub > this repo > Save and Deploy. The Worker's name must be `roast-planner`. There are no keys or settings to add: `wrangler.jsonc` has everything. Open the `workers.dev` address in Safari and add it to the Home Screen.

On GitHub Pages the app works the same, but alarms only sound while it's open.

Cooking times: poultry, thawing and safe temperatures follow Food Standards Agency guidance. The clock is a guide, the thermometer decides.

## next/
The redesign, at `/next/`. Its own engine copy and saved data, so work there can't disturb the main version. `node test/next.test.js` checks it. Icons are Lucide (ISC licence).
