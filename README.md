# Afya-Sync

Person-centered residential care coordination demo, based on the client’s HHS-IF presentation. The main workspace follows Alex, a synthetic 28-year-old group home resident, through daily observations, review assignment, acknowledgement, and documented follow-up.

## Frontend scope and persistence

The resident workspace is frontend-only. Observations, support preferences, concerns, demo sharing selections, and a local change history persist under `medi-sync-residential-v1` in localStorage. No data is transmitted to care organizations. Role selection simulates different interfaces; it is not authentication or a security boundary. Sharing checkboxes illustrate preferences only.

The landing page introduces connected residential support. `#/login` selects a demo role; `#/workspace` opens the resident workspace. Refreshing returns to demo entry while saved records remain. Family representatives have a read-only demo view. Demo operators can open the original discharge workflow under **Exchange administration**; its existing browser records remain separate.

Main pages: Dashboard, Resident profile, Daily observations, Care timeline, Care plans, Care coordination, Care network, Emergency summary, Reports, and Sharing and audit. The emergency summary supports printing. Clinical doses, readings, allergies, and contacts absent from the deck remain unspecified. No AI clinical assessment or live provider connection is implemented.

### Residential workflow

Direct support professionals record an observation and assign a concern to a responsible person or team. Residential managers, care coordinators, clinical reviewers, and demo operators can acknowledge the concern with a next-action note, then close it with completion evidence. Both notes remain visible. A source observation can have one active concern at a time; a new review can be assigned after closure. Family representative views remain read-only. Support preferences and demo sharing selections are editable by demo operators, residential managers, and care coordinators.

Dashboard counts, the timeline, reports, and emergency summary derive from the same saved records. Open tabs receive localStorage changes; stale saves are rejected and failed saves preserve draft input. The original discharge example remains separate and is not synchronized with Alex’s records.

### Role-specific navigation

| Role | Available pages |
| --- | --- |
| Demo operator | All pages, including exchange administration |
| Direct support professional | Dashboard, resident profile, daily observations, care plans, care coordination, emergency summary |
| Residential manager | All resident-care pages, reports, sharing and audit; no exchange administration |
| Care coordinator | Dashboard, resident profile, care timeline, care plans, care coordination, care network, emergency summary, sharing and audit |
| Clinical reviewer | Dashboard, resident profile, daily observations, care timeline, care plans, care coordination, emergency summary |
| Family representative | Dashboard, resident profile, care plans, care coordination, care network; read-only |

Menus, page selection, and shortcuts use the same access policy. Switching roles returns to the dashboard. Family dashboards omit raw observation lists and observation-entry shortcuts. Coordinators can assign concerns from the coordination page without an observation-entry page. All restrictions remain frontend simulation over browser-local data.

### Verification

`npm test` covers workflow transitions, roles, input validation, and saved-record recovery. `npm run build` checks TypeScript and production output. `review/workflow.mjs` exercises the full UI in Chromium against a running dev server (default `http://127.0.0.1:4178`). Run with Playwright available: `node review/workflow.mjs [playwright-module-path] [chromium-executable-path]`. `REVIEW_URL` can select a different local preview. Browser checks use an isolated context and synthetic records.

## Run Simulation

Use **Run Simulation** on the landing page, or enter as Demo operator or Residential manager and use the workspace control. A ten-stage scripted care episode advances every 3.2 seconds at 1× speed (also 2× and 4×). It loads resident context and scenario sharing preferences, records an observation, assigns a concern, simulates network acknowledgements, records clinical acknowledgement, reviews support preferences, prepares emergency continuity, records follow-up, closes the concern, and updates monitoring.

**Follow stages** opens each stage’s page when permitted for the viewing role. Pause/resume, view-current-stage, run-again, and exit controls are available. Role restrictions remain in effect; automatic actors are labeled independently of the selected viewing role. Manual record edits and legacy exchange actions are unavailable during playback.

Simulation data is cloned from the normal workspace and saved separately under `afya-sync-simulation-v1`. Normal resident and legacy exchange storage keys retain their original identifiers for compatibility with existing browser data. Exiting restores the normal workspace. Reloaded playback resumes only after an explicit resume action. External systems, medication changes, and emergency calls are not executed. Scenario sharing covers all eight simulated participants without changing normal sharing preferences.

## Run

```bash
npm install
cp .env.example .env
npm run dev
```

Set `HF_TOKEN` to a Hugging Face token with Inference Providers permission. Without it, the prediction lab keeps the local explanation. The token is read by the Vite server and is not shipped to the browser.

The default model is `Qwen/Qwen2.5-7B-Instruct` on the Hugging Face router. It follows a short rewrite instruction and is served without extra hosting. Set `HF_MODEL` if your token can call a different instruct model. The route badge does not change with the model.

## What the prototype kept

The single-file prototype is the workflow: four synthetic fixtures, role-limited pages, duplicate suppression, a blocked trusted-identifier conflict on DIS-019, reconciliation that preserves both values, pause, unique receipts, follow-up only after a confirmed discharge, the pilot cohort comparison, and the generated-pair logistic check.

Groq is not called. The explanation job moved to Hugging Face, with the same limit: a profile enum, an alternate, and a threshold.

## Reference APIs

| API | Why it is here |
| --- | --- |
| Hugging Face router | Rewrite the precomputed synthetic route. |
| NLM RxNav | RxCUI name and approximate medication match for reconciliation. |
| NLM Clinical Tables | LOINC documents, ICD-10-CM problems, RxTerms names. |
| OpenFDA drug labels | Public indication and warning excerpt beside a medication change. |
| NPPES | Public organization or individual NPI for an endpoint party. |
| SMART and HAPI FHIR R4 | Allowlisted capability check for the discharge resource set. No write. |

## Public datasets

Synthea and the SMART sandbox supply synthetic FHIR shape. CMS DE-SynPUF and the Synthetic RIF files are reserved for a later payer adapter. Febrl is the labeled set for a real identity precision and recall study; the on-screen model is only a software check. USCDI and US Core define the contract. RxNorm, LOINC, OpenFDA labels, NPPES, and CMS Care Compare cover terminology, medication reference, provider identity, and hospital-level outcome context.

## Roles

Demo operator sees every page. Integration lead receives and sends. Data steward verifies links. Clinical reviewer decides discrepancies. Receiving team confirms receipts and follow-up. Oversight sees outcomes, the contract, and the audit trail.
