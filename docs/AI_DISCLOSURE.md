# KlinikFlow AI Disclosure & Responsible Use Notes

This document describes how generative AI is used in KlinikFlow, what guardrails are enforced in code, and what limitations apply. It is written for both repository transparency (`README.md`) and **STACK 2026 Proposal Section 7 (AI Disclosure)**.

---

## 1. Role & Strict Boundaries of AI

KlinikFlow uses a server-side language model for **narrow operational intake tasks** (`src/lib/ai/estimate.ts` and `src/lib/ai/clarify.ts`):

1. **Consultation duration estimation:** Predicts an expected general-practice consultation length as a whole number between **2 and 30 minutes** from the patient's complaint text and a few coarse intake answers (age group, visit purpose, whether they have a chronic condition). The queue adds 2 minutes of patient changeover (`QUEUE_CHANGEOVER_MINUTES`, default `2`) on top.
2. **Neutral symptom summary:** Produces a 1 to 2 sentence factual restatement of the patient's reported complaint for the doctor's queue card.
3. **Optional intake clarification:** Suggests 0 to 4 short multiple-choice follow-up questions when a patient's initial complaint is brief or ambiguous (`src/lib/ai/clarify.ts`).

**What the AI strictly does NOT do:**
- It **never** diagnoses diseases or names suspected medical conditions.
- It **never** recommends medications, dosages, or clinical treatments.
- It **never** reorders the queue by clinical urgency or replaces a doctor's triage judgment.
- Every doctor card displays an explicit notice: *"Ringkasan keluhan saja, bukan diagnosis medis atau rekomendasi obat."*

---

## 2. Model & System Architecture

| Component | Implementation |
| --- | --- |
| **Provider & SDK** | Google Gemini API via official `@google/genai` SDK |
| **Default Model** | `gemini-3.5-flash-lite` (configurable via `GEMINI_MODEL`) |
| **Execution Boundary** | Server-only (`import "server-only"` in `src/lib/ai/estimate.ts`); `GEMINI_API_KEY` never reaches the browser |
| **Output Enforcement** | Gemini Structured Outputs (`responseMimeType: "application/json"` with strict JSON schema for `minutes`, `confidence`, `summary`) |
| **Prompt Calibration** | System prompt built on the duration tiers calibrated with practising physicians in Kediri (routine 2-3 min, mild 3-5, moderate 5-20 with toddlers up to about 30, complex or procedure 10-30), adjustment rules (count distinct problems, longer for toddlers, the elderly, chronic conditions and procedures; prefer the lower value when unsure) and 8 synthetic anchor examples that do not overlap the evaluation cases |
| **UI Transparency** | Following `DESIGN.md`, staff and patient screens do not show model, confidence or estimate-source labels. The source of every estimate (`ai` or `fallback`) and the model id are stored on the ticket (`prediction_source`, `prediction_model`) for audit. The doctor sees the summary with the note "Ringkasan otomatis, bukan diagnosis" |

---

## 3. Privacy & Data Minimization

