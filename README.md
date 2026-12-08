# StockCare: Stock and Expiry Alert System
## Setup
1. Create a Supabase project and run schema.sql in the SQL Editor.
2. Put the Project URL and anon key in config.js.
3. Push all files to GitHub, import in Vercel (preset: Other, no build command).
4. Set the Vercel URL as Site URL in Supabase Auth, create your account, then turn off new sign-ups.
Test: `node test.js`

## Strategy
- Target: one kirana shop, one owner. Value: stop stock-outs and expiry loss.
- SWOT: strong on simple batch alerts; weak on manual entry; opportunity in barcode scanning; threat from Vyapar, myBillBook, Zoho.
- Plan: setup and products, then purchase and sale, then alerts and reports, then testing.
- Risks: wrong expiry typed (check at entry), data loss (export reports, back up database), expired sale (blocked in database).

## Design notes
A batch row is the purchase record. Alerts are calculated live, so no duplicates and no scheduler.
Not included: barcode, WhatsApp/email alerts, multi-item bills, customer returns, multiple shops or staff.
