import { Badge, Card, Field, Form, Note, PageTitle, SelectInput, Table, TextInput } from '../components/ui.tsx'
import { CONFIRM_OUTCOMES, SEND_OUTCOMES, canAct } from '../domain/types.ts'
import { eventsWithStatus, linkedEvents } from '../domain/workflow.ts'
import { statusTone } from '../format.ts'
import { submitConfirm, submitSend, useUi, useWorkspace } from '../state/store.ts'

export function SyncView() {
  const workspace = useWorkspace()
  const ui = useUi()
  const ready = eventsWithStatus(workspace, 'Ready', 'Retry required')
  const sent = eventsWithStatus(workspace, 'Awaiting receiver')
  const canSend = canAct(ui.role, 'Integration lead', 'Receiving team')
  const canConfirm = canAct(ui.role, 'Receiving team')

  return (
    <>
      <PageTitle title="Synchronization" subtitle="Send an approved write and confirm the intended receiving outcome." />
      {workspace.paused && <Note>Interface paused. Use the participating organizations’ manual handoff process. Automated demo writes are disabled.</Note>}
      <Card title="Delivery register">
        <Table
          headers={['Event / route', 'Delivery state', 'Write attempts', 'Receiver receipt']}
          rows={linkedEvents(workspace).map((event) => [
            <span key={event.id}>
              <strong>{event.id}</strong>
              <br />
              <span className="fine">{event.destination}</span>
            </span>,
            <Badge tone={statusTone(event.status)}>{event.status}</Badge>,
            event.attempts,
            event.receipt || event.failure || 'Pending',
          ])}
        />
      </Card>
      {ready.length > 0 && canSend && (
        <Card title="Send or retry">
          <Form formKey={`send-${ui.saveCount}`} submit="Run delivery" onSubmit={submitSend}>
            <Field label="Event">
              <SelectInput name="id" options={ready.map((event) => ({ value: event.id, label: `${event.id} · ${event.type}` }))} />
            </Field>
            <Field label="Simulated transport outcome">
              <SelectInput name="outcome" options={SEND_OUTCOMES.map((outcome) => ({ value: outcome, label: outcome }))} />
            </Field>
          </Form>
        </Card>
      )}
      {sent.length > 0 && canConfirm && (
        <Card title="Confirm destination outcome">
          <Form formKey={`confirm-${ui.saveCount}`} submit="Record receiver result" onSubmit={submitConfirm}>
            <Field label="Event">
              <SelectInput name="id" options={sent.map((event) => ({ value: event.id, label: `${event.id} · ${event.type}` }))} />
            </Field>
            <Field label="Receiver result">
              <SelectInput name="outcome" options={CONFIRM_OUTCOMES.map((outcome) => ({ value: outcome, label: outcome }))} />
            </Field>
            <Field label="Receipt ID or exception reason">
              <TextInput name="receipt" placeholder="RCP-17" maxLength={80} />
            </Field>
          </Form>
        </Card>
      )}
      {sent.length > 0 && !canConfirm && <Note>The receiving team confirms the destination outcome. A repeated receipt ID is refused.</Note>}
    </>
  )
}
