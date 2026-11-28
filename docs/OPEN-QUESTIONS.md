# OPEN QUESTIONS — Civic Complaint Platform

Every item below is either **BLOCKING** (needs the user), **DECIDED** (default taken, reversible) or **RESOLVED**. The build continues around blocking items with a neutral placeholder.

Phase 0 status: no app code written. Loop log at the end stays empty until Phase 1.

---

### 1. Repository wrapper folder — DECIDED
Build prompt §4 draws `civic-platform/` as the repo root. The workspace **is** the repo root and is already named `HACKPARADAISE_TEAM_ALPHA_X_2026`, so `frontend/`, `admin/`, `backend/`, `database/`, `docs/` are created at the workspace root instead of inside a nested `civic-platform/`.
If you want the literal wrapper, say so and I will move the tree; nothing else changes.

### 2. Stitch UI is not readable — **BLOCKING (for exact layout)**
`https://stitch.google.com/projects/5354416461631637453` redirects to `accounts.google.com/.../signin`, so the screens, spacing and any Stitch-only elements could not be inventoried. Consequences:
- `docs/UI-INVENTORY.md` is derived from build-prompt §3 page briefs; every row is tagged `[BRIEF]`.
- Any element that exists only in Stitch (extra cards, extra copy, a nav pattern, a different ordering) is currently unknown.
**Needed:** either a public/Anyone-with-link Stitch share URL, an exported screenshot set, or a Figma/ZIP export. Alternative: proceed on the briefs (current path) and reconcile in Phase 2/3 when access exists.

### 3. Delivery providers for WhatsApp / SMS / email — **BLOCKING (Phase 4 only)**
PRD §11 #3 leaves the providers open; backend secrets are therefore not final.
Decision: `services/notifications.py` defines one interface (`send_whatsapp`, `send_sms`, `send_email`) with a console/log-only adapter now, so Phase 1–3 are unblocked.
**Needed:** provider choice (e.g. Twilio for WhatsApp + SMS, Resend/Postmark for email) and their env var names before Phase 4.

### 4. Citizen read endpoints — DECIDED (needs approval)
PRD §8 lists no citizen GET, but UI brief requires Home "last complaint", History list and History detail.
Decision: add exactly two citizen routes, both token-scoped, JWT-protected, no personal data returned:
- `GET /api/complaints` → my complaints (summary list)
- `GET /api/complaints/{id}` → my complaint detail + timeline
No other endpoint is added.

### 5. Priority rules for Electrical and Roads — DECIDED (needs confirmation)
PRD §6.4 defines garbage rules only (none → reject, small → MEDIUM, large → HIGH).
Decision (single function in `app/services/priority.py`):
- Category `sanitation`: severity `none` → reject; `medium` → MEDIUM; `high` → HIGH.
- Category `electrical`: `none` → reject; `medium` → MEDIUM; `high` → HIGH. Gemini "high" for live-wire/exposed-conductor/sparking descriptors.
- Category `roads`: `none` → reject; `medium` → MEDIUM; `high` → HIGH for large potholes/road collapse/blocked carriageway descriptors.
- Category `water`: `none` → reject; `medium` → MEDIUM; `high` → HIGH for burst main/no supply to an area/contaminated supply.
- Category `unknown` with confidence < 0.5 → fallback input; if still unknown → not registered.

### 6. Speech-to-text engine — DECIDED
Browser-native `SpeechRecognition` / `webkitSpeechRecognition`, language `en-IN`, transcript shown and editable before submit, submitted as text to the backend.
If unsupported (Firefox, some Android WebViews): mic button disabled with visible reason "Voice input isn't available in this browser" and the option list remains the usable path.

### 7. Alert repeat interval — DECIDED
Daily cron (`0 3 * * *`, UTC) on `/api/cron/pending-alerts`; each run appends `notification_log` rows and bumps `alert_count` / `last_alert_at`. Confirm if a different cadence is required (Vercel plan limits apply).

### 8. Fallback option list contents — DECIDED
Fixed, one list per department (shown on U5, submitted as `input_method = option`, option text stored in `description`):
- **Sanitation:** Garbage not collected · Overflowing bin · Dirty public area · Dead animal / carcass
- **Electrical:** Streetlight not working · Exposed or broken wire · Transformer / pole damage · Power outage in area
- **Roads:** Pothole · Broken footpath · Road blocked by debris · Damaged road sign
- **Water:** Water leak / burst pipe · No water supply · Contaminated water · Broken public tap

These are the only options; nothing else is added without approval.

### 9. Message language for text + voice — DECIDED
English (`en-IN`) for both WhatsApp text and ElevenLabs voice, defined as a constant (`MESSAGE_LANGUAGE`) so it can be switched to Hindi or bilingual later. PRD §11 #9 left this open.

### 10. User App navigation pattern — DECIDED
No bottom navigation (neither PRD nor brief shows one). Navigation is: Login → Home → Camera → Analysing → Fallback/Result; Home → History → Detail. Back affordances are explicit links/buttons per screen. If Stitch shows a bottom tab bar, this changes in Phase 2.

