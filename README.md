# Peshawar Pulse

**Real-time community civic intelligence & verification dashboard for Peshawar**, built during Supabase Builder Day Peshawar (90-minute build challenge).

## What Makes It Different
Instead of a static complaint form, **Peshawar Pulse** uses **live Community Verification**:
1. Residents report local issues across Peshawar (University Town, Hayatabad, Saddar, Ring Road, Board Bazaar, Warsak Road, and more) with optional photo proof.
2. Reports appear **instantly** across every connected screen via Supabase Realtime.
3. Anyone can click **"Still happening"** to confirm an issue in real time — higher confirmations push urgent issues to the top of the priority feed and amplify their hotspot pulse on the live city map.
4. Resolved problems can be marked **Resolved** with live status updates in the activity timeline.

## Supabase Features Used (5/5)
- **Database (Postgres + RLS + Triggers + RPC):** `issues`, `issue_confirmations`, and `issue_updates` tables with Row-Level Security, atomic confirmation-count triggers, and a secure `set_issue_status` RPC.
- **Realtime:** Live Postgres Changes subscriptions for instant issue creation, verification counts, status updates, and live activity ticker, plus Realtime Presence showing live residents watching.
- **Auth:** 1-click Anonymous Guest Access and instant email/password authentication for reporting, confirming, and resolving issues while keeping the dashboard publicly viewable.
- **Storage:** Public `issue-photos` bucket with user-scoped RLS policies for photo proof attached to civic reports.
- **Edge Functions:** `city-pulse-summary` Deno Edge Function computing Peshawar's live alert level, dominant category, resolution rate, and top hotspot brief.

## Local Setup
1. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. Run `supabase/migrations/20261210000001_peshawar_pulse.sql` in your Supabase SQL Editor (or `npx supabase db push`).
3. Run `npm install && npm run dev`.
