import { Card, Field, Form, Note, PageTitle, SelectInput, Table, TextArea, TextInput } from '../components/ui.tsx'
import { IDENTITY_DECISIONS, canAct } from '../domain/types.ts'
import { eventsWithStatus } from '../domain/workflow.ts'
import { submitIdentity, useUi, useWorkspace } from '../state/store.ts'

export function IdentityView() {
  const workspace = useWorkspace()
  const ui = useUi()
  const queue = eventsWithStatus(workspace, 'Identity review')
  const acting = canAct(ui.role, 'Data steward')

  return (
    <>
      <PageTitle title="Identity review" subtitle="Verify a patient link from authoritative evidence and record the reason. Candidate scores do not confirm a person." />
      <Card title="Identity queue">
        <Table
          headers={['Event', 'Candidates', 'Score margin', 'Review reason', 'Owner / due']}
          rows={queue.map((event) => {
            const margin = event.candidate.length > 1 ? (event.candidate[0].score - event.candidate[1].score).toFixed(2) : 'Single candidate'
            return [
              event.id,
              event.candidate.map((candidate) => `${candidate.link} · ${candidate.score.toFixed(2)}`).join(', '),
              margin,
              event.note,
              `Data steward · ${event.due}`,
            ]
          })}
        />
      </Card>
      {queue.length > 0 && acting && (
        <Card title="Record link decision">
          <Form formKey={`identity-${ui.saveCount}`} submit="Record decision" onSubmit={submitIdentity}>
            <Field label="Event">
              <SelectInput name="id" options={queue.map((event) => ({ value: event.id, label: `${event.id} · ${event.type}` }))} />
            </Field>
            <Field label="Disposition">
              <SelectInput name="decision" options={IDENTITY_DECISIONS.map((decision) => ({ value: decision, label: decision }))} />
            </Field>
            <Field label="Candidate link for verification">
              <TextInput name="link" placeholder="LINK-11" required={false} maxLength={40} />
            </Field>
            <Field label="Authoritative evidence reference or rejection reason">
              <TextArea name="reason" />
            </Field>
          </Form>
        </Card>
      )}
      {queue.length > 0 && !acting && <Note>A data steward records the link decision.</Note>}
      <p className="callout">DIS-019 stays in review or can be rejected. A trusted identifier conflict is not cleared by a high score. Demographics are not sent to an external service from this screen.</p>
    </>
  )
}
