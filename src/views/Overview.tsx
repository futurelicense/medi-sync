import { AltButton, Badge, Grid, Hero, Metric, Note } from '../components/ui.tsx'
import { VIEWS, canView } from '../domain/types.ts'
import { openEvents } from '../domain/workflow.ts'
import { openView, useUi, useWorkspace } from '../state/store.ts'

const PIPELINE = ['Identity review', 'Reconciliation review', 'Ready', 'Awaiting receiver', 'Confirmed']

export function OverviewView() {
  const workspace = useWorkspace()
  const ui = useUi()
  const open = openEvents(workspace)
  const confirmed = workspace.events.filter((event) => event.status === 'Confirmed').length
  const shortcuts = VIEWS.slice(1, 7).filter((view) => canView(ui.role, view)).slice(0, 3)
  const oversight = ui.role === 'Oversight reviewer'

  return (
    <>
      <Hero kicker="Discharge to primary care" title="Care transition workspace">
        <p>Follow an authorized hospital discharge through patient verification, reconciliation, receiver confirmation, and follow-up.</p>
        <div className="actions">
          {shortcuts.map((view) => (
            <AltButton key={view} onClick={() => openView(view)}>
              {view}
            </AltButton>
          ))}
        </div>
      </Hero>
      <Grid>
        <Metric label="Gateway events" value={workspace.events.length} detail="Distinct synthetic source events" />
        <Metric label="Open events" value={open.length} detail="Excludes confirmed receipts and rejected links" />
        <Metric label="Receiver confirmed" value={confirmed} detail="Confirmed demo destination receipts" />
        <Metric label="Duplicate deliveries" value={workspace.duplicates} detail="Suppressed before a second item" />
      </Grid>
      <ol className="pipeline">
        {PIPELINE.map((label) => (
          <li key={label}>
            <b>{workspace.events.filter((event) => event.status === label).length}</b>
            <span className="muted">{label}</span>
          </li>
        ))}
      </ol>
      {oversight ? (
        <Note>Oversight sees pilot outcomes, the integration contract, and the audit trail. Event detail stays with the operating roles.</Note>
      ) : (
        <section className="card">
          <h2>Walk through the handoff</h2>
          <ol className="steps">
            <li>Load the example handoff in Exchange gateway.</li>
            <li>Send DIS-017 to the receiving inbox and confirm the receipt.</li>
            <li>Review MED-017 in Reconciliation, then send the approved update.</li>
            <li>Create a follow-up task after the confirmed discharge receipt.</li>
            <li>Replay the same source event and compare the audit records.</li>
          </ol>
          <p className="muted">Scores and model text do not verify a person or change a medication. A named role records each decision.</p>
        </section>
      )}
      {workspace.paused && <Badge tone="warn">Interface paused</Badge>}
    </>
  )
}
