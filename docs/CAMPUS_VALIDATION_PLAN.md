# Campus Circles — Campus Validation Research Plan

> **Research Status:** **Proposed / Pre-Fieldwork Plan.**  
> No surveys, interviews, campus pilots, restaurant partnerships, or conversion outcomes have been executed or fabricated for this prototype. All metrics currently shown in `/insights` come from sample demo fixtures and user-created local test batches.

---

## 1. Research Objectives

Before investing in live Swiggy MCP OAuth checkout sync or campus-wide rollout, we aim to validate four core hypotheses with real residential college students:

1. **Fee-Sensitivity & Batch Willingness (H1):** Students ordering solo meals under ₹250 experience enough fixed-fee friction (delivery + platform + packaging) that they are willing to wait 15–30 minutes for a scheduled hostel-gate batch if per-person fees drop meaningfully.
2. **Captain Motivation & Drop Friction (H2):** Student "Circle Captains" are willing to lock orders and coordinate a single hostel-gate pickup when individual totals, UPI handles, and a pickup checklist are auto-generated—without manual spreadsheet or calculator effort.
3. **Optimal Cutoff & Threshold Window (H3):** A 20–30 minute cutoff window with a minimum threshold of 2–3 students aligns with natural hostel meal rushes (dinner 20:00–21:30, late-night 22:30–00:30) without causing excessive hunger drop-off.
4. **Gate Handoff Reliability (H4):** Consolidating 3–5 individual orders into one gate drop reduces missed rider calls and security-desk congestion compared to ad-hoc solo deliveries.

---

## 2. Target Participants & Sampling Plan

- **Primary Cohort:** Undergraduate and postgraduate students living in on-campus hostels (target sample: `n = 80–120` survey responses across 3–4 hostels, plus `n = 12–15` semi-structured interviews).
- **Sub-segments to balance:**
  - Regular solo food-app users (3+ orders/week).
  - Price-sensitive / occasional users (1–2 orders/week or mostly mess/canteen eaters).
  - Existing informal group-order coordinators (wing reps, club leads, study-group regulars).
- **Recruitment Channels:** Hostel wing noticeboards, student dining/club WhatsApp groups (with explicit opt-in consent), and intercept recruiting near hostel security gates during dinner/late-night hours.

---

## 3. Quantitative Student Survey Instrument

*Estimated completion time: 3–4 minutes. Anonymous unless participant opts in for follow-up interview.*

### Section A: Current Campus Ordering Habits
1. **How many times per week do you order food delivery to your hostel gate?**  
   - `0` / `1–2` / `3–5` / `6+`
2. **Which meal windows do you order from most often?** *(Select up to 2)*  
   - Lunch (`12:00–14:30`) / Evening Snacks (`16:30–19:00`) / Dinner (`19:30–22:00`) / Late Night (`22:00–02:00`)
3. **What is your typical solo order food budget (excluding delivery & taxes)?**  
   - `≤ ₹120` / `₹121–₹200` / `₹201–₹300` / `> ₹300`
4. **In the past 2 weeks, have you ever abandoned a food cart because delivery + platform + packaging fees felt too high for a single meal?**  
   - `Yes, frequently` / `Yes, occasionally` / `No`

### Section B: Informal Group Ordering Pain Points
5. **How often do you currently coordinate group food orders with hostelmates (e.g., via WhatsApp or shouting down the corridor)?**  
   - `Never` / `Rarely` / `Weekly` / `Multiple times a week`
6. **What stops you from ordering in a group more often?** *(Select all that apply)*  
   - Hard to find who else is ordering right now  
   - People want different restaurants  
   - Too slow waiting for everyone to pick dishes  
   - Calculating exact splits with taxes/fees is annoying  
   - Chasing people for UPI payment or gate pickup is a hassle  

### Section C: Concept Evaluation (Campus Circles)
7. **If you could join a timed 20-minute batch for your hostel gate with automatic per-person fee & tax splitting, how likely would you be to use it for dinner or late-night cravings?**  
   - 5-point Likert scale (`1 = Very Unlikely` to `5 = Very Likely`)
8. **What is the longest cutoff window you would tolerate to save ~₹35–₹50 on fees?**  
   - `10 mins` / `20 mins` / `30 mins` / `45 mins` / `I prefer instant solo delivery`
9. **Which role would you prefer?**  
   - `Mostly Joiner` / `Happy to be Captain occasionally` / `Would act as Captain regularly if split tracking is automated`
10. **Open text:** *What is the single biggest trust or coordination concern you would have about picking up a shared batch at your hostel gate?*

---

## 4. Semi-Structured Qualitative Interview Guide (20 mins)

1. **Last Order Walkthrough:** *"Walk me through the last time you ordered food to your hostel. From craving to picking it up at the gate, where did you feel annoyed or hesitant?"*
2. **Solo vs. Group Decision:** *"When do you message friends before ordering vs. just ordering alone? What makes you give up on organizing a group?"*
3. **Captain Friction:** *"Think about the last time you paid for a group order. How did you split fees/GST, and how long did it take for everyone to pay you back and collect their bags?"*
4. **Live Prototype Reaction (Think-Aloud):** Show Campus Circles (`/`, `/c/H4BIRY`, and `/insights` clearly labeled as demo fixtures) and observe:
   - Do they understand the cutoff countdown and minimum participant threshold immediately?
   - Does the **Individual Fee-Split Ledger** feel fair (equal fixed-fee share + proportional GST)?
   - Would they trust the **Hostel Gate Pickup Checklist** at the security cabin?
5. **Privacy & Guardrails:** *"What information about your order are you comfortable showing to wingmates in a batch vs. what should stay private?"*

---

## 5. Proposed Controlled Campus Pilot (Phase 2 Validation)

If survey and interview signals support H1–H4, run a small, time-boxed campus pilot (2 hostels, 2 weeks):

- **Primary Metrics to Measure:**
  - **Batch Completion Rate:** `%` of created circles that reach `minParticipants` before cutoff and lock without cancellation.
  - **Time-to-Lock:** Median minutes from circle creation to Captain lock.
  - **Average Active Ordering Size:** Mean ordering members per locked batch.
  - **Post-Order Split Settlement Time:** Time until all ordering members are marked settled (`settled: true`).
  - **Repeat Participation Rate:** `%` of students who join or captain ≥2 circles during the 2-week pilot.
- **Privacy & Ethics Protocol:**
  - Informed consent before any survey, interview, or pilot participation.
  - No public display of individual student phone numbers, room numbers outside a joined circle, or personal consumption analytics.
  - All demand dashboards strictly aggregate at the batch, gate, meal-window, and price-band level.
