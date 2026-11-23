import { Badge, Card, Field, Form, Note, PageTitle, SelectInput, Table, TextArea, TextInput, DateInput } from '../components/ui.tsx'
import { AS_OF } from '../domain/fixtures.ts'
import { TASK_OUTCOMES, canAct } from '../domain/types.ts'
import { taskEligible } from '../domain/workflow.ts'
import { statusTone } from '../format.ts'
import { submitComplete, submitTask, useUi, useWorkspace } from '../state/store.ts'

export function CoordinationView() {
  const workspace = useWorkspace()
  const ui = useUi()
  const eligible = taskEligible(workspace)
  const open = workspace.tasks.filter((task) => task.status === 'Assigned')
  const acting = canAct(ui.role, 'Receiving team')

  return (
    <>
      <PageTitle title="Care coordination" subtitle="Assign responsibility after a verified discharge handoff and keep the evidence of completion." />
      <Card title="Follow-up tasks">
        <Table
          headers={['Task / event', 'Owner', 'Due', 'State', 'Outcome evidence']}
          empty="No follow-up tasks yet."
          rows={workspace.tasks.map((task) => [
            `${task.id} · ${task.event}`,
            task.owner,
            task.due,
            <Badge tone={statusTone(task.status)}>{task.status}</Badge>,
            task.reason || 'Awaiting follow-up',
          ])}
        />
      </Card>
      {eligible.length > 0 && acting && (
        <Card title="Assign follow-up">
          <Form formKey={`task-${ui.saveCount}`} submit="Assign task" onSubmit={submitTask}>
            <Field label="Event">
              <SelectInput name="id" options={eligible.map((event) => ({ value: event.id, label: `${event.id} · ${event.type}` }))} />
            </Field>
            <div className="form-grid">
              <Field label="Receiving owner">
                <TextInput name="owner" defaultValue="Primary care coordination team" maxLength={80} />
              </Field>
              <Field label="Follow-up due">
                <DateInput name="due" defaultValue="2026-11-28" min={AS_OF} />
              </Field>
            </div>
          </Form>
        </Card>
      )}
      {open.length > 0 && acting && (
        <Card title="Record follow-up outcome">
          <Form formKey={`complete-${ui.saveCount}`} submit="Record outcome" onSubmit={submitComplete}>
            <Field label="Task">
              <SelectInput name="id" options={open.map((task) => ({ value: task.id, label: `${task.id} · ${task.event}` }))} />
            </Field>
            <Field label="Outcome">
              <SelectInput name="status" options={TASK_OUTCOMES.map((status) => ({ value: status, label: status }))} />
            </Field>
            <Field label="Completion evidence or reason the outcome is unknown">
              <TextArea name="reason" />
            </Field>
          </Form>
        </Card>
      )}
      {!acting && <Note>The receiving team assigns follow-up after a confirmed discharge summary and records how it ended.</Note>}
    </>
  )
}
