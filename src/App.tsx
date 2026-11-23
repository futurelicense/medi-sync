import { useEffect, useState } from 'react'
import { Icon, Mark } from './components/Icon.tsx'
import { ModelChip } from './components/ModelChip.tsx'
import { ROLES, VIEWS, canView, type Role } from './domain/types.ts'
import { openView, setRole, useUi, useWorkspace } from './state/store.ts'
import { AuditView } from './views/Audit.tsx'
import { ContractView } from './views/Contract.tsx'
import { CoordinationView } from './views/Coordination.tsx'
import { DataApisView } from './views/DataApis.tsx'
import { GatewayView } from './views/Gateway.tsx'
import { IdentityView } from './views/Identity.tsx'
import { LabView } from './views/Lab.tsx'
import { OutcomesView } from './views/Outcomes.tsx'
import { OverviewView } from './views/Overview.tsx'
import { ReconciliationView } from './views/Reconciliation.tsx'
import { SyncView } from './views/Sync.tsx'

const PAGES = {
  Overview: OverviewView,
  'Exchange gateway': GatewayView,
  'Identity review': IdentityView,
  Reconciliation: ReconciliationView,
  Synchronization: SyncView,
  'Care coordination': CoordinationView,
  'Pilot outcomes': OutcomesView,
  'Integration contract': ContractView,
  'Audit trail': AuditView,
  'Prediction lab': LabView,
  'Data and APIs': DataApisView,
} as const

const ICONS = ['overview', 'gateway', 'identity', 'reconcile', 'sync', 'task', 'outcomes', 'contract', 'audit', 'lab', 'data']
const GROUPS: { name: string; views: (typeof VIEWS)[number][] }[] = [
  { name: 'Workspace', views: ['Overview', 'Exchange gateway'] },
  { name: 'Handoff', views: ['Identity review', 'Reconciliation', 'Synchronization', 'Care coordination'] },
  { name: 'Pilot', views: ['Pilot outcomes', 'Integration contract', 'Audit trail'] },
  { name: 'Reference', views: ['Prediction lab', 'Data and APIs'] },
]

export function App({ onExit }: { onExit: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const workspace = useWorkspace()
  const ui = useUi()
  const Page = PAGES[ui.page]
  const visible = VIEWS.filter((view) => canView(ui.role, view))
  const warn = /blocked|paused|cannot|required|conflict|unavailable|already|Unknown|Enter |Only the/i.test(ui.notice)

  useEffect(() => {
    document.title = `MEDI-SYNC · ${ui.page}`
  }, [ui.page])

  return (
    <div className="layout">
      <a className="skip" href="#workspace">
        Skip to workspace
      </a>
      <aside className={menuOpen ? 'sidebar is-open' : 'sidebar'}>
        <div className="brand">
          <Mark />
          <span>
            MEDI-SYNC
            <span className="brand-caption">Discharge handoff</span>
          </span>
        </div>
        <nav aria-label="Workspace">
          {GROUPS.map((group) => {
            const pages = group.views.filter((view) => visible.includes(view))
            if (!pages.length) return null
            return (
              <div className="nav-group" key={group.name}>
                <small>{group.name}</small>
                {pages.map((view) => (
                  <button
                    key={view}
                    type="button"
                    className={view === ui.page ? 'active' : undefined}
                    aria-current={view === ui.page ? 'page' : undefined}
                    onClick={() => {
                      openView(view)
                      setMenuOpen(false)
                    }}
                  >
                    <Icon name={ICONS[VIEWS.indexOf(view)] ?? 'overview'} />
                    <span>{view}</span>
                  </button>
                ))}
              </div>
            )
          })}
        </nav>
        <div className="sidebar-bottom">
          <p>
            Human review at every write.
            <small>Synthetic fixtures stay in this browser.</small>
          </p>
        </div>
      </aside>
      {menuOpen && <button className="sidebar-overlay" type="button" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <div className="workspace">
        <header className="topbar">
          <div className="row">
            <button className="icon-button mobile-menu" type="button" aria-label="Open navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
              <Icon name="menu" />
            </button>
            <span className="breadcrumb">
              Handoff <span>/</span> <strong>{ui.page}</strong>
            </span>
          </div>
          <div className="topbar-tools">
            <span className="badge">Synthetic demo</span>
            <button className="btn alt" type="button" onClick={onExit}>Exit demo</button>
            {workspace.paused && <span className="badge warn">Interface paused</span>}
          </div>
        </header>
        <div className="contextbar">
          <span>
            Demo General Hospital <span className="context-divider">/</span> Authorized demo practice <span className="context-divider">/</span> Mapping v1
          </span>
          <label className="role-field" htmlFor="role">
            Viewing as
            <select
              id="role"
              value={ui.role}
              onChange={(event) => setRole(event.target.value as Role)}
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </label>
        </div>
        <main id="workspace">
          <div id="notice" className={warn ? 'notice warn' : 'notice'} role="status">
            {ui.notice && <p>{ui.notice}</p>}
          </div>
          <Page />
          <footer className="workspace-footer">
            <span>Synthetic fixtures only. This workspace does not write to a chart.</span>
            <ModelChip />
          </footer>
        </main>
      </div>
    </div>
  )
}
