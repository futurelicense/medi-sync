import { AS_OF, AUTHORIZED_ROUTE, fixtureById, MAPPING_VERSION, REVIEW_DUE, SOURCE_ORG } from './fixtures.ts'
import {
  canAct,
  CONFIRM_OUTCOMES,
  IDENTITY_DECISIONS,
  RECONCILE_DECISIONS,
  SEND_OUTCOMES,
  TASK_OUTCOMES,
  type Clock,
  type Fields,
  type FollowUpTask,
  type HandoffEvent,
  type Outcome,
  type Role,
  type Workspace,
} from './types.ts'

export function seed(): Workspace {
  return { events: [], tasks: [], audit: [], paused: false, duplicates: 0 }
}

function refuse(workspace: Workspace, message: string): Outcome {
  return { workspace, message, saved: false }
}

function commit(workspace: Workspace, role: Role, id: string, action: string, reason: string, now: Clock): Outcome {
  return {
    workspace: {
      ...workspace,
      audit: [{ at: now(), role, id, action, reason }, ...workspace.audit],
    },
    message: action,
    saved: true,
  }
}

function clip(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max)
}

function replaceEvent(workspace: Workspace, event: HandoffEvent): Workspace {
  return { ...workspace, events: workspace.events.map((item) => (item.id === event.id ? event : item)) }
}

export function stage(event: { link: string; classification: string }): string {
  if (!event.link) return 'Identity review'
  return event.classification === 'New information' ? 'Ready' : 'Reconciliation review'
}

export function deliveryRoute(event: HandoffEvent): string {
  return [event.link, event.source, event.resource, event.version, event.destination, 'upsert'].join('|')
}

export function receive(workspace: Workspace, role: Role, fixtureId: string, destination: string, now: Clock): Outcome {
  if (!canAct(role, 'Integration lead')) return refuse(workspace, 'This role cannot receive exchange events.')
  const fixture = fixtureById(fixtureId)
  if (!fixture) return refuse(workspace, 'Unknown fixture.')
  if (destination !== AUTHORIZED_ROUTE) {
    return commit(workspace, role, fixture.id, 'Delivery blocked: unauthorized route', destination, now)
  }
  const existing = workspace.events.find((event) => event.id === fixture.id)
  if (existing) {
    return commit(
      { ...workspace, duplicates: workspace.duplicates + 1 },
      role,
      fixture.id,
      'Duplicate delivery suppressed',
      existing.ref,
      now,
    )
  }
  const draft: HandoffEvent = {
    id: fixture.id,
    resource: fixture.resource,
    type: fixture.type,
    effective: fixture.effective,
    link: fixture.link,
    classification: fixture.classification,
    original: fixture.original,
    normalized: fixture.normalized,
    candidate: fixture.candidate.map((candidate) => ({ ...candidate })),
    note: fixture.note,
    source: SOURCE_ORG,
    destination,
    version: MAPPING_VERSION,
    received: now(),
    ref: `synthetic/${fixture.resource}/${MAPPING_VERSION}`,
    due: REVIEW_DUE,
    attempts: 0,
    receipt: '',
    failure: '',
    status: '',
    disposition: '',
    confirmedAt: '',
  }
  draft.status = stage(draft)
  return commit(
    { ...workspace, events: [...workspace.events, draft] },
    role,
    draft.id,
    'Source event accepted',
    `${draft.ref} · mapping ${MAPPING_VERSION} · ${draft.status}`,
    now,
  )
}

export function decideIdentity(workspace: Workspace, role: Role, fields: Fields, now: Clock): Outcome {
  if (!canAct(role, 'Data steward')) return refuse(workspace, 'This role cannot record an identity decision.')
  const event = workspace.events.find((item) => item.id === fields.id)
  if (!event || event.status !== 'Identity review') return refuse(workspace, 'That event is not in identity review.')
  const reason = clip(fields.reason, 220)
  if (!reason) return refuse(workspace, 'A reason is required.')
  if (!IDENTITY_DECISIONS.includes(fields.decision as (typeof IDENTITY_DECISIONS)[number])) {
    return refuse(workspace, 'Unknown identity disposition.')
  }
  if (fields.decision === 'Verify link') {
    const link = clip(fields.link, 40)
    if (!event.candidate.some((candidate) => candidate.link === link)) {
      return refuse(workspace, 'Enter a listed candidate link and cite authoritative evidence.')
    }
    if (fixtureById(event.id)?.blockedVerification) {
      return refuse(
        workspace,
        'Trusted identifier conflict remains unresolved. This fixture must stay in review or be rejected.',
      )
    }
    const verified: HandoffEvent = { ...event, link }
    verified.status = stage(verified)
    return commit(replaceEvent(workspace, verified), role, event.id, 'Verify link recorded', reason, now)
  }
  const rejected: HandoffEvent = { ...event, status: 'Link rejected', disposition: fields.decision }
  return commit(replaceEvent(workspace, rejected), role, event.id, 'Reject link recorded', reason, now)
}