### 11. Phone country code on Login — DECIDED
Fixed `+91` prefix displayed inside the phone field (non-editable); input accepts 10 digits. Confirm if multiple countries are needed.

### 12. Greeting text on Home — DECIDED
"Hello" (no name) because no front-end may receive citizen personal data (PRD §9). If Stitch shows a name, we cannot render it without breaking the privacy rule — logged here rather than implemented.

### 13. Minimum states added beyond the briefs — DECIDED (allowed by build §0)
Added only where an app cannot run without them, all inside existing screens:
- Loading and error states per data screen (skeleton + inline retry).
- Auth-guard redirects instead of blank screens.
- U4 error actions ("Try again", "Retake photo").
- A2 empty note when there are zero complaints.
- A6 collapsible department groups; A3 "clear filters" on empty results.
- A1 password show/hide toggle.
No new routes, no new fields, no new features.

### 14. Table sort interaction — DECIDED
Default sort = days pending descending (required). Clicking the "Days pending" header toggles asc/desc as a minimum affordance; no other column is sortable (the brief names no others).

### 15. Definition of "today" for "completed today" — DECIDED
`completed_at` date equals the current date in **UTC** (server clock), used consistently in Overview and Department view. Confirm if IST (Asia/Kolkata) is preferred — it is a one-line constant change.

### 16. Altitude visibility — DECIDED
Altitude is captured and stored (PRD §6.2/§7) but the citizen geo pill shows only lat/long/time (per brief). Altitude appears in admin Complaint detail's meta grid.

### 17. `input_method` display — DECIDED
Stored (`photo` | `voice` | `option`) but not shown as a column or field, since neither source displays it. Available in the detail payload for support/debugging.

### 18. Privacy note: exact GPS in the admin dashboard — FLAGGED
PRD §6.6 requires showing GPS location to the admin, while PRD §9 promises no personal data exposure. Exact coordinates can be identifying. Current build follows the PRD literally (lat/long/altitude, no reverse geocoding, no address, no name). If you want coarse location (e.g. 3-decimal rounding), say so and it is a single API change.

### 19. Which "token" is displayed — DECIDED
- Home chip = the **user token** `USR-XXXXXXXX` from `POST /api/auth/init`.
- Result screen and History rows = the **complaint reference** (complaint `id` rendered as a short uppercase code, e.g. `CMP-4F3K29QD`) because the admin table's "Token" column must identify a single complaint.
Confirm if both should be the user token instead.

### 20. `analysing` persistence — DECIDED
No complaint row is created before validation (PRD §6.4: rejected photos must not reach the dashboard). Therefore:
- DB `status` CHECK allows `analysing | pending | completed`.
- `analysing` is used only if a record is created before a slow analysis completes; the normal path goes straight to `pending`.
- The `Analysing` chip on the citizen History appears only for such in-flight rows; a rejected photo produces no row (Result screen shows "not registered").

### 21. Gemini category enum must include `water` — DECIDED
PRD's suggested contract lists `sanitation | electrical | roads | unknown`, but the UI brief has a Water department. The Gemini prompt and validation accept `water` and map it to the Water department; otherwise that card could never receive a complaint.

### 22. Complaint photo retention — **NEEDS INPUT (later, non-blocking)**
The PRD sets no retention period for photos or completion proof. Default: keep indefinitely; no deletion job is built. Confirm policy before go-live if a retention rule is required.

