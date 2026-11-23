import { describe, expect, it } from 'vitest'
import { DEFAULT_ECONOMICS, pilotValue } from './economics.ts'
import { AUTHORIZED_ROUTE } from './fixtures.ts'
import { canView } from './types.ts'
import {
  assignTask,
  completeTask,
  confirmDelivery,
  decideIdentity,
  decideReconciliation,
  pauseInterface,
  receive,
  reconciliationQueue,
  resetWorkspace,
  seed,
  sendDelivery,
  taskEligible,
} from './workflow.ts'
import type { Clock, Role, Workspace } from './types.ts'

const now: Clock = () => '2026-11-22T15:04:00.000Z'

function saved(outcome: { saved: boolean; workspace: Workspace; message: string }, role?: Role): Workspace {
  expect(outcome.saved, outcome.message).toBe(true)
  if (role) expect(outcome.workspace.audit[0]?.role).toBe(role)
  return outcome.workspace
}

function loadWorked(role: Role = 'Integration lead'): Workspace {
  return (['DIS-017', 'MED-017', 'DIS-018', 'DIS-019'] as const).reduce(
    (workspace, id) => saved(receive(workspace, role, id, AUTHORIZED_ROUTE, now)),
    seed(),
  )
}

describe('discharge handoff', () => {
  it('walks the worked handoff from receipt to follow-up', () => {
    let workspace = loadWorked()
    expect(workspace.events.map((event) => [event.id, event.status])).toEqual([
      ['DIS-017', 'Ready'],
      ['MED-017', 'Reconciliation review'],
      ['DIS-018', 'Identity review'],
      ['DIS-019', 'Identity review'],
    ])

    workspace = saved(
      decideIdentity(workspace, 'Data steward', { id: 'DIS-018', decision: 'Verify link', link: 'LINK-11', reason: 'Master person index agrees with LINK-11.' }, now),
    )
    expect(workspace.events.find((event) => event.id === 'DIS-018')?.status).toBe('Ready')

    workspace = saved(
      decideReconciliation(workspace, 'Clinical reviewer', { id: 'MED-017', decision: 'Approve proposed update', reason: 'Source discontinuation is the consequential change.' }, now),
    )
    expect(workspace.events.find((event) => event.id === 'MED-017')?.status).toBe('Ready')

    workspace = saved(sendDelivery(workspace, 'Integration lead', { id: 'DIS-017', outcome: 'Delivered for receiver review' }, now))
    workspace = saved(confirmDelivery(workspace, 'Receiving team', { id: 'DIS-017', outcome: 'Accepted and usable', receipt: 'RCP-17' }, now))
    workspace = saved(assignTask(workspace, 'Receiving team', { id: 'DIS-017', owner: 'Primary care coordination team', due: '2026-11-28' }, now))
    workspace = saved(completeTask(workspace, 'Receiving team', { id: 'TASK-1', status: 'Completed', reason: 'Outreach completed and documented.' }, now))

    expect(workspace.events.find((event) => event.id === 'DIS-019')?.status).toBe('Identity review')
    expect(workspace.tasks[0]).toMatchObject({ status: 'Completed', event: 'DIS-017' })
    expect(taskEligible(workspace).map((event) => event.id)).toEqual([])
    expect(workspace.audit.map((record) => record.action)).toContain('Follow-up outcome: Completed')
  })

  it('blocks an unregistered route and suppresses a duplicate', () => {
    const blocked = saved(receive(seed(), 'Demo operator', 'DIS-017', 'Unregistered destination', now))
    expect(blocked.events).toHaveLength(0)
    expect(blocked.audit[0]?.action).toBe('Delivery blocked: unauthorized route')

    const once = saved(receive(seed(), 'Integration lead', 'DIS-017', AUTHORIZED_ROUTE, now))
    const twice = saved(receive(once, 'Integration lead', 'DIS-017', AUTHORIZED_ROUTE, now))
    expect(twice.events).toHaveLength(1)
    expect(twice.duplicates).toBe(1)
    expect(twice.audit[0]?.action).toBe('Duplicate delivery suppressed')
  })

  it('keeps a trusted identifier conflict in review', () => {
    const workspace = loadWorked('Demo operator')
    const refused = decideIdentity(workspace, 'Data steward', {
      id: 'DIS-019',
      decision: 'Verify link',
      link: 'LINK-20',
      reason: 'Score is high.',
    }, now)
    expect(refused.saved).toBe(false)
    expect(refused.message).toMatch(/Trusted identifier conflict/)
    expect(refused.workspace.events.find((event) => event.id === 'DIS-019')?.status).toBe('Identity review')

    const rejected = saved(decideIdentity(workspace, 'Data steward', { id: 'DIS-019', decision: 'Reject link', link: '', reason: 'Conflict stands.' }, now))
    expect(rejected.events.find((event) => event.id === 'DIS-019')?.status).toBe('Link rejected')
  })

  it('refuses a candidate that is not on the event', () => {
    const workspace = loadWorked()
    const refused = decideIdentity(workspace, 'Data steward', { id: 'DIS-018', decision: 'Verify link', link: 'LINK-99', reason: 'Guess.' }, now)
    expect(refused.saved).toBe(false)
    expect(workspace.events.find((event) => event.id === 'DIS-018')?.link).toBe('')
  })

  it('preserves both medication values until a reviewer decides', () => {
    const workspace = loadWorked()
    const held = saved(decideReconciliation(workspace, 'Clinical reviewer', { id: 'MED-017', decision: 'Keep receiving value', reason: 'Receiving chart is current.' }, now))
    expect(held.events.find((event) => event.id === 'MED-017')).toMatchObject({
      status: 'Closed without write',
      original: 'Hospital source indicates discontinued',
      normalized: 'Receiver snapshot indicates active',
    })

    const asking = saved(decideReconciliation(workspace, 'Clinical reviewer', { id: 'MED-017', decision: 'Request more information', reason: 'Need the stop date.' }, now))
    expect(asking.events.find((event) => event.id === 'MED-017')?.status).toBe('Reconciliation review')
    expect(reconciliationQueue(asking)[0]?.id).toBe('MED-017')
  })

  it('pauses writes, retries a timeout, and returns a version conflict to review', () => {
    let workspace = loadWorked()
    const paused = saved(pauseInterface(workspace, 'Integration lead', now))
    const blocked = sendDelivery(paused, 'Receiving team', { id: 'DIS-017', outcome: 'Delivered for receiver review' }, now)
    expect(blocked.saved).toBe(false)
    expect(blocked.workspace.events.find((event) => event.id === 'DIS-017')?.attempts).toBe(0)

    workspace = saved(sendDelivery(workspace, 'Integration lead', { id: 'DIS-017', outcome: 'Timeout' }, now))
    expect(workspace.events.find((event) => event.id === 'DIS-017')?.status).toBe('Retry required')

    workspace = saved(sendDelivery(workspace, 'Receiving team', { id: 'DIS-017', outcome: 'Concurrent destination update' }, now))
    expect(workspace.events.find((event) => event.id === 'DIS-017')).toMatchObject({
      status: 'Reconciliation review',
      classification: 'Destination version conflict',
      attempts: 2,
    })
  })

  it('rejects a repeated receipt and a follow-up dated before the cutoff', () => {
    let workspace = loadWorked('Demo operator')
    workspace = saved(sendDelivery(workspace, 'Integration lead', { id: 'DIS-017', outcome: 'Delivered for receiver review' }, now))
    workspace = saved(decideIdentity(workspace, 'Data steward', { id: 'DIS-018', decision: 'Verify link', link: 'LINK-11', reason: 'Index agrees.' }, now))
    workspace = saved(sendDelivery(workspace, 'Receiving team', { id: 'DIS-018', outcome: 'Delivered for receiver review' }, now))
    workspace = saved(confirmDelivery(workspace, 'Receiving team', { id: 'DIS-017', outcome: 'Accepted and usable', receipt: 'RCP-17' }, now))
    const duplicate = confirmDelivery(workspace, 'Receiving team', { id: 'DIS-018', outcome: 'Accepted and usable', receipt: 'RCP-17' }, now)
    expect(duplicate.saved).toBe(false)
    expect(duplicate.message).toMatch(/already registered/)

    const early = assignTask(workspace, 'Receiving team', { id: 'DIS-017', owner: 'Desk', due: '2026-11-20' }, now)
    expect(early.saved).toBe(false)
    expect(workspace.tasks).toHaveLength(0)
  })

  it('denies actions outside the role and lets only the demo operator reset', () => {
    const workspace = loadWorked()
    expect(receive(workspace, 'Clinical reviewer', 'DIS-017', AUTHORIZED_ROUTE, now).saved).toBe(false)
    expect(decideIdentity(workspace, 'Receiving team', { id: 'DIS-018', decision: 'Reject link', reason: 'No.' }, now).saved).toBe(false)
    expect(resetWorkspace('Oversight reviewer', now).saved).toBe(false)
    const reset = saved(resetWorkspace('Demo operator', now))
    expect(reset.events).toHaveLength(0)
    expect(reset.audit.map((record) => record.action)).toEqual(['Demo reset'])
  })

  it('limits each role to its pages and prices the default pilot assumptions at $1,000', () => {
    expect(canView('Clinical reviewer', 'Reconciliation')).toBe(true)
    expect(canView('Clinical reviewer', 'Audit trail')).toBe(false)
    expect(canView('Oversight reviewer', 'Overview')).toBe(true)
    expect(canView('Data steward', 'Prediction lab')).toBe(true)
    expect(pilotValue(DEFAULT_ECONOMICS)).toBe(1000)
  })
})
