# Campus Circles — Hackathon Business Case & Swiggy Value Hypothesis

> **Document Scope:** Independent product & business analysis for **Swiggy Food for Thought 2.0**.  
> All business impact figures referenced here or in `/pilot` are **explicitly modeled hypotheses and assumptions**, not claimed Swiggy financials, partnerships, or empirical field results. Primary field validation is planned in [CAMPUS_VALIDATION_PLAN.md](./CAMPUS_VALIDATION_PLAN.md).

---

## 1. The Student Problem

Residential university campuses concentrate thousands of price-sensitive young adults within a few hundred meters of shared hostel gates, yet food delivery treats every craving as an isolated solo transaction:

- **Fixed-Fee Overhead on Small Tickets:** On a ₹150–₹220 solo meal, fixed delivery, platform, and packaging fees (~₹60–₹75 in sample estimates) represent **28%–45% extra overhead**. Students frequently abandon carts or settle for lower-variety alternatives.
- **Unsynchronized Peak Cravings:** Between 20:00–21:30 (post-mess/dinner) and 22:30–00:30 (late-night study), multiple students in the same hostel wing order from the same nearby restaurants minutes apart—without knowing a neighbor is also ordering.
- **Hostel Gate Congestion & Missed Handoffs:** Campus security rules often restrict riders to exterior hostel gates. Dozens of staggered solo deliveries cause crowded parcel desks, repeated rider phone calls, and waiting friction.

---

## 2. Existing Workarounds & Their Limitations

| Workaround | How Students Use It Today | Where It Breaks Down |
| :--- | :--- | :--- |
| **Hostel WhatsApp / Telegram Groups** | *"Anyone ordering from X?"* messages in 200-person wing chats. | Messages get buried; no structured cutoff timer, minimum threshold visibility, or live menu browsing. |
| **Manual Cart Relay + Screenshots** | One student takes screenshots or asks friends to text dish names. | Wrong item variants, stale prices, slow back-and-forth, and high cognitive burden on the organizer. |
| **Splitwise / Manual Calculators** | Organizer pays total bill and divides GST + delivery manually afterward. | Rounding disputes, forgotten packaging fees, delayed UPI reimbursements, and bag mix-ups at the gate. |

---

## 3. Why Swiggy Should Solve This Problem

1. **Structural Campus Density:** Unlike dispersed city neighborhoods, hostels naturally co-locate demand at fixed **drop gates** and predictable **academic/study meal windows**.
2. **Last-Mile Rider Efficiency Opportunity (Hypothesis):** Consolidating 3–5 solo orders bound for the exact same hostel gate and restaurant into 1 scheduled batch has the potential to reduce redundant rider gate trips during evening and late-night peaks.
3. **Cart-Abandonment Recovery (Hypothesis):** Lowering effective per-student fixed fee friction can convert price-sensitive campus browsers into repeat Swiggy orders without permanently subsidizing unit economics through flat coupons.
4. **Structured Demand Visibility:** Aggregated, anonymized campus-gate and meal-window demand signals (*Campus Pulse*) can inform campus-focused restaurant onboarding and prep-slot planning.

---

## 4. Value Created for Students

- **Predictable Discovery:** Find open hostel-gate batches ranked by transparent, rule-based fit (gate match, meal window, threshold momentum, budget comfort, cutoff time).
- **Zero-Friction Co-op Ordering:** Join via a 6-character code, pick dishes directly under your own name/room, and leave cleanly before cutoff if plans change.
- **Mathematical Split Fairness:** Largest-remainder integer allocation guarantees `sum(participant shares) === grandTotal` with zero rounding drift; fixed fees split equally among ordering participants while GST splits proportionally to food spend.
- **Stress-Free Gate Pickup:** Every ordering student receives a unique **Pickup Token** (`H4B-01`, `H4B-02`) matched to the Captain's **Gate Manifest** and one-tap pickup confirmation.

---

## 5. Potential Business Value for Swiggy (Modeled Hypotheses)

Using the interactive scenario simulator in `/pilot` (`src/lib/pilot-model.ts`), a single hostel gate running a **14-day pilot** with conservative assumed parameters (`minBatchSize = 3`, `targetBatchesPerDay = 4`, `targetParticipation = 65%`, `2` meal windows):

- **Modeled Consolidated Drops:** ~36 batches (108 student meals) across 2 weeks.
- **Modeled Solo Trips Avoided:** ~72 redundant gate trips consolidated (hypothesis: lower rider dwell time at campus security gates).
- **Modeled Student Fee Savings:** ~₹49/student order vs. ₹74 solo fixed-fee baseline (purely from sharing fixed fees, without requiring promotional coupon burn).

> *Note: These numbers are deterministic scenario outputs from stated assumptions in `calculatePilotImpactScenario`. Actual conversion, rider idle-time impact, and order frequency must be measured in a live pilot.*

---

## 6. Pilot Design & Success Metrics

A low-risk Phase 2 field pilot (detailed in [CAMPUS_VALIDATION_PLAN.md](./CAMPUS_VALIDATION_PLAN.md)) spans **2 residential hostels over 14 days**, focusing on Dinner (`20:00–21:30`) and Late-Night (`22:30–00:30`) windows:

1. **Batch Completion Rate:** `%` of created circles reaching `minParticipants` before cutoff.
2. **Solo Trip Consolidation Ratio:** Average ordering members per locked batch.
3. **Fee-Split Settlement Speed:** Time from batch lock to `settled = true` across members.
4. **2-Week Repeat Participation:** `%` of participating students joining ≥2 batches.
5. **Gate Handoff Reliability:** `%` of locked batches completing pickup checklist without misplaced items.

---

## 7. Feasibility & Scalability

- **Coordination Layer Architecture:** Built as a modular layer (`circle-service`, `split-engine`, `batch-recommender`, `insights-service`) decoupled from the restaurant adapter (`SwiggyCatalogueAdapter`).
- **Swiggy MCP Alignment:** Server-side `mcp-food-client.ts` targets the verified `https://mcp.swiggy.com/food` JSON-RPC 2.0 contract (OAuth 2.1 PKCE, 15m menu caching, ≥10s tracking poll guard, and blocked real order execution in prototype mode).
- **Scalability Path:** Each campus gate operates as an independent partition (`hostelGateId` indexed in DB), allowing rollout gate-by-gate across campuses with anonymized aggregate telemetry.

---

## 8. Key Risks & Assumptions

| Risk / Assumption | Mitigation Built Into Product & Pilot |
| :--- | :--- |
| **Cutoff Wait Friction:** Students abandon if wait time exceeds ~30 mins. | Configurable cutoff presets (`15m`, `25m`, `40m`) + Captain `+15m` extend + transparent countdown badges. |
| **Captain Burden:** One student fronting payment and distributing bags. | Automated split ledger, Captain UPI ID display, copyable gate manifest, and per-member **Pickup Tokens**. |
| **Under-Threshold Batches:** Circles fail to reach `minParticipants`. | Deterministic Hub recommendations highlight batches 1 student away from readiness; Campus Pulse flags window gaps. |
| **Privacy Sensitivity:** Students dislike peers seeing personal order histories. | Campus Pulse (`/insights`) and Pilot Command (`/pilot`) expose only anonymized batch, gate, cuisine, and price-band aggregates. |
| **Integration Boundary Risk:** Swiggy MCP does not natively support multi-user carts. | Multi-user carts, splits, and tokens remain in the Campus Circles app layer; only Captain checkout sync would use verified MCP cart tools post-OAuth. |
