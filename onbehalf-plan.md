# OnBehalf — Product, Tech & Launch Plan

A verified human concierge service for families in Tamil Nadu, India — built around trust, calm communication, and transparent execution.

---

## 1. Brand Identity & Design System

* **Brand Name:** OnBehalf
* **Color Palette:**
  * Deep Forest Green: `#143627` (primary buttons, headers, trust anchors)
  * Antique Gold: `#D4AF37` (accents, highlights, borders)
  * Warm Ivory: `#FAF9F5` (page background, breathable layout)
* **Visual Assets:** Official logo + 4 real service photographs embedded directly in the web app with zero broken image icons.
* **Hero Experience:** 5-second auto-rotating carousel showcasing each core service with a distinct short tagline.

---

## 2. Services, Tiers & Coverage Boundaries

| Service | Tagline | Coverage Zone | Tier | Special Matching |
| --- | --- | --- | --- | --- |
| **Safe Pickup & Escort** | *"Steady hands on the road."* | Coimbatore ↔ Thiruchengode | Guardian | Female Guardian available; OTP required |
| **Accompany & Assist** | *"Patience in every room."* | Coimbatore only | Guardian | Female Guardian available |
| **Church & Prayer Visits** | *"Reverence kept for your home."* | Across Tamil Nadu | Representative | Photo confirmation & prayer notes |
| **Personal Shopping & Errands** | *"Thoughtful care at the door."* | Coimbatore only | Representative | Conditional Gift Packing step when gifting |
| **Custom Request** | Reviewed by Ops | Case-by-case | Ops Assigned | Manual review before confirmation |

---

## 3. Pricing & Operational Policy

* **Dispatch Fee (Upfront):** ₹149 fixed booking fee (paid at checkout before dispatch)
* **Active Execution Rate:** ₹299 / hour
* **Outstation Waiting Grace:** 60 minutes included (₹50 per 15-minute block thereafter)
* **Elder Comfort Breaks:** Deducted from waiting time (never penalized)
* **Pass-Through Expenses:** Billed at actuals with photo receipts (fuel/tolls, shopping items, offerings, gift packing)

---

## 4. Three-Layer Concierge Pipeline

### Layer 1 — Conversational Personal Intake Agent (Live AI)

* Reads plain-English customer requests (e.g., *"Buy sweets from A2B hotel in Pilameadu and pick up my friend..."*).
* Normalizes local landmarks (`Pilameadu` → `Peelamedu, Coimbatore`).
* Detects passenger cues (`mom`, `her` → `femaleMatch: true`, auto-assigns **Female Guardian**).
* Asks **only** missing high-value questions one at a time (e.g., exact pickup time, elder age for midpoint comfort break, one-way vs. wait & return, or gift packing confirmation).
* Builds an ordered **Journey Map** dynamically (inserting conditional steps such as **Gift Packing** between shopping and handover).

### Layer 2 — Deterministic Policy & Corridor Checks

* Runs fixed rules in `enforcePolicies()` on the server so the AI can never override pricing or geography:
  * `Safe Pickup & Escort`: enforces Coimbatore ↔ Thiruchengode corridor, `Guardian` tier, and `requiresOtp: true`.
  * `Accompany & Assist` & `Personal Shopping & Errands`: enforces Coimbatore-only zone.
  * `Church & Prayer Visits`: allows requests across Tamil Nadu.
  * Flags `valid`, `ambiguous` (triggers landmark/Maps confirmation), or `out_of_zone` (routes to Ops review).

### Layer 3 — Task Review, Checkout & Dispatch

* **Task Review & Builder Canvas:** Customers review, reorder, or edit steps before paying ₹149.
* **Staged Dispatch Loader:** 4-step confirmation animation after checkout.
* **OTP Generation:** Generated automatically for trips and handovers that require OTP verification.
* **Representative Login & Ops Portal:** Demo credentials `REP-104` / `onbehalf2026`.

---

## 5. Current Live Technical Setup

| Component | Location / Details | Status |
| --- | --- | --- |
| **Customer Website** | Self-contained `onbehalf-site.html` (all 5 real images embedded as base64) | Ready & updated |
| **GitHub API Repo** | `https://github.com/jpetererode-cell/onbehalf-ai-api` (`api/intake.js`, CommonJS) | Live |
| **Vercel Serverless URL** | `https://onbehalf-ai-api-fjfp.vercel.app/api/intake` | Live (`POST` endpoint verified) |
| **Environment Variable** | `GEMINI_API_KEY` configured in Vercel | Configured |
| **AI Model Fallback Chain** | `gemini-3.5-flash-lite` → `gemini-3.6-flash` → `gemini-3.8-flash` → `gemini-3.1-flash-lite` | Deployed |

### API Contract (`POST /api/intake`)

* **Request Body:** `{ "rawPrompt": "...", "qaHistory": [...] }`
* **Response Body:** `{ "agentMessage": "...", "detectedBadges": [...], "tasks": [...], "nextQuestion": { ... } | null }`

---

## 6. End-to-End QA Checklist

Run these 5 checks on `onbehalf-site.html` (either in the preview panel or directly in Chrome):

* \[ \] **Test 1 — Outstation Elder Escort:** *"Pick up my mom from RS Puram, Coimbatore and drop her at Thiruchengode tomorrow morning"*
  * Expected: `Female Guardian` badge, `requiresOtp: true`, asks pickup time / elder age / one-way vs. wait & return.
* \[ \] **Test 2 — Multi-Step Shopping + Gift + Handover:** *"Buy sweets from A2B hotel in Pilameadu and pick up my friend from Facebook campus company and drop her in airport and hand over the sweets to her"*
  * Expected: Normalizes `Peelamedu, Coimbatore`, asks about gift packing & ambiguous pickup landmark, inserts **Gift Packing** step if confirmed.
* \[ \] **Test 3 — Local Accompany & Assist:** Hospital visit inside Coimbatore → `valid` (`Guardian` tier).
* \[ \] **Test 4 — Church & Prayer Visit:** Any church across Tamil Nadu (e.g., Velankanni / Madurai) → `valid` (`Representative` tier).
* \[ \] **Test 5 — Out-of-Zone Guardrail:** Shopping or escort outside allowed corridor (e.g., Chennai) → flagged `out_of_zone` / Ops review.
* \[ \] **Test 6 — Rep Portal:** Sign in with `REP-104` / `onbehalf2026` and verify assigned task visibility.

---

## 7. Next Launch Milestones

1. **Confirm Live AI Responses:** Complete the QA checklist above and tune prompt wording/chips based on real replies.
2. **Custom Domain & Production Hosting:** Host `onbehalf-site.html` on a custom domain (e.g., Vercel static deployment, Wix, or Cloudflare Pages) alongside `api/intake.js`.
3. **Real Payments & Receipts:** Connect a live UPI / payment gateway (e.g., Razorpay) for the ₹149 upfront booking fee and receipt generation.
4. **Database & Auth:** Replace demo storage and `REP-104` static login with a real database (e.g., Supabase or Firebase) storing bookings, OTPs, photo receipts, and live status updates.
5. **WhatsApp / SMS Notifications:** Trigger instant booking confirmations, Guardian assignment details, and OTP handoff alerts to customers and family members.
6. **Pilot Rollout:** Soft-launch the Coimbatore ↔ Thiruchengode corridor with vetted Guardians and collect feedback from the first 10–20 family bookings.