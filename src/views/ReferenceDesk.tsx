import { useState } from 'react'
import { fetchApproximate, fetchCapability, fetchLabel, fetchNpi, fetchRxNorm, fetchTerminology, type CapabilityInfo, type LabelInfo, type NpiInfo, type RxProperties, type TermHit } from '../api/client.ts'
import { Card, Field, Form, SelectInput, TextInput } from '../components/ui.tsx'
import { FHIR_SANDBOXES } from '../domain/catalog.ts'
import type { Fields } from '../domain/types.ts'

export function ReferenceDesk() {
  return (
    <>
      <p className="callout">These lookups run through the dev server. They use public medication, terminology, provider, and sandbox metadata. None of this text is sent to Hugging Face.</p>
      <RxPanel />
      <ApproxPanel />
      <TermPanel />
      <LabelPanel />
      <NpiPanel />
      <FhirPanel />
    </>
  )
}

function RxPanel() {
  const [drug, setDrug] = useState<RxProperties | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function onSubmit(fields: Fields) {
    setPending(true)
    setError('')
    try {
      setDrug(await fetchRxNorm(fields.rxcui ?? ''))
    } catch (caught) {
      setDrug(null)
      setError(caught instanceof Error ? caught.message : 'RxNorm is unavailable.')
    } finally {
      setPending(false)
    }
  }
  return (
    <Card title="RxNorm concept">
      <p className="muted">Canonical name for a medication code on a discrepancy, such as the lisinopril tablet on MED-017.</p>
      <Form formKey="rxnorm" submit="Look up concept" pending={pending} onSubmit={onSubmit}>
        <Field label="Public RxCUI">
          <TextInput name="rxcui" defaultValue="314076" pattern="[0-9]{1,10}" maxLength={10} />
        </Field>
      </Form>
      <LookupMessage error={error} />
      {drug && !drug.found && <p className="result">No RxNorm properties for that code.</p>}
      {drug?.found && (
        <dl className="defs result">
          <div><dt>Name</dt><dd>{drug.name}</dd></div>
          <div><dt>Term type</dt><dd>{drug.tty || '—'}</dd></div>
          <div><dt>Synonym</dt><dd>{drug.synonym || '—'}</dd></div>
        </dl>
      )}
    </Card>
  )
}

