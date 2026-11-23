import { Badge, Card, Note, PageTitle, Table } from '../components/ui.tsx'
import { PROFILE_ROWS, VALIDATION_STAGES } from '../domain/catalog.ts'
import { canAct } from '../domain/types.ts'
import { togglePause, useUi, useWorkspace } from '../state/store.ts'

export function ContractView() {
  const workspace = useWorkspace()
  const ui = useUi()
  const acting = canAct(ui.role, 'Integration lead')

  return (
    <>
      <PageTitle title="Integration contract" subtitle="Inspect the exchange profile and the controls required before a participating-site pilot." />
      <Card title="Synthetic interface profile">
        <Table headers={['Purpose', 'FHIR resource', 'Demo handling']} rows={PROFILE_ROWS.map((row) => [...row])} />
        <p className="muted">FHIR R4 · simulated profile v1 · mapping set v1. The demo has two synthetic endpoints. Production profiles, code systems, permissions, and version preconditions need an agreement and endpoint testing.</p>
      </Card>
      <Card title="Interface status">
        <p>
          <Badge tone={workspace.paused ? 'warn' : 'good'}>{workspace.paused ? 'Paused' : 'Enabled'}</Badge>
        </p>
        {acting ? (
          <button className="btn alt" type="button" onClick={togglePause}>
            {workspace.paused ? 'Resume interface' : 'Pause interface'}
          </button>
        ) : (
          <Note>An integration lead pauses or resumes the simulated route.</Note>
        )}
      </Card>
      <Card title="Validation stages">
        <ol className="steps">
          {VALIDATION_STAGES.map((stage) => (
            <li key={stage}>{stage}</li>
          ))}
        </ol>
      </Card>
    </>
  )
}
