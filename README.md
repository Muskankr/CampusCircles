# Campus Circles

> **Independent Hackathon Prototype for Swiggy Food for Thought 2.0**  
> Timed hostel-gate batch ordering, transparent individual fee-splitting, and privacy-safe campus demand intelligence.

---


## 1. Problem Statement

On residential college campuses, dozens of students in the same hostel wing often order dinner or late-night snacks from the same nearby restaurants within the same 20–40 minute window—yet they place separate solo orders. This creates three compounding frictions:

1. **High per-order fee burden for students:** Fixed delivery, platform, and packaging fees (typically ~₹60–₹75 per order in sample estimates) make frequent ₹130–₹240 student meals disproportionately expensive.
2. **Hostel-gate handoff chaos:** Multiple riders arrive at staggered times at hostel security gates with limited parking and confusing call-outs.
3. **Unreliable manual group ordering:** Ad-hoc WhatsApp threads ("anyone ordering from X?") stall because nobody wants to front-load menu collection, calculate exact splits with GST, or chase roommates for pickup and UPI settlement.


## 2. Target Users

- **Hostel & Residential Campus Students (Joiners):** Cost-sensitive students ordering lunch, evening snacks, dinner, or late-night study meals who want to join an active batch near their hostel gate with one 6-character code.
- **Circle Captains (Student Organizers):** Wingmates or study-group leads who initiate a batch, set the cutoff window and minimum participant threshold, lock the consolidated cart, and coordinate hostel-gate pickup.
- **Campus Food Operations & Restaurant Partners (Insights Audience):** Stakeholders interested in aggregated, privacy-safe campus meal windows, cuisine preferences, and dish price-band demand (modeled via simulated + sample prototype telemetry).


## 3. Product Solution

**Campus Circles** introduces a **Campus Coordination Layer** on top of restaurant discovery:

- Students discover or create **timed hostel-gate batches** pinned to a specific campus drop gate (e.g., *H4 Main Porch Gate*, *East Residency Drop Desk*, *24x7 Library East Turnstile*).
- Hostelmates join with a **6-character invite code**, select dishes under their own name/room identity, and watch the **Co-op Savings Bar** and **Individual Fee-Split Ledger** update in real time.
- Fixed fees (delivery + platform + packaging) are split equally across active ordering members using deterministic **largest-remainder integer allocation** (zero rounding drift), while estimated GST is split proportionally to each student's food subtotal.
- Once the cutoff timer ends (or the Captain locks the batch), splits freeze and the **Batch Lifecycle & Gate Pickup Manifest** tracks simulated delivery progression and individual gate handoff (`Picked Up` + `Marked Paid`).

---


## 4. Implemented vs. Mocked vs. Proposed Features

To maintain strict transparency for hackathon evaluation:

| Capability | Status | Details |
| :--- | :--- | :--- |
| **Campus Hub & Intelligent Batch Engine** | **Implemented** | Local gate preference (`localStorage`), rule-based deterministic match scoring (`0–100`) with explicit explanations (`src/lib/batch-recommender.ts`), readiness badges (`Below Target`, `Filling`, `Ready`, `Locked`), ordering window suggestions, join-by-code, and meal/budget/gate filters. |
| **Create Circle Flow** | **Implemented** | Gate selection, restaurant picker, cutoff presets/custom (10–180m), min participant threshold (1–10), target basket, Captain UPI ID, SQLite persistence. |
| **Circle Room & Fair Split Engine** | **Implemented** | Multi-participant switcher, join/rejoin by name+room, **Leave Circle** before cutoff, add/increment/decrement/delete items, optional dish notes, deterministic largest-remainder split math (`calculateCircleTotals`), Captain Lock/Reopen/Extend (+15m). |
| **Smart Pickup Coordination** | **Implemented (UI/DB) + Simulated Stages** | Deterministic **Participant Pickup Tokens** (`H4B-01`, `H4B-02`), Participant Pickup Pass vs. Captain Gate Manifest views, clear pickup instructions, 7-stage simulated delivery progression, per-member `settled` and `pickedUp` toggles, and copyable gate manifest. |
| **Campus Pulse — Demand Intelligence (`/insights`)** | **Implemented (with Sample + Simulated Telemetry)** | Privacy-safe aggregated cuisine, budget, meal-time, unmet-demand opportunity, and gate hotspot charts with Scope/Date/Meal/Gate filters + calculation methodology. Zero student PII exposed. |
| **Campus Pilot Command Center (`/pilot`)** | **Implemented (Telemetry + Scenario Model)** | Separates sample vs. user-created circles, shows conversion funnel and anonymized repeat participation, plus interactive Pilot Configuration & Modeled Business Impact Simulator with explicit assumptions. |
| **Restaurant & Menu Catalogue** | **Mocked Default** | Uses `mockSwiggyAdapter` (`src/lib/swiggy/mock-adapter.ts`) with 4 sample campus restaurants and `isSampleData: true`. |
| **Swiggy Food MCP Client Boundary** | **Server Boundary Implemented (Requires OAuth)** | `src/lib/swiggy/mcp-food-client.ts` targets verified `https://mcp.swiggy.com/food` JSON-RPC 2.0 endpoint with OAuth 2.1 bearer guard, 15m menu cache, ≥10s tracking poll guard, and unconditional block on `place_food_order` / `confirm_order`. |
| **Real Payments & Live Order Placement** | **Not Implemented (Intentionally Blocked)** | No real UPI deep-link execution, payment gateway, or live Swiggy order placement is executed. |
| **Multi-User Auth & Live WebSockets** | **Proposed Future Roadmap** | Currently uses local participant switcher (`localStorage`) + 6s polling for single-device/multi-tab hackathon demos. |

