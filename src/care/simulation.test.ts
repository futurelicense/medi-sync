import { afterEach, describe, expect, it, vi } from 'vitest'
import { isCareData, seedCare } from './model.ts'
import { advanceSimulation, createSimulation, isSimulation, loadSimulation, SIMULATION_STEPS } from './simulation.ts'
const at = '2026-12-14T12:00:00.000Z'
afterEach(() => vi.unstubAllGlobals())
describe('timed care simulation', () => {
  it('runs every stage through the same care workflow while preserving the source workspace', () => {
    const source = seedCare(), snapshot = structuredClone(source)
    let sim = createSimulation(source, 'scenario-1')
    expect(isSimulation(sim)).toBe(true)
    for (let i = 0; i < SIMULATION_STEPS.length; i++) {
      sim = advanceSimulation(sim, new Date(Date.parse(at) + i * 1000).toISOString())
      expect(sim.step).toBe(i + 1)
      expect(isCareData(sim.data)).toBe(true)
      expect(isSimulation(sim)).toBe(true)
    }
    expect(sim.status).toBe('complete')
    expect(sim.data.concerns[0].status).toBe('Closed')
    expect(sim.data.concerns[0].history?.map(n => n.status)).toEqual(['Acknowledged', 'Closed'])
    expect(sim.data.observations).toHaveLength(source.observations.length + 2)
    expect(sim.data.audit).toHaveLength(SIMULATION_STEPS.length)
    expect(sim.network).toHaveLength(8)
    expect(source).toEqual(snapshot)
    expect(advanceSimulation(sim, at)).toBe(sim)
  })
  it('does not advance a paused scenario and resumes at the next event', () => {
    const sim = advanceSimulation(createSimulation(seedCare(), 'scenario-2'), at)
    const paused = { ...sim, status: 'paused' as const }
    expect(advanceSimulation(paused, at)).toBe(paused)
    expect(advanceSimulation({ ...paused, status: 'running' }, at).step).toBe(2)
  })
  it('restores running playback as paused and rejects malformed state', () => {
    const sim = advanceSimulation(createSimulation(seedCare(), 'scenario-3'), at)
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(sim) })
    expect(loadSimulation()?.status).toBe('paused')
    expect(loadSimulation()?.step).toBe(1)
    for (const raw of ['{', JSON.stringify({ ...sim, step: 200 }), JSON.stringify({ ...sim, events: [] }), JSON.stringify({ ...sim, data: null })]) {
      vi.stubGlobal('localStorage', { getItem: () => raw })
      expect(loadSimulation()).toBeNull()
    }
  })
  it('uses distinct record ids for repeated scenarios and retains existing concerns', () => {
    let first = createSimulation(seedCare(), 'first')
    for (let i = 0; i < SIMULATION_STEPS.length; i++) first = advanceSimulation(first, at)
    let second = createSimulation(first.data, 'second')
    for (let i = 0; i < SIMULATION_STEPS.length; i++) second = advanceSimulation(second, at)
    expect(second.data.concerns.map(c => c.id)).toEqual(['second-concern', 'first-concern'])
    expect(isCareData(second.data)).toBe(true)
  })
})