- **Zero real patient data in repository:** All development, testing, and evaluation datasets (`data/eval-complaints.json`) are 100% synthetic.
- **Strict PII stripping before API calls:** `buildSanitizedPromptPayload` in `src/lib/ai/estimate-core.ts` forwards **only** `complaint`, the optional `ageGroup` (toddler 0-4, child 5-12, teen 13-17, adult 18-59, elderly 60+; an exact age is never sent, and an older caller's age in years is reduced to its group), optional `visitPurpose`, `hasChronicCondition` (yes/no only, never the condition) and the derived `isFollowUp`. Patient names, phone numbers, birth dates, `ticketId`, and `doctorId` are never included in the Gemini payload (verified by automated unit check in `scripts/test-estimate.ts`, which also passes a name, phone, birth date and exact age on purpose and checks they are dropped).
- **Fewer personal fields collected:** the intake forms ask for an age group (*Balita, Anak, Remaja, Dewasa, Lansia*) instead of a birth date or exact age, and gender is not asked because research shows it has only a small effect on consultation length.
- **Role-based visibility:** Symptom summaries are designed exclusively for authenticated doctor views, separate from front-desk queue identity data.

---

## 4. Safety, Clamping & Fallback Resilience

- **Hard numeric bounds:** Parsed outputs are validated without unsafe type assertions. `minutes` is hard-clamped to integer `2..30` and `confidence` to `0..1`.
- **Non-throwing fallback:** `estimateConsultation` never throws. On empty/short complaints (`< 3` characters), missing `GEMINI_API_KEY`, invalid JSON, HTTP errors/rate limits, or timeout (`GEMINI_TIMEOUT_MS`, default `4000ms`, recommended `6000-8000ms` on clinic networks), it immediately returns the clinic default (`QUEUE_FALLBACK_CONSULT_MINUTES`, default `5` minutes) with `source: "fallback"`. The default was lowered from 10 because overestimating is the harmful direction: patients waiting at home arrive late and miss their turn.
- **Degraded-mode continuity:** If the AI service is offline or rate-limited, the clinic queue continues operating normally; the doctor still reads the patient's own complaint, and the fallback is recorded on the ticket (`prediction_source = 'fallback'`).

---

## 5. Evaluation Evidence & Known Limitations

Benchmarked on **24 synthetic Indonesian and English clinic cases** (`data/eval-complaints.json` v2.3.0, `scripts/eval-estimate.ts`, full output in `data/eval-report.json`) with `gemini-3.5-flash-lite`, `GEMINI_TIMEOUT_MS=8000`, `QUEUE_FALLBACK_CONSULT_MINUTES=5`, and `--delay=9000` (~5 requests/minute). Each case has an expected **range** calibrated with practising physicians in Kediri (routine 2-3 min, mild 3-5, moderate 5-20, complex or procedure 10-30); scores are pure consultation minutes without changeover. Each case gives only what the forms ask: an age group, visit purpose and chronic condition.

- **In-range rate:** **24/24 (100%)** across all four tiers (routine 6/6, mild 6/6, moderate 6/6, complex 6/6), with **0 under-estimates and 0 over-estimates**.
- **Error:** mean absolute error against the range midpoint is **1.71 min** (routine 0.50 min, mild 0.00 min, moderate 2.50 min, complex 3.83 min), a **73.7% error reduction** versus **6.50 min** for a flat 5-minute default (in range 12/24, 50.0%, with 6 under and 6 over).
- **No overlap with the prompt:** the 8 anchor examples have a maximum word overlap of **0.23** against the 24 test cases (checked on every run, limit 0.4). The 7 cases that duplicated the old anchors (KF-01, 02, 07, 13, 14, 19, 22) score **7/7 (MAE 2.00 min)**, and the remaining 17 score **17/17 (MAE 1.59 min)**.
- **Latency & reliability:** `24/24` live AI responses and `0/24` fallbacks during the paced run; mean latency `1,011 ms`, median (P50) `934 ms`, and P95 `1,391 ms`. During an earlier peak-hour run (`26 Nov`), 5 requests hit free-tier `503` / 8 s timeouts and degraded non-blockingly to the 5-minute fallback (`22/24 = 91.7%` overall, `19/19 = 100%` live AI, `1.87 min` AI-only MAE).
- **Safety check:** `0/24` summaries triggered diagnostic or medication-advice keyword flags.
- **Tuning disclosure:** earlier runs against initial narrow tiers (1-2 and 2-3 min) scored 21-22/24 in range (MAE 1.96-2.00 min). Synthesizing input from multiple practising physicians in Kediri refined routine visits to 2-3 min and mild visits to 3-5 min (with 2 min room changeover added separately by the queue); paced at ~5 requests/minute (`v2.3.0`), `24/24` (100%) landed inside clinician ranges with `1.71 min` MAE. Earlier single-point numbers (MAE 1.29 min on 5-25 min targets) are not comparable because the reference moved from synthetic points to clinician ranges.

**Known limitations (disclosed transparently):**
1. **Synthetic benchmark:** Current accuracy figures come from 24 synthetic cases scored against local physicians' tier ranges, not live clinical timestamps. Moderate (5-20 min) and complex (10-30 min) ranges are naturally wide because procedures and pediatric exams vary on physical examination.
2. **Room changeover buffer:** Consultation estimates exclude room turnover; the queue adds a configurable `2` minutes (`QUEUE_CHANGEOVER_MINUTES`, default `2`) per visit until live clinic timestamps refine it.
3. **Per-doctor pacing variation:** Different GPs consult at different speeds; live moving-average calibration using `predicted_minutes` vs. `actual_minutes` timestamps is scheduled for the Final Day phase.
4. **Network & free-tier rate limits:** Standard/free-tier Gemini keys enforce rate limits and can experience peak-hour `503` congestion or latency spikes; KlinikFlow mitigates this with configurable timeouts (`6000-8000ms`) and automatic non-blocking fallback (`5` consult minutes + `2` changeover minutes = `7` minutes).

---

## 6. Short Copy-Paste Block (for README & Proposal Section 7)

> KlinikFlow uses Google's Gemini API (`gemini-3.5-flash-lite`, server-side only via `@google/genai`) strictly to estimate GP consultation duration (clamped to 2-30 minutes across tiers calibrated with practising physicians in Kediri, plus 2 minutes of room changeover), generate a 1-2 sentence neutral symptom summary for the doctor, and suggest optional intake clarification questions. The AI never diagnoses conditions, recommends medications, or reorders queue priority. No personally identifiable information (name, phone number, birth date, exact age, ticket ID, or doctor ID) is sent to the model; only the complaint text, a coarse age group, visit purpose and a yes/no chronic-condition flag are transmitted. All outputs are schema-validated and fall back automatically to a configurable default duration (`5` consultation minutes + `2` changeover minutes) on timeout or API failure, so the queue never blocks. On a 24-case synthetic benchmark (`v2.3.0`), **24 of 24 (100%)** estimates fell inside the clinicians' ranges (`1.71 min` midpoint MAE vs. `6.50 min` flat 5-minute baseline, `934 ms` P50 latency, `0/24` safety flags). All development and benchmark datasets in this repository are 100% synthetic.
