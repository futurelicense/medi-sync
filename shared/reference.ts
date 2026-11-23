export const FHIR_SANDBOXES = [
  { id: 'smart', label: 'SMART Health IT R4 sandbox', base: 'https://r4.smarthealthit.org' },
  { id: 'hapi', label: 'HAPI FHIR R4 public test', base: 'https://hapi.fhir.org/baseR4' },
] as const

export type SandboxId = (typeof FHIR_SANDBOXES)[number]['id']

export const FHIR_RESOURCES = [
  'Patient',
  'DocumentReference',
  'Composition',
  'MedicationStatement',
  'MedicationRequest',
  'Task',
  'Provenance',
  'AuditEvent',
] as const

export function sandboxById(id: string): (typeof FHIR_SANDBOXES)[number] | null {
  return FHIR_SANDBOXES.find((item) => item.id === id) ?? null
}

export type CatalogLink = {
  name: string
  use: string
  href: string
  access: string
}

export const DATASETS: CatalogLink[] = [
  {
    name: 'Synthea',
    use: 'Synthetic FHIR R4 patients for exchange fixtures, documents, medications, and engineered matching tests. Cross-site pair labels have to be built separately.',
    href: 'https://synthea.mitre.org/downloads',
    access: 'Public download',
  },
  {
    name: 'SMART Health IT sample patients',
    use: 'Public R4 sandbox populated from Synthea. Use it to read a capability statement and resource shape. This workspace never writes to it.',
    href: 'https://r4.smarthealthit.org',
    access: 'Public read',
  },
  {
    name: 'CMS DE-SynPUF',
    use: 'Synthetic Medicare beneficiary, inpatient, carrier, and prescription claims for a later payer adapter and mapping checks.',
    href: 'https://www.cms.gov/data-research/statistics-trends-and-reports/medicare-claims-synthetic-public-use-files',
    access: 'Public download',
  },
  {
    name: 'CMS Synthetic RIF',
    use: 'Synthetic claims-format files for that same later payer adapter. The guide describes the layout used in mapping checks.',
    href: 'https://data.cms.gov/sites/default/files/2023-05/d51e1218-68c3-4c7c-9598-0b81f22fe903/User%20Guide%20-%20CMS%20Synthetic%20RIF%20Files%20May%202023_AM508_v2.pdf',
    access: 'Public guide',
  },
  {
    name: 'Febrl record-linkage sets',
    use: 'Labeled person-record pairs for identity precision and recall. They are the benchmark for a real matching study. The on-screen logistic model is only a software check.',
    href: 'https://recordlinkage.readthedocs.io/en/latest/ref-datasets.html',
    access: 'Public download',
  },
  {
    name: 'USCDI',
    use: 'Data classes and elements the exchange contract has to cover: demographics, medications, clinical notes, problems, and provenance.',
    href: 'https://isp.healthit.gov/united-states-core-data-interoperability-uscdi',
    access: 'Public standard',
  },
  {
    name: 'HL7 US Core',
    use: 'FHIR R4 profiles for Patient, DocumentReference, MedicationRequest, and the rest of a discharge packet.',
    href: 'https://hl7.org/fhir/us/core/',
    access: 'Public standard',
  },
  {
    name: 'RxNorm',
    use: 'Normalized medication names and RxCUIs for reconciliation. Monthly files need a free UMLS license. The RxNav API used here does not.',
    href: 'https://www.nlm.nih.gov/research/umls/rxnorm/index.html',
    access: 'Public API, licensed files',
  },
  {
    name: 'LOINC',
    use: 'Codes for the discharge summary and other clinical documents. Search is public through NLM Clinical Tables. The full table needs a free LOINC license.',
    href: 'https://loinc.org/downloads/',
    access: 'Public search, licensed table',
  },
  {
    name: 'OpenFDA drug labels',
    use: 'Structured labels so a reviewer can read indications and warnings beside a medication change. Reference only, not a dosing instruction.',
    href: 'https://open.fda.gov/apis/drug/label/',
    access: 'Public API and download',
  },
  {
    name: 'NPPES NPI Registry',
    use: 'Public provider and organization identity for an endpoint agreement. This is not a patient index.',
    href: 'https://npiregistry.cms.hhs.gov/search',
    access: 'Public',
  },
  {
    name: 'CMS Care Compare — unplanned hospital visits',
    use: 'Hospital-level readmission measures for pilot context. They are not patient-level confirmation rates.',
    href: 'https://data.cms.gov/provider-data/topics/hospitals/unplanned-hospital-visits',
    access: 'Public',
  },
]

export type InterfaceRow = {
  name: string
  contract: string
  detail: string
  status: string
}

export const INTERFACES: InterfaceRow[] = [
  {
    name: 'Hugging Face',
    contract: 'POST /api/explain',
    detail: 'Rewrites a precomputed synthetic route. The request is a profile enum, an alternate, and a threshold. No patient text and no write permission.',
    status: 'Default model',
  },
  {
    name: 'RxNorm',
    contract: 'GET /api/rxnorm?rxcui=',
    detail: 'Canonical name, term type, and synonym from the public RxNav properties method.',
    status: 'Live, no key',
  },
  {
    name: 'RxNorm approximate match',
    contract: 'GET /api/rxnorm/approximate?term=',
    detail: 'Maps a short medication string to candidate RxCUIs during reconciliation.',
    status: 'Live, no key',
  },
  {
    name: 'NLM Clinical Tables',
    contract: 'GET /api/terminology?kind=loinc|icd10cm|rxterms',
    detail: 'LOINC documents, ICD-10-CM problems, and RxTerms drug names used in the exchange contract.',
    status: 'Live, no key',
  },
  {
    name: 'OpenFDA drug label',
    contract: 'GET /api/label?rxcui=',
    detail: 'Public label excerpt for a medication code. Shown beside a discrepancy as reference, not as advice.',
    status: 'Live, no key',
  },
  {
    name: 'NPPES',
    contract: 'GET /api/npi?number=',
    detail: 'Public organization or individual record for an endpoint party.',
    status: 'Live, no key',
  },
  {
    name: 'FHIR capability',
    contract: 'GET /api/fhir/capability?sandbox=smart|hapi',
    detail: 'Reads metadata from an allowlisted public sandbox and checks the discharge resource set. No clinical write.',
    status: 'Live, no key',
  },
  {
    name: 'Provenance and audit',
    contract: 'Local AuditEvent-style log',
    detail: 'Records the role, reference, action, and reason from receipt through task outcome.',
    status: 'Browser only',
  },
]

export const PROFILE_ROWS = [
  ['Identity', 'Patient', 'Authoritative crosswalk or human verification'],
  ['Discharge document', 'DocumentReference / Composition', 'Preserve the source reference and clinical effective time'],
  ['Medication change', 'MedicationStatement / agreed resource', 'Review a consequential discrepancy before any write'],
  ['Follow-up', 'Task', 'Receiving owner and completion evidence'],
  ['Lineage and audit', 'Provenance / AuditEvent', 'Preserve source, transformation version, decisions, and receipt'],
] as const

export const VALIDATION_STAGES = [
  'Synthetic fixtures with duplicate, timeline, identity, and mapping errors.',
  'Retrospective validation on adjudicated records.',
  'Shadow testing without clinical writes.',
  'Bounded human-reviewed pilot, then independent transfer testing.',
] as const
