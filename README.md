# MEDI-SYNC

Discharge-to-primary-care workspace. An authorized hospital event moves through identity review, medication reconciliation, receiver confirmation, and follow-up. Every write stays with a person. Records in this browser are synthetic.

Hugging Face is the default explanation model. It rewrites a route the browser has already computed from a fixed synthetic profile. It does not verify a patient, approve a medication change, or send a write.

## Public pages

The default entry is the product landing page. `#/login` offers role-based demo access, and `#/workspace` opens the existing workspace after selecting a role. Use **Exit demo** to return to the login page. This is a synthetic demo entry flow, not account authentication; no credentials are collected. Refreshing the workspace returns to demo login while saved synthetic workspace data stays in this browser.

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
