import { NETWORK, type CareData, type CareRole, type Concern } from './model.ts'

import { canAssignCare, canManageCare, canRecordCare, canReviewCare } from './permissions.ts'
export { canManageCare, canRecordCare, canReviewCare } from './permissions.ts'

export const CATEGORIES = ['Behavior and wellbeing', 'Meal and routine', 'Glucose reading', 'Medication support', 'Shift note'] as const
export const localDay = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

export function validDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
}
function text(value: string, max: number, label: string) {
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > max) throw new Error(`Enter ${label} (up to ${max} characters).`)
  return trimmed
}
function requireRole(allowed: boolean) {
  if (!allowed) throw new Error('This demo role cannot perform that action.')
}
export function recordObservation(data: CareData, role: CareRole, category: string, value: string, id: string, at: string): CareData {
  requireRole(canRecordCare(role))
  if (!(CATEGORIES as readonly string[]).includes(category)) throw new Error('Choose an observation category.')
  return { ...data, observations: [{ id, at, category, text: text(value, 3000, 'an observation'), author: role }, ...data.observations] }
}
export function assignConcern(data: CareData, role: CareRole, observation: string, owner: string, due: string, id: string, today = localDay()): CareData {
  requireRole(canAssignCare(role))
  if (!data.observations.some(o => o.id === observation)) throw new Error('Choose an existing source observation.')
  if (data.concerns.some(c => c.observation === observation && c.status !== 'Closed')) throw new Error('This observation already has an open concern. Continue its existing review.')
  if (!validDay(due) || due < today) throw new Error('Choose a follow-up date today or later.')
  const concern: Concern = { id, observation, owner: text(owner, 100, 'a responsible person or team'), due, status: 'Open', outcome: '', history: [] }
  return { ...data, concerns: [concern, ...data.concerns] }
}
export function progressConcern(data: CareData, role: CareRole, id: string, expected: Concern['status'], value: string, at: string): CareData {
  requireRole(canReviewCare(role))
  const current = data.concerns.find(c => c.id === id)
  if (!current || current.status !== expected || current.status === 'Closed') throw new Error('The concern has changed. Review its latest state before continuing.')
  const note = text(value, 2000, 'review notes')
  const status = current.status === 'Open' ? 'Acknowledged' : 'Closed'
  const history = current.history?.length ? current.history : current.outcome ? [{ at: '', role: 'Previous reviewer', status: current.status, text: current.outcome }] : []
  return { ...data, concerns: data.concerns.map(c => c.id === id ? { ...c, status, outcome: note, history: [...history, { at, role, status, text: note }] } : c) }
}
export function changePreferences(data: CareData, role: CareRole, value: string): CareData {
  requireRole(canManageCare(role))
  return { ...data, preferences: text(value, 3000, 'support preferences') }
}
export function toggleSharing(data: CareData, role: CareRole, organization: string): CareData {
  requireRole(canManageCare(role))
  if (!NETWORK.includes(organization)) throw new Error('Choose a care-network organization.')
  return { ...data, sharing: data.sharing.includes(organization) ? data.sharing.filter(s => s !== organization) : [...data.sharing, organization] }
}
