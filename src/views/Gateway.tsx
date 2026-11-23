import { AltButton, Badge, Card, Form, Note, PageTitle, SelectInput, Table } from '../components/ui.tsx'
import { DESTINATIONS, FIXTURES, fixturePreview } from '../domain/fixtures.ts'
import { canAct } from '../domain/types.ts'
import { loadHandoff, submitReceive, useUi, useWorkspace } from '../state/store.ts'
import { statusTone, when } from '../format.ts'

export function GatewayView() {
  const workspace = useWorkspace()
  const ui = useUi()
  const acting = canAct(ui.role, 'Integration lead')

  return (
    <>
      <PageTitle title="Exchange gateway" subtitle="Receive synthetic FHIR-style fixtures, validate the route, and retain the payload reference." />
      {acting ? (
        <Card title="Receive events">
          <div className="actions">
            <AltButton onClick={loadHandoff}>Load worked handoff</AltButton>
          </div>
          <Form formKey={`receive-${ui.saveCount}`} submit="Receive fixture or replay" onSubmit={submitReceive}>
            <div className="form-grid">
              <label>
                Fixture
                <SelectInput name="id" options={FIXTURES.map((fixture) => ({ value: fixture.id, label: `${fixture.id} · ${fixture.type}` }))} />
              </label>
              <label>
                Receiving route
                <SelectInput name="route" options={DESTINATIONS.map((route) => ({ value: route, label: route }))} />
              </label>
            </div>
          </Form>
        </Card>
      ) : (
        <Note>An integration lead receives fixtures and replays them.</Note>
      )}
      <Card title="Fixture catalog">
        <Table
          headers={['Event', 'What it exercises', 'Register']}
          rows={FIXTURES.map((fixture) => [
            <span key={fixture.id}>
              <strong>{fixture.id}</strong>
              <br />
              {fixture.type}
              <br />
              <span className="fine muted">{fixture.code}</span>
            </span>,
            fixture.summary,
            workspace.events.some((event) => event.id === fixture.id) ? <Badge tone="good">Loaded</Badge> : <Badge tone="neutral">Not received</Badge>,
          ])}
        />
        <details className="fold">
          <summary>Synthetic payload references</summary>
          {FIXTURES.map((fixture) => (
            <div key={fixture.id}>
              <h3>{fixture.id}</h3>
              <pre>{JSON.stringify(fixturePreview(fixture), null, 2)}</pre>
            </div>
          ))}
        </details>
      </Card>
      <Card title="Event register">
        <Table
          headers={['Event / resource', 'Effective and received', 'Source reference', 'State']}
          empty="No events received yet."
          rows={workspace.events.map((event) => [
            <span key={event.id}>
              <strong>{event.id}</strong>
              <br />
              {event.type} · {event.version}
            </span>,
            <span key={`${event.id}-time`}>
              {when(event.effective)}
              <br />
              <span className="fine muted">{when(event.received)}</span>
            </span>,
            <span className="mono" key={`${event.id}-ref`}>{event.ref}</span>,
            <Badge tone={statusTone(event.status)}>{event.status}</Badge>,
          ])}
        />
      </Card>
    </>
  )
}