---

## 5. Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│                         Next.js App Router UI                        │
│  / (CampusHubClient)   •  /create (CreateCircleClient)               │
│  /c/[code] (CircleRoomClient + BatchLifecycleCard)                   │
│  /insights (Campus Pulse)  •  /pilot (Pilot Command Center)          │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ REST JSON API (/api/*)
┌───────────────────────────────▼──────────────────────────────────────┐
│                     Service & Domain Layer (src/lib)                 │
│  • circle-service.ts    : Normalization, edit-window guards, DTOs    │
│  • batch-recommender.ts : Deterministic scoring & window suggestions │
│  • split-engine.ts      : Largest-remainder fee/tax & pickup tokens  │
│  • insights-service.ts  : Privacy-safe Campus Pulse telemetry        │
│  • pilot-service.ts     : Pilot funnel & scenario impact modeling    │
│  • swiggy/adapter.ts    : Mock default + verified MCP client boundary│
└───────────────┬───────────────────────────────────┬──────────────────┘
                │ Prisma ORM                        │ JSON-RPC 2.0 (Optional,
                ▼                                   │ Read-only / Blocked Order)
┌───────────────────────────────┐     ┌─────────────▼──────────────────┐
│     SQLite (prisma/dev.db)    │     │  Swiggy Food MCP (mcp.swiggy)  │
│  CampusGate • Circle          │     │  OAuth 2.1 PKCE (unconfigured  │
│  CircleMember • CircleCartItem│     │  by default → mock fallback)   │
└───────────────────────────────┘     └────────────────────────────────┘
```

### Verified Swiggy MCP Accuracy & Limitations

- **Official Endpoint:** `https://mcp.swiggy.com/food` (Streamable HTTP, stateless JSON-RPC 2.0, OAuth 2.1 with PKCE + Dynamic Client Registration).
- **Verified Food Tools Referenced:** `get_addresses`, `search_restaurants`, `get_restaurant_menu`, `search_menu`, `get_food_cart`, `update_food_cart`, `flush_food_cart`, `fetch_food_coupons`, `apply_food_coupon`, `get_payment_options`, `track_food_order`, `get_food_delivery_status`.
- **Prototype Safety Guards (`src/lib/swiggy/mcp-food-client.ts`):**
  1. `place_food_order` and `confirm_order` are **unconditionally blocked** (`BLOCKED_TOOL`).
  2. `get_restaurant_menu` enforces a **15-minute in-memory TTL cache** to respect rate limits.
  3. `track_food_order` and `get_food_delivery_status` enforce a **≥10-second polling interval**.
  4. **App-Layer vs. Native MCP:** Multi-student shared carts, pro-rata fee/tax splitting, and hostel gate pickup manifests are **Campus Circles app-layer features**—not native Swiggy MCP primitives.

---

## 6. Technology Stack

- **Framework:** Next.js `16.4.6` (App Router, `--webpack` dev/build scripts for Windows compatibility)
- **UI & Styling:** React `19.3.0`, Tailwind CSS `v4`, `lucide-react` icons
- **Language & Validation:** TypeScript `v5`, Zod `v4`
- **Database & ORM:** SQLite with Prisma `6.19.3`
- **Testing:** Node native test runner via `tsx --test`

---

## 7. Local Setup Instructions

### Prerequisites

- **Node.js** 20+ (LTS recommended) and **npm**
- Git

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env`:

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

```bash
# macOS / Linux
cp .env.example .env
```

Environment variables in `.env`:

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | `"file:./dev.db"` | Local SQLite database path used by Prisma. |
| `SWIGGY_INTEGRATION_MODE` | `"mock"` | `"mock"` (default demo adapter) or `"mcp"` (requires valid server OAuth token). |
| `SWIGGY_MCP_FOOD_URL` | `"https://mcp.swiggy.com/food"` | Official Swiggy Food MCP endpoint (server-side only). |
| `SWIGGY_MCP_ACCESS_TOKEN` | `""` | Optional server-side OAuth 2.1 bearer token. Leave empty for mock demo mode. **Never prefix with `NEXT_PUBLIC_`.** |

### 3. Database Setup, Migrations & Seed Data

```bash
npx prisma generate
npx prisma migrate deploy
npm run db:seed
```

> **Note:** `prisma/seed.ts` seeds 4 sample campus gates and 4 sample circles (`H4BIRY`, `CHAI99`, `PIZZA7`, `LIBTHL`) marked with `isSample: true`, and refreshes sample timers idempotently without deleting user-created circles (`isSample: false`).

### 4. Start Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## 8. Testing & Verification Commands

Run all static, database, unit, and production build checks:

```bash
npx prisma generate
npx prisma validate
npm test
npx tsx --test src/lib/swiggy/mcp-food-client.test.ts
npm run lint
npx tsc --noEmit
npm run build
```

> **Windows Note:** `package.json` uses `next dev --webpack` and `next build --webpack` for reliable builds on Windows.

---

## 9. Demo Walkthrough

1. **Campus Hub (`/`):**
   - Select your preferred hostel gate in the top onboarding strip (e.g., *Hostel 4 — H4 Main Porch Gate*).
   - Filter by status (`Open Batches`, `Locked / Manifest`), gate, meal window, or search query, or enter sample code `H4BIRY` in **Join by Invite Code**.
2. **Create Circle (`/create`):**
   - Pick a hostel drop gate, choose a restaurant from the mock catalogue, configure meal type, cutoff timer, minimum participant threshold, and target basket, enter Captain details, and click **Create Circle & Generate Code**.
3. **Circle Room (`/c/[code]`):**
   - Copy the invite link/code, switch or join as a second hostelmate (`Add / Join Participant`), and add dishes (with optional notes) under each participant.
   - Watch the **Co-op Savings Bar**, **Minimum Batch Threshold badge**, and **Individual Fee-Split Ledger** update deterministically.
   - Test Captain controls: **Extend +15m**, **Lock Circle & Freeze Split**, and **Reopen Circle for Edits**.
4. **Lifecycle & Gate Pickup (`BatchLifecycleCard`):**
   - Once locked, advance the **Simulated Order Lifecycle** (`Batch Locked` → `Synced` → `Preparing` → `Out for Drop` → `Ready for Pickup` → `Collected`).
   - Switch between **Participant Pickup Pass** (showing personal Pickup Token e.g. `H4B-01`) and **Captain Gate Manifest**, toggle **Mark Paid** and **Mark Picked Up**, or click **Copy Gate Manifest**.
5. **Campus Pulse (`/insights`):**
   - Filter by scope (`All`, `Sample`, `User-Created`), date range, meal category, and campus gate; inspect cuisine/budget distributions, unmet demand opportunities, and calculation methodology.
6. **Campus Pilot Command Center (`/pilot`):**
   - Inspect sample vs. live conversion funnel, repeat participation, and configure a controlled campus pilot to model rider trip consolidation and student fee savings under explicit assumptions.

---

## 10. Hackathon Business Case & Validation Plan

Primary student research has **not** been fabricated or claimed as completed. Supporting strategy and field validation documents live in:

- [docs/HACKATHON_BUSINESS_CASE.md](./docs/HACKATHON_BUSINESS_CASE.md) — Student problem, existing workarounds, why Swiggy should solve it, value creation hypotheses, pilot design, scalability, and risks.
- [docs/CAMPUS_VALIDATION_PLAN.md](./docs/CAMPUS_VALIDATION_PLAN.md) — Structured student survey instrument, interview script, controlled 2-week pilot metrics, and privacy protocols.

---

## 11. Future Roadmap

- **Authorized Swiggy MCP OAuth 2.1 Integration:** Server-side PKCE flow for Captains to import live local menus and sync consolidated carts into an authenticated Swiggy session (`update_food_cart`), keeping checkout confirmation explicitly user-triggered.
- **Authenticated Campus Identity:** College SSO / verified hostel email login to replace demo participant switching.
- **Realtime Updates:** WebSockets / Server-Sent Events to replace 6-second polling in active Circle Rooms.
- **Smart Batch Matching:** Suggesting nearby open circles when a student searches for a restaurant within the same hostel gate and 15-minute window.