export function decideReconciliation(workspace: Workspace, role: Role, fields: Fields, now: Clock): Outcome {
  if (!canAct(role, 'Clinical reviewer')) return refuse(workspace, 'This role cannot record a clinical disposition.')
  const event = workspace.events.find((item) => item.id === fields.id)
  if (!event || event.status !== 'Reconciliation review') return refuse(workspace, 'That event is not in reconciliation review.')
  const reason = clip(fields.reason, 220)
  if (!reason) return refuse(workspace, 'A reason is required.')
  if (!RECONCILE_DECISIONS.includes(fields.decision as (typeof RECONCILE_DECISIONS)[number])) {
    return refuse(workspace, 'Unknown clinical disposition.')
  }
  let status = event.status
  if (fields.decision === 'Approve proposed update') status = 'Ready'
  if (fields.decision === 'Keep receiving value') status = 'Closed without write'
  const updated: HandoffEvent = { ...event, status, disposition: fields.decision }
  return commit(replaceEvent(workspace, updated), role, event.id, `Clinical disposition: ${fields.decision}`, reason, now)
}

export function sendDelivery(workspace: Workspace, role: Role, fields: Fields, now: Clock): Outcome {
  if (!canAct(role, 'Integration lead', 'Receiving team')) return refuse(workspace, 'This role cannot send a delivery.')
  const event = workspace.events.find((item) => item.id === fields.id)
  if (!event?.link || (event.status !== 'Ready' && event.status !== 'Retry required')) {
    return refuse(workspace, 'That event is not ready to send.')
  }
  if (workspace.paused) {
    return refuse(workspace, 'The interface is paused. Record a manual handoff outside this simulated route.')
  }
  if (!SEND_OUTCOMES.includes(fields.outcome as (typeof SEND_OUTCOMES)[number])) {
    return refuse(workspace, 'Unknown transport outcome.')
  }
  let updated: HandoffEvent = { ...event, attempts: event.attempts + 1 }
  if (fields.outcome === 'Concurrent destination update') {
    updated = {
      ...updated,
      status: 'Reconciliation review',
      classification: 'Destination version conflict',
      normalized: 'Receiving record changed since the last review',
      failure: fields.outcome,
    }
  } else if (fields.outcome === 'Timeout') {
    updated = { ...updated, status: 'Retry required', failure: 'Transport timeout' }
  } else {
    updated = { ...updated, status: 'Awaiting receiver', failure: '' }
  }
  return commit(replaceEvent(workspace, updated), role, event.id, `Delivery attempt: ${fields.outcome}`, deliveryRoute(updated), now)
}

export function confirmDelivery(workspace: Workspace, role: Role, fields: Fields, now: Clock): Outcome {
  if (!canAct(role, 'Receiving team')) return refuse(workspace, 'This role cannot record a receiver result.')
  const event = workspace.events.find((item) => item.id === fields.id)
  if (!event || event.status !== 'Awaiting receiver') return refuse(workspace, 'That event is not awaiting a receiver result.')
  const receipt = clip(fields.receipt, 80)
  if (!receipt) return refuse(workspace, 'A receipt ID or exception reason is required.')
  if (!CONFIRM_OUTCOMES.includes(fields.outcome as (typeof CONFIRM_OUTCOMES)[number])) {
    return refuse(workspace, 'Unknown receiver result.')
  }
  if (fields.outcome === 'Accepted and usable') {
    if (workspace.events.some((item) => item.id !== event.id && item.receipt === receipt)) {
      return refuse(workspace, 'Receipt ID is already registered.')
    }
    const confirmed: HandoffEvent = { ...event, status: 'Confirmed', receipt, failure: '', confirmedAt: now() }
    return commit(replaceEvent(workspace, confirmed), role, event.id, `Receiver outcome: ${fields.outcome}`, receipt, now)
  }
  const retry: HandoffEvent = { ...event, status: 'Retry required', failure: `${fields.outcome}: ${receipt}` }
  return commit(replaceEvent(workspace, retry), role, event.id, `Receiver outcome: ${fields.outcome}`, receipt, now)
}