### 23. Backend dependency pins — DECIDED (Phase 1)
The local machine only has Python 3.14, where the originally pinned Pydantic 2.10 has no wheel and fails to build. Pins were raised to versions with wheels for both 3.14 locally and 3.12 (Vercel's runtime): FastAPI 0.165.0, Starlette 1.10.0, Pydantic 2.12.5, pydantic-settings 2.16.3, httpx 0.29.0, PyJWT 2.15.1, cryptography 50.0.2, python-multipart 0.0.34. Revisit if Vercel's builder rejects any of them.

### 24. Overview aggregates — DECIDED (Phase 1)
The Overview needs per-department counts and a total strip, but PRD §8 has no summary endpoint. `GET /api/admin/complaints` therefore returns its `summary` object alongside `complaints` — same endpoint, no new route. The department view uses the same payload, so both screens always agree.

### 25. Notification delivery before Phase 4 — DECIDED (Phase 1)
With no messaging provider chosen, `notification_log` rows for email/SMS/WhatsApp/voice are written with status `failed` and a non-personal detail string, and completion still succeeds (a provider outage must never block the municipal workflow). Phase 4 replaces the adapters; the call sites and log contract stay the same.

### 27. Rollup runs as WebAssembly on this machine — DECIDED (Phase 2)
Windows Application Control blocks `@rollup/rollup-win32-x64-msvc` (`ERR_DLOPEN_FAILED`), so `vite build` could not load Rollup's native binary. `frontend/package.json` overrides `rollup` with `@rollup/wasm-node@^4`; builds now succeed (~4 s). Production output is unchanged. Remove the override on machines where the native binary loads.

### 28. Capture needs a location fix — DECIDED (Phase 2)
The brief defines a camera-permission-denied state but not a location-denied one. Because every complaint must carry latitude/longitude (PRD §6.2, §7), the shutter is disabled until the geo-tag resolves; the pill turns amber and becomes a “Retry” action when location is refused. No complaint is ever filed with fake or zero coordinates.

### 29. Citizen list carries thumbnails — DECIDED (Phase 2)
`GET /api/complaints` now batch-signs each photo and returns `photo_url` per row (History rows show thumbnails). Internal storage paths are never returned. Detail already did this.

### 30. SPA deep links on Vercel — DECIDED (Phase 2)
`frontend/vercel.json` rewrites every path to `index.html` so `/history/:id` works on refresh. The same file will be needed in `admin/`.

### 31. Router future-flag warnings — ACCEPTED (Phase 2)
React Router 6 logs two v7 advisories in the dev console. They are informational, not errors, and are not suppressed; revisit when upgrading to v7.

### 26. Admin guard is enforced twice — DECIDED (Phase 1)
`/api/admin/*` carries the guard at router level (so no future route can forget it) and again in each handler signature (so it is visible where it matters). The JWT is decoded twice per admin call — a deliberate safety cost, not an oversight.

### 32. Admin session check uses the alerts endpoint — DECIDED (Phase 3)
After Supabase password sign-in the dashboard proves the allowlisted email by calling `GET /api/admin/alerts` (the smallest admin payload, already guarded server-side). A 403 signs the session straight back out and shows the brief's message; no email-domain check is trusted on the client. The same call re-verifies a restored session on reload, so a stale or non-allowlisted session never reaches a screen.

---

## Loop log

Per build-prompt §8, each phase records up to five passes. Empty until Phase 1 starts.

| Phase | Pass | Compared against | Checks run | Remaining red | Action |
|---|---|---|---|---|---|
| 3 | 1 | PRD-011, PRD-013, PRD-068–076, PRD-082–085, PRD-103–106, PRD-114, PRD-116, PRD-120, PRD-147, PRD-160–167 | `npm run build` clean (436.05 kB JS / 124.03 kB gzip) · `npm run lint` 0 errors (1 fast-refresh warning) · dev server on 127.0.0.1:5174 answers 200 and the preview renders A1 Login · `admin/src/styles/tokens.css` byte-identical to the user app (`diff` empty) · grep: no hex outside `tokens.css`, no `SERVICE_ROLE`/`GEMINI_API_KEY`/`ELEVENLABS`/`ENCRYPTION_KEY`/`CRON_SECRET` in `dist/` · admin client calls only the four contracted `/api/admin/*` routes | Signed-in admin screens unexercised — no Supabase project or keys on this machine, so no admin account exists; the allowlist check, completion upload and alert data were not clicked through; Stitch layout still unverified (#2) | Phase 3 code complete against the Phase 1 admin contract |
| 0 | — | PRD read end-to-end; UI briefs walked | Document completeness only | Stitch layout unverified (#2) | PROCEED received |
| 2 | 1 | PRD-007/010, PRD-050–058, PRD-060–065, PRD-102, PRD-159, PRD-160–167 | `npm run build` clean (431 kB JS / 123 kB gzip) · `npm run lint` 0 errors (3 fast-refresh warnings) · dev server on 127.0.0.1:5173 answers 200 · `/` and `/camera` while signed out both land on `/login` · app mounts with no console errors · grep: no hex outside `tokens.css`, only the four type sizes, no `SERVICE_ROLE`/`GEMINI_API_KEY`/`ELEVENLABS`/`ENCRYPTION_KEY` or provider hostnames in `dist/` · backend payload check: `photo_url` signed, storage paths withheld | Signed-in screens unexercised (no Supabase project or keys here), so Home/Camera/Result/History were not clicked through; Gemini still unavailable so submission would 503 | Phase 2 code complete against the Phase 1 contract; needs live Supabase + Gemini to close PRD-142–144 |
| 1 | 1 | PRD-040/041/043/045/047, PRD-052/055/056/059–061/063–068/088, PRD-090–096, PRD-100–108, PRD-110–120, PRD-130/134 | `compileall` clean · route table == PRD §8 + the two approved citizen reads (10 routes, no extras) · AES-256-GCM round-trip, nonce randomness, tamper rejection, weak-key rejection · priority rules incl. water and low-confidence fallback · 401 without JWT / bad JWT / expired / wrong audience / 401 without cron secret · 403 for citizen and non-allowlisted admin · CORS allows only the two origins · payload audit shows no phone/email/name · `schema.sql` parses as 27 valid PostgreSQL statements | Live Supabase calls unverified (no project/credentials); Gemini, ElevenLabs, messaging adapters still stubs (Phase 4); Stitch layout unverified (#2) | Phase 1 loop green for everything that does not need live infrastructure; Phase 2 can build on these endpoints once Gemini is wired |
