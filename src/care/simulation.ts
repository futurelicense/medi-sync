import { NETWORK, isCareData, type CareData, type CareRole } from './model.ts'
import type { CarePage } from './permissions.ts'
import { assignConcern, changePreferences, localDay, progressConcern, recordObservation, toggleSharing } from './workflow.ts'

export const SIMULATION_KEY = 'afya-sync-simulation-v1'
export const SIMULATION_STEPS: { title: string; page: CarePage; role: CareRole; text: string; organizations: string[] }[] = [
  { title: 'Resident context and sharing loaded', page: 'Resident profile', role: 'Residential manager', text: 'Alex’s preferences and support context are loaded. Scenario-only sharing is enabled for eight simulated participants; no information leaves this browser.', organizations: ['Group home', 'Medicaid'] },
  { title: 'Change observed at home', page: 'Daily observations', role: 'Direct support professional', text: 'Simulation: Alex declines lunch and paces near the dining room. Staff record the change without assuming its cause.', organizations: ['Group home'] },
  { title: 'Review assigned', page: 'Care coordination', role: 'Direct support professional', text: 'A simulated concern is assigned to the care coordinator with a follow-up date.', organizations: ['Primary care'] },
  { title: 'Care network context received', page: 'Care network', role: 'Care coordinator', text: 'Simulated receipt acknowledgements show how clinical, pharmacy, and behavioral support context can reach the reviewing team. No external system is contacted.', organizations: ['Primary care', 'Endocrinology', 'Pharmacy', 'Behavioral health'] },
  { title: 'Concern acknowledged', page: 'Care coordination', role: 'Clinical reviewer', text: 'Simulation: review accepted. Residential observations and available care context are being checked; no diagnosis or medication change is generated.', organizations: ['Primary care', 'Endocrinology'] },
  { title: 'Support plan reviewed', page: 'Care plans', role: 'Residential manager', text: 'Simulation: the residential team confirms communication preferences, predictable routines, and documented next steps.', organizations: ['Group home', 'Behavioral health', 'Family or guardian'] },
  { title: 'Emergency continuity prepared', page: 'Emergency summary', role: 'Care coordinator', text: 'A simulated emergency summary brings together current preferences, the latest observation, and the open review. This is a readiness demonstration, not an emergency call.', organizations: ['Emergency department'] },
  { title: 'Follow-up recorded', page: 'Daily observations', role: 'Direct support professional', text: 'Simulation: the assigned team’s follow-up has been documented, and the next shift receives a continuity note. This is a scripted outcome, not a clinical finding.', organizations: ['Group home', 'Family or guardian'] },
  { title: 'Concern closed with evidence', page: 'Care coordination', role: 'Care coordinator', text: 'Simulation: assigned review and follow-up completed. The residential team received the documented next steps; acknowledgement and completion evidence remain in the record.', organizations: ['Primary care', 'Group home'] },
  { title: 'Monitoring and audit updated', page: 'Reports', role: 'Residential manager', text: 'The closed concern, observation counts, timeline, emergency summary, and audit history now reflect the completed simulated episode.', organizations: [] },
]
export type Simulation = { version: 1; id: string; status: 'running' | 'paused' | 'complete'; step: number; speed: 1 | 2 | 4; data: CareData; events: { at: string; step: number }[]; network: { organization: string; at: string; count: number }[] }
export function createSimulation(data: CareData, id: string): Simulation {
  return { version: 1, id, status: 'running', step: 0, speed: 1, data: structuredClone(data), events: [], network: [] }
}
export function advanceSimulation(state: Simulation, at: string): Simulation {
  if (state.status !== 'running' || state.step >= SIMULATION_STEPS.length) return state
  const index = state.step, stage = SIMULATION_STEPS[index], observation = `${state.id}-observation`, concern = `${state.id}-concern`
  let data = state.data
  if (index === 0) for (const organization of NETWORK) { if (!data.sharing.includes(organization)) data = toggleSharing(data, stage.role, organization) }
  if (index === 1) data = recordObservation(data, stage.role, 'Behavior and wellbeing', stage.text, observation, at)
  if (index === 2) data = assignConcern(data, stage.role, observation, 'Care coordinator · Simulation', localDay(new Date(at)), concern, localDay(new Date(at)))
  if (index === 4) data = progressConcern(data, stage.role, concern, 'Open', stage.text, at)
  if (index === 5) data = changePreferences(data, stage.role, data.preferences)
  if (index === 7) data = recordObservation(data, stage.role, 'Shift note', stage.text, `${state.id}-follow-up`, at)
  if (index === 8) data = progressConcern(data, stage.role, concern, 'Acknowledged', stage.text, at)
  const kind = index === 0 ? 'sharing' : index === 1 || index === 7 ? 'observation' : index === 5 ? 'preferences' : 'simulation'
  data = { ...data, audit: [{ at, action: stage.text, role: `${stage.role} · Simulation`, kind, ref: index === 1 ? observation : index === 7 ? `${state.id}-follow-up` : concern }, ...data.audit] }
  const network = [...state.network]
  for (const organization of stage.organizations) {
    const previous = network.find(n => n.organization === organization)
    if (previous) network[network.indexOf(previous)] = { organization, at, count: previous.count + 1 }
    else network.push({ organization, at, count: 1 })
  }
  return { ...state, data, step: index + 1, events: [...state.events, { at, step: index }], network, status: index + 1 === SIMULATION_STEPS.length ? 'complete' : 'running' }
}
export function isSimulation(value: unknown): value is Simulation {
  if (!value || typeof value !== 'object') return false
  const v = value as Simulation
  return v.version === 1 && typeof v.id === 'string' && v.id.length > 0 && ['running', 'paused', 'complete'].includes(v.status) && [1, 2, 4].includes(v.speed)
    && Number.isInteger(v.step) && v.step >= 0 && v.step <= SIMULATION_STEPS.length && (v.status === 'complete' ? v.step === SIMULATION_STEPS.length : v.step < SIMULATION_STEPS.length)
    && isCareData(v.data) && Array.isArray(v.events) && v.events.length === v.step && v.events.every((e, i) => e && e.step === i && typeof e.at === 'string' && !Number.isNaN(Date.parse(e.at)))
    && Array.isArray(v.network) && v.network.every(n => n && NETWORK.includes(n.organization) && typeof n.at === 'string' && !Number.isNaN(Date.parse(n.at)) && Number.isInteger(n.count) && n.count > 0)
    && (v.step < 3 || v.data.concerns.some(c => c.id === `${v.id}-concern`))
}
export function loadSimulation(): Simulation | null {
  try { const value: unknown = JSON.parse(localStorage.getItem(SIMULATION_KEY) || 'null'); return isSimulation(value) ? { ...value, status: value.status === 'running' ? 'paused' : value.status } : null } catch { return null }
}