export function assignTask(workspace: Workspace, role: Role, fields: Fields, now: Clock): Outcome {
  if (!canAct(role, 'Receiving team')) return refuse(workspace, 'This role cannot assign follow-up.')
  const event = workspace.events.find((item) => item.id === fields.id)
  if (!event || event.status !== 'Confirmed' || event.type !== 'Discharge summary') {
    return refuse(workspace, 'Follow-up starts from a confirmed discharge summary.')
  }
  if (workspace.tasks.some((task) => task.event === event.id)) return refuse(workspace, 'This discharge already has a follow-up task.')
  const owner = clip(fields.owner, 80)
  if (!owner) return refuse(workspace, 'A receiving owner is required.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.due ?? '') || fields.due < AS_OF) {
    return refuse(workspace, 'Follow-up due date must be on or after 2026-11-21.')
  }
  const task: FollowUpTask = {
    id: `TASK-${workspace.tasks.length + 1}`,
    event: event.id,
    owner,
    due: fields.due,
    status: 'Assigned',
    reason: '',
  }
  return commit(
    { ...workspace, tasks: [...workspace.tasks, task] },
    role,
    task.id,
    'Follow-up task assigned',
    `${event.id} · ${owner}`,
    now,
  )
}

export function completeTask(workspace: Workspace, role: Role, fields: Fields, now: Clock): Outcome {
  if (!canAct(role, 'Receiving team')) return refuse(workspace, 'This role cannot record a follow-up outcome.')
  const task = workspace.tasks.find((item) => item.id === fields.id)
  if (!task || task.status !== 'Assigned') return refuse(workspace, 'That task is not open.')
  const reason = clip(fields.reason, 220)
  if (!reason) return refuse(workspace, 'A reason is required.')
  if (!TASK_OUTCOMES.includes(fields.status as (typeof TASK_OUTCOMES)[number])) {
    return refuse(workspace, 'Unknown follow-up outcome.')
  }
  const status = fields.status as FollowUpTask['status']
  const tasks = workspace.tasks.map((item) => (item.id === task.id ? { ...item, status, reason } : item))
  return commit({ ...workspace, tasks }, role, task.id, `Follow-up outcome: ${status}`, reason, now)
}

export function pauseInterface(workspace: Workspace, role: Role, now: Clock): Outcome {
  if (!canAct(role, 'Integration lead')) return refuse(workspace, 'This role cannot pause the interface.')
  const paused = !workspace.paused
  return commit({ ...workspace, paused }, role, 'Workspace', paused ? 'Interface paused' : 'Interface resumed', '', now)
}

export function resetWorkspace(role: Role, now: Clock): Outcome {
  if (role !== 'Demo operator') return refuse(seed(), 'Only the demo operator can reset the workspace.')
  return commit(seed(), role, 'Workspace', 'Demo reset', '', now)
}

export function openEvents(workspace: Workspace): HandoffEvent[] {
  return workspace.events.filter((event) => event.status !== 'Confirmed' && event.status !== 'Link rejected')
}

export function eventsWithStatus(workspace: Workspace, ...statuses: string[]): HandoffEvent[] {
  return workspace.events.filter((event) => statuses.includes(event.status))
}

export function reconciliationQueue(workspace: Workspace): HandoffEvent[] {
  return eventsWithStatus(workspace, 'Reconciliation review').sort(
    (a, b) =>
      Number(b.classification === 'Clinically material discrepancy') - Number(a.classification === 'Clinically material discrepancy'),
  )
}

export function linkedEvents(workspace: Workspace): HandoffEvent[] {
  return workspace.events.filter((event) => event.link)
}

export function taskEligible(workspace: Workspace): HandoffEvent[] {
  return workspace.events.filter(
    (event) =>
      event.status === 'Confirmed' &&
      event.type === 'Discharge summary' &&
      !workspace.tasks.some((task) => task.event === event.id),
  )
}

export function isWorkspace(value: unknown): value is Workspace {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<Workspace>
  if (!Array.isArray(record.events) || !Array.isArray(record.tasks) || !Array.isArray(record.audit)) return false
  if (typeof record.paused !== 'boolean' || typeof record.duplicates !== 'number') return false
  return (
    record.events.every(isEvent) &&
    record.tasks.every(isTask) &&
    record.audit.every(isAudit)
  )
}

function isEvent(value: unknown): value is HandoffEvent {
  if (!value || typeof value !== 'object') return false
  const event = value as Partial<HandoffEvent>
  return (
    typeof event.id === 'string' &&
    typeof event.status === 'string' &&
    typeof event.type === 'string' &&
    typeof event.link === 'string' &&
    typeof event.attempts === 'number' &&
    Array.isArray(event.candidate) &&
    event.candidate.every((candidate) => {
      if (!candidate || typeof candidate !== 'object') return false
      const item = candidate as { link?: unknown; score?: unknown }
      return typeof item.link === 'string' && typeof item.score === 'number'
    })
  )
}

function isTask(value: unknown): value is FollowUpTask {
  if (!value || typeof value !== 'object') return false
  const task = value as Partial<FollowUpTask>
  return typeof task.id === 'string' && typeof task.event === 'string' && typeof task.status === 'string'
}

function isAudit(value: unknown): value is Workspace['audit'][number] {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<Workspace['audit'][number]>
  return typeof record.at === 'string' && typeof record.action === 'string' && typeof record.id === 'string'
}
