export const CARE_ROLES = ['Demo operator', 'Direct support professional', 'Residential manager', 'Care coordinator', 'Clinical reviewer', 'Family representative'] as const
export type CareRole = typeof CARE_ROLES[number]
export const NETWORK = ['Group home', 'Primary care', 'Endocrinology', 'Pharmacy', 'Behavioral health', 'Medicaid', 'Family or guardian', 'Emergency department']
export type Observation = { id: string; at: string; category: string; text: string; author: string }
export type Concern = { id: string; observation: string; owner: string; due: string; status: 'Open' | 'Acknowledged' | 'Closed'; outcome: string; history?: { at: string; role: string; status: Concern['status']; text: string }[] }
export type CareData = { version: 1; preferences: string; observations: Observation[]; concerns: Concern[]; sharing: string[]; audit: { at: string; action: string; role: string; kind?: string; ref?: string }[] }
export const CARE_KEY = 'medi-sync-residential-v1'
export function seedCare(): CareData {
  return { version: 1, preferences: 'Predictable routines, visual schedules, and structured support. Communicates verbally; may have difficulty expressing discomfort. Ask about preferences and allow time to respond.', observations: [{ id: 'OBS-DEMO', at: '2026-11-20T12:15:00.000Z', category: 'Behavior and wellbeing', text: 'Alex appeared unusually agitated, declined lunch, and paced around the home. This is a synthetic scenario for review, not a diagnosis.', author: 'Direct support professional' }], concerns: [], sharing: ['Group home', 'Primary care', 'Endocrinology'], audit: [] }
}
export function isCareData(value: unknown): value is CareData {
  if (!value || typeof value !== 'object') return false
  const v = value as CareData
  const timestamp = (at: string) => !Number.isNaN(Date.parse(at))
  const unique = (ids: string[]) => new Set(ids).size === ids.length
  return v.version === 1 && typeof v.preferences === 'string'
    && Array.isArray(v.observations) && v.observations.every(o => o && ['id','at','category','text','author'].every(k => typeof o[k as keyof Observation] === 'string') && o.id && timestamp(o.at))
    && unique(v.observations.map(o => o.id))
    && Array.isArray(v.concerns) && v.concerns.every(c => c && ['id','observation','owner','due','status','outcome'].every(k => typeof c[k as keyof Concern] === 'string') && c.id && ['Open','Acknowledged','Closed'].includes(c.status)
      && /^\d{4}-\d{2}-\d{2}$/.test(c.due) && !Number.isNaN(Date.parse(c.due)) && new Date(c.due).toISOString().slice(0,10) === c.due
      && v.observations.some(o => o.id === c.observation)
      && (c.history === undefined || Array.isArray(c.history) && c.history.every(n => n && typeof n.at === 'string' && (n.at === '' || timestamp(n.at)) && typeof n.role === 'string' && typeof n.text === 'string' && ['Open','Acknowledged','Closed'].includes(n.status))))
    && unique(v.concerns.map(c => c.id))
    && Array.isArray(v.sharing) && v.sharing.every(s => NETWORK.includes(s))
    && Array.isArray(v.audit) && v.audit.every(a => a && typeof a.at === 'string' && timestamp(a.at) && typeof a.action === 'string' && typeof a.role === 'string' && (a.kind === undefined || typeof a.kind === 'string') && (a.ref === undefined || typeof a.ref === 'string'))
}
export function loadCare(): CareData {
  try { const raw: unknown = JSON.parse(localStorage.getItem(CARE_KEY) || 'null'); return isCareData(raw) ? raw : seedCare() } catch { return seedCare() }
}
