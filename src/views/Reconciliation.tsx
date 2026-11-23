import { useState } from 'react'
import { fetchLabel, type LabelInfo } from '../api/client.ts'
import { Badge, Card, Field, Form, Note, PageTitle, SelectInput, Table, TextArea } from '../components/ui.tsx'
import { fixtureById } from '../domain/fixtures.ts'
import { RECONCILE_DECISIONS, canAct } from '../domain/types.ts'
import { reconciliationQueue } from '../domain/workflow.ts'
import { statusTone } from '../format.ts'
import { submitReconciliation, useUi, useWorkspace } from '../state/store.ts'

export function ReconciliationView() {
  const workspace = useWorkspace()
  const ui = useUi()
  const queue = reconciliationQueue(workspace)
  const acting = canAct(ui.role, 'Clinical reviewer')
  const medications = workspace.events.flatMap((event) => {
    const fixture = fixtureById(event.id)
    return fixture?.rxcui ? [{ id: event.id, status: event.status, medication: fixture.medication, rxcui: fixture.rxcui }] : []
  })

  return (
    <>
      <PageTitle title="Reconciliation" subtitle="Both the hospital source and the receiving snapshot stay visible. A reviewer decides whether a consequential update may proceed." />
      <Card title="Discrepancy queue">
        <Table
          headers={['Event / classification', 'Hospital source', 'Receiving snapshot or mapping', 'Owner / due']}
          rows={queue.map((event) => [
            <span key={event.id}>
              <strong>{event.id}</strong>
              <br />
              <Badge tone="warn">{event.classification}</Badge>
              {event.disposition && (
                <>
                  <br />
                  <span className="fine muted">{event.disposition}</span>
                </>
              )}
            </span>,
            event.original,
            event.normalized,
            `Clinical reviewer · ${event.due}`,
          ])}
        />
      </Card>
      {queue.length > 0 && acting && (
        <Card title="Record clinical disposition">
          <Form formKey={`reconcile-${ui.saveCount}`} submit="Record disposition" onSubmit={submitReconciliation}>
            <Field label="Event">
              <SelectInput name="id" options={queue.map((event) => ({ value: event.id, label: `${event.id} · ${event.type}` }))} />
            </Field>
            <Field label="Disposition">
              <SelectInput name="decision" options={RECONCILE_DECISIONS.map((decision) => ({ value: decision, label: decision }))} />
            </Field>
            <Field label="Decision rationale">
              <TextArea name="reason" />
            </Field>
          </Form>
        </Card>
      )}
      {queue.length > 0 && !acting && <Note>A clinical reviewer records the disposition. Requesting more information leaves the event in this queue.</Note>}
      {medications.map((item) => (
        <MedicationContext key={item.id} id={item.id} status={item.status} medication={item.medication} rxcui={item.rxcui} />
      ))}
    </>
  )
}

function MedicationContext({ id, status, medication, rxcui }: { id: string; status: string; medication: string; rxcui: string }) {
  const [label, setLabel] = useState<LabelInfo | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function load() {
    setPending(true)
    setError('')
    try {
      setLabel(await fetchLabel(rxcui))
    } catch (caught) {
      setLabel(null)
      setError(caught instanceof Error ? caught.message : 'Label lookup failed.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Card title={`Public medication context · ${id}`}>
      <p>
        <strong>{medication}</strong> · RxCUI {rxcui} · <Badge tone={statusTone(status)}>{status}</Badge>
      </p>
      <p className="muted">OpenFDA supplies a public label excerpt for the reviewer. It is not a dosing instruction and it does not decide the discrepancy.</p>
      <button className="btn alt" type="button" onClick={() => void load()} disabled={pending}>
        {pending ? 'Working…' : 'Load public label'}
      </button>
      {error && <p className="result">{error}</p>}
      {label && !label.found && (
        <p className="result">
          No public label was returned. RxNorm name: {label.name || 'not found'}. {label.labelError}
        </p>
      )}
      {label?.found && (
        <dl className="defs result">
          <div><dt>RxNorm</dt><dd>{label.name} · {label.tty}</dd></div>
          <div><dt>Label names</dt><dd>{[label.brand, label.generic].filter(Boolean).join(' · ') || '—'}</dd></div>
          <div><dt>Indications excerpt</dt><dd>{label.indications || '—'}</dd></div>
          <div><dt>Warnings excerpt</dt><dd>{label.warnings || '—'}</dd></div>
        </dl>
      )}
    </Card>
  )
}
