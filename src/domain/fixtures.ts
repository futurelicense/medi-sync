import type { Candidate } from './types.ts'

export const AUTHORIZED_ROUTE = 'Authorized demo practice'
export const DESTINATIONS = [AUTHORIZED_ROUTE, 'Unregistered destination'] as const
export const AS_OF = '2026-11-21'
export const REVIEW_DUE = '2026-11-22'
export const WORKED_IDS = ['DIS-017', 'MED-017', 'DIS-018', 'DIS-019'] as const
export const SOURCE_ORG = 'Demo General Hospital'
export const MAPPING_VERSION = 'v1'

export type Fixture = {
  id: string
  resource: string
  type: 'Discharge summary' | 'Medication change'
  effective: string
  link: string
  classification: string
  original: string
  normalized: string
  candidate: Candidate[]
  note: string
  blockedVerification: boolean
  summary: string
  rxcui: string
  medication: string
  code: string
}

export const FIXTURES: Fixture[] = [
  {
    id: 'DIS-017',
    resource: 'doc-17',
    type: 'Discharge summary',
    effective: '2026-11-20T13:00Z',
    link: 'LINK-04',
    classification: 'New information',
    original: 'Discharge summary available',
    normalized: 'DocumentReference pending receiver confirmation',
    candidate: [{ link: 'LINK-04', score: 0.99 }],
    note: 'Authoritative crosswalk fixture.',
    blockedVerification: false,
    summary: 'The authoritative crosswalk already names LINK-04. The event can move to delivery once the route is authorized.',
    rxcui: '',
    medication: '',
    code: 'LOINC 18842-5',
  },
  {
    id: 'MED-017',
    resource: 'med-17',
    type: 'Medication change',
    effective: '2026-11-20T13:05Z',
    link: 'LINK-04',
    classification: 'Clinically material discrepancy',
    original: 'Hospital source indicates discontinued',
    normalized: 'Receiver snapshot indicates active',
    candidate: [{ link: 'LINK-04', score: 0.99 }],
    note: 'Clinical review required before any field can change.',
    blockedVerification: false,
    summary: 'Synthetic lisinopril 10 MG oral tablet. The hospital source says discontinued. The receiving snapshot still says active.',
    rxcui: '314076',
    medication: 'lisinopril 10 MG Oral Tablet',
    code: 'RxNorm 314076',
  },
  {
    id: 'DIS-018',
    resource: 'doc-18',
    type: 'Discharge summary',
    effective: '2026-11-20T14:10Z',
    link: '',
    classification: 'New information',
    original: 'Discharge summary available',
    normalized: 'DocumentReference awaiting identity review',
    candidate: [
      { link: 'LINK-11', score: 0.91 },
      { link: 'LINK-12', score: 0.88 },
    ],
    note: 'Close candidate scores. Verify authoritative evidence.',
    blockedVerification: false,
    summary: 'Two close candidates. A steward verifies one link from authoritative evidence before the document can move.',
    rxcui: '',
    medication: '',
    code: 'LOINC 18842-5',
  },
  {
    id: 'DIS-019',
    resource: 'doc-19',
    type: 'Discharge summary',
    effective: '2026-11-20T15:00Z',
    link: '',
    classification: 'Indeterminate',
    original: 'Unresolved source reference',
    normalized: 'Mapping and identity review required',
    candidate: [{ link: 'LINK-20', score: 0.96 }],
    note: 'Trusted identifier conflict.',
    blockedVerification: true,
    summary: 'The candidate score is high, and a trusted identifier still conflicts. Verification stays blocked until the conflict is cleared outside this fixture.',
    rxcui: '',
    medication: '',
    code: 'LOINC 18842-5',
  },
]

export function fixtureById(id: string): Fixture | undefined {
  return FIXTURES.find((fixture) => fixture.id === id)
}

export function fixturePreview(fixture: Fixture): Record<string, unknown> {
  if (fixture.type === 'Medication change') {
    return {
      resourceType: 'MedicationStatement',
      id: fixture.resource,
      status: 'unknown',
      medicationCodeableConcept: {
        text: fixture.medication,
        coding: [{ system: 'http://www.nlm.nih.gov/research/umls/rxnorm', code: fixture.rxcui, display: fixture.medication }],
      },
      note: [{ text: fixture.original }],
      extension: [{ url: 'https://example.org/synthetic', valueBoolean: true }],
    }
  }
  return {
    resourceType: 'DocumentReference',
    id: fixture.resource,
    status: 'current',
    type: { coding: [{ system: 'http://loinc.org', code: '18842-5', display: 'Discharge summary' }] },
    date: fixture.effective,
    description: fixture.original,
    extension: [{ url: 'https://example.org/synthetic', valueBoolean: true }],
  }
}