function ApproxPanel() {
  const [rows, setRows] = useState<{ rxcui: string; name: string; score: string }[] | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function onSubmit(fields: Fields) {
    setPending(true)
    setError('')
    try {
      setRows(await fetchApproximate(fields.term ?? ''))
    } catch (caught) {
      setRows(null)
      setError(caught instanceof Error ? caught.message : 'RxNorm is unavailable.')
    } finally {
      setPending(false)
    }
  }
  return (
    <Card title="RxNorm approximate match">
      <p className="muted">Map a short medication string to candidate RxCUIs before a reviewer compares the two snapshots.</p>
      <Form formKey="approx" submit="Find candidates" pending={pending} onSubmit={onSubmit}>
        <Field label="Medication name">
          <TextInput name="term" defaultValue="lisinopril" maxLength={48} />
        </Field>
      </Form>
      <LookupMessage error={error} />
      {rows && rows.length === 0 && <p className="result">No candidates returned.</p>}
      {rows && rows.length > 0 && (
        <ul className="result">
          {rows.map((row) => (
            <li key={row.rxcui}>
              {row.rxcui} · {row.name || 'name not returned'} · score {Number(row.score).toFixed(2)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function TermPanel() {
  const [items, setItems] = useState<TermHit[] | null>(null)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function onSubmit(fields: Fields) {
    setPending(true)
    setError('')
    try {
      const result = await fetchTerminology(fields.kind ?? 'loinc', fields.terms ?? '')
      setItems(result.items)
      setTotal(result.total)
    } catch (caught) {
      setItems(null)
      setError(caught instanceof Error ? caught.message : 'Clinical Tables is unavailable.')
    } finally {
      setPending(false)
    }
  }
  return (
    <Card title="NLM Clinical Tables">
      <p className="muted">LOINC for the discharge document, ICD-10-CM for problems, and RxTerms for drug names in the exchange contract.</p>
      <Form formKey="terms" submit="Search terminology" pending={pending} onSubmit={onSubmit}>
        <div className="form-grid">
          <Field label="Code system">
            <SelectInput
              name="kind"
              options={[
                { value: 'loinc', label: 'LOINC' },
                { value: 'icd10cm', label: 'ICD-10-CM' },
                { value: 'rxterms', label: 'RxTerms' },
              ]}
            />
          </Field>
          <Field label="Code or term">
            <TextInput name="terms" defaultValue="discharge summary" maxLength={48} />
          </Field>
        </div>
      </Form>
      <LookupMessage error={error} />
      {items && <p className="result muted">{total} matches. Showing {items.length}.</p>}
      {items && items.length === 0 && <p>No rows returned.</p>}
      {items && items.length > 0 && (
        <ul>
          {items.map((item) => (
            <li key={`${item.code}-${item.label}`}>{item.code ? `${item.code} · ` : ''}{item.label}</li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function LabelPanel() {
  const [label, setLabel] = useState<LabelInfo | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function onSubmit(fields: Fields) {
    setPending(true)
    setError('')
    try {
      setLabel(await fetchLabel(fields.rxcui ?? ''))
    } catch (caught) {
      setLabel(null)
      setError(caught instanceof Error ? caught.message : 'OpenFDA is unavailable.')
    } finally {
      setPending(false)
    }
  }
  return (
    <Card title="OpenFDA label excerpt">
      <p className="muted">A public label beside a medication change. Reference only.</p>
      <Form formKey="label" submit="Load label" pending={pending} onSubmit={onSubmit}>
        <Field label="Public RxCUI">
          <TextInput name="rxcui" defaultValue="314076" pattern="[0-9]{1,10}" maxLength={10} />
        </Field>
      </Form>
      <LookupMessage error={error} />
      {label && !label.found && (
        <p className="result">
          No public label for that code. RxNorm name: {label.name || 'not found'}. {label.labelError}
        </p>
      )}
      {label?.found && (
        <dl className="defs result">
          <div><dt>Names</dt><dd>{[label.brand, label.generic, label.name].filter(Boolean).join(' · ')}</dd></div>
          <div><dt>Indications</dt><dd>{label.indications || '—'}</dd></div>
          <div><dt>Warnings</dt><dd>{label.warnings || '—'}</dd></div>
        </dl>
      )}
    </Card>
  )
}

function NpiPanel() {
  const [record, setRecord] = useState<NpiInfo | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function onSubmit(fields: Fields) {
    setPending(true)
    setError('')
    try {
      setRecord(await fetchNpi(fields.number ?? ''))
    } catch (caught) {
      setRecord(null)
      setError(caught instanceof Error ? caught.message : 'The NPI registry is unavailable.')
    } finally {
      setPending(false)
    }
  }
  return (
    <Card title="NPPES organization check">
      <p className="muted">Look up a public NPI before an endpoint agreement. This is not a patient search. Leave the field blank until you have a 10-digit NPI from the registry.</p>
      <Form formKey="npi" submit="Look up NPI" pending={pending} onSubmit={onSubmit}>
        <Field label="10-digit NPI">
          <TextInput name="number" placeholder="10 digits" pattern="[0-9]{10}" maxLength={10} />
        </Field>
      </Form>
      <LookupMessage error={error} />
      {record && !record.found && <p className="result">No public NPI match.</p>}
      {record?.found && (
        <dl className="defs result">
          <div><dt>Name</dt><dd>{record.name}</dd></div>
          <div><dt>Type</dt><dd>{record.enumeration || '—'}</dd></div>
          <div><dt>Taxonomy</dt><dd>{record.taxonomy || '—'}</dd></div>
          <div><dt>Location</dt><dd>{record.location || '—'}</dd></div>
        </dl>
      )}
    </Card>
  )
}

function FhirPanel() {
  const [info, setInfo] = useState<CapabilityInfo | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function onSubmit(fields: Fields) {
    setPending(true)
    setError('')
    try {
      setInfo(await fetchCapability(fields.sandbox ?? 'smart'))
    } catch (caught) {
      setInfo(null)
      setError(caught instanceof Error ? caught.message : 'The FHIR sandbox is unavailable.')
    } finally {
      setPending(false)
    }
  }
  return (
    <Card title="Public FHIR capability">
      <p className="muted">Read metadata from an allowlisted sandbox and see which discharge resources it advertises. This does not write a resource.</p>
      <Form formKey="fhir" submit="Check capability" pending={pending} onSubmit={onSubmit}>
        <Field label="Sandbox">
          <SelectInput name="sandbox" options={FHIR_SANDBOXES.map((sandbox) => ({ value: sandbox.id, label: sandbox.label }))} />
        </Field>
      </Form>
      <LookupMessage error={error} />
      {info && (
        <div className="result">
          <p>
            {info.sandbox} · FHIR {info.fhirVersion || 'version not stated'} · {info.base}
          </p>
          <p>Present: {info.present.join(', ') || 'none of the discharge set'}.</p>
          <p>Missing: {info.missing.join(', ') || 'none'}.</p>
        </div>
      )}
    </Card>
  )
}

function LookupMessage({ error }: { error: string }) {
  if (!error) return null
  return <p className="note result">{error}</p>
}
