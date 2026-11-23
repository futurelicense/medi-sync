export const ROLES = [
  'Demo operator',
  'Integration lead',
  'Data steward',
  'Clinical reviewer',
  'Receiving team',
  'Oversight reviewer',
] as const

export type Role = (typeof ROLES)[number]

export const VIEWS = [
  'Overview',
  'Exchange gateway',
  'Identity review',
  'Reconciliation',
  'Synchronization',
  'Care coordination',
  'Pilot outcomes',
  'Integration contract',
  'Audit trail',
  'Prediction lab',
  'Data and APIs',
] as const

export type ViewName = (typeof VIEWS)[number]

const ROLE_VIEWS: Record<Exclude<Role, 'Demo operator'>, readonly ViewName[]> = {
  'Integration lead': ['Exchange gateway', 'Integration contract', 'Synchronization', 'Data and APIs'],
  'Data steward': ['Identity review', 'Integration contract', 'Prediction lab', 'Data and APIs'],
  'Clinical reviewer': ['Reconciliation'],
  'Receiving team': ['Synchronization', 'Care coordination'],
  'Oversight reviewer': ['Pilot outcomes', 'Integration contract', 'Audit trail'],
}

export function canView(role: Role, view: ViewName): boolean {
  if (view === 'Overview' || role === 'Demo operator') return true
  return ROLE_VIEWS[role].includes(view)
}

export function canAct(role: Role, ...allowed: readonly Role[]): boolean {
  return role === 'Demo operator' || allowed.includes(role)
}

export const IDENTITY_DECISIONS = ['Verify link', 'Reject link'] as const
export const RECONCILE_DECISIONS = ['Approve proposed update', 'Keep receiving value', 'Request more information'] as const
export const SEND_OUTCOMES = ['Delivered for receiver review', 'Timeout', 'Concurrent destination update'] as const
export const CONFIRM_OUTCOMES = ['Accepted and usable', 'Rejected', 'Unknown'] as const
export const TASK_OUTCOMES = ['Completed', 'Outcome unknown'] as const

export type Fields = Record<string, string>

export type Candidate = {
  link: string
  score: number
}

export type HandoffEvent = {
  id: string
  resource: string
  type: 'Discharge summary' | 'Medication change'
  effective: string
  link: string
  classification: string
  original: string
  normalized: string
  candidate: Candidate[]
  note: string
  source: string
  destination: string
  version: string
  received: string
  ref: string
  due: string
  attempts: number
  receipt: string
  failure: string
  status: string
  disposition: string
  confirmedAt: string
}

export type FollowUpTask = {
  id: string
  event: string
  owner: string
  due: string
  status: 'Assigned' | 'Completed' | 'Outcome unknown'
  reason: string
}

export type AuditRecord = {
  at: string
  role: string
  id: string
  action: string
  reason: string
}

export type Workspace = {
  events: HandoffEvent[]
  tasks: FollowUpTask[]
  audit: AuditRecord[]
  paused: boolean
  duplicates: number
}

export type Outcome = {
  workspace: Workspace
  message: string
  saved: boolean
}

export type Clock = () => string
