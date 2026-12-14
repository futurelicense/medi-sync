import { useState } from 'react'
import { Card, PageTitle, Table } from '../components/ui.tsx'
import { downloadJson } from '../download.ts'
import { when } from '../format.ts'
import { resetDemo, useUi, useWorkspace } from '../state/store.ts'

export function AuditView() {
  const workspace = useWorkspace()
  const ui = useUi()
  const [confirming, setConfirming] = useState(false)

  return (
    <>
      <PageTitle title="Audit trail" subtitle="Review the chain from the originating event to the receiver receipt and the task outcome." />
      <Card title="Recorded activity">
        <Table
          headers={['Recorded at', 'Role', 'Reference', 'Action', 'Reason / lineage']}
          empty="No activity recorded yet."
          rows={workspace.audit.map((record) => [when(record.at), record.role, record.id, record.action, record.reason || '—'])}
        />
      </Card>
      <div className="actions">
        <button className="btn alt" type="button" onClick={() => downloadJson('Afya-Sync_Synthetic_Audit.json', { synthetic: true, activity: workspace.audit })}>
          Export synthetic audit log
        </button>
        {ui.role === 'Demo operator' && !confirming && (
          <button className="btn alt" type="button" onClick={() => setConfirming(true)}>
            Reset demo
          </button>
        )}
        {confirming && (
          <>
            <button
              className="btn danger"
              type="button"
              onClick={() => {
                setConfirming(false)
                resetDemo()
              }}
            >
              Reset synthetic workspace
            </button>
            <button className="btn alt" type="button" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </>
        )}
      </div>
    </>
  )
}
