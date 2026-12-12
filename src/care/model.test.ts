import { afterEach, describe, expect, it, vi } from 'vitest'
import { CARE_KEY, isCareData, loadCare, seedCare } from './model.ts'

afterEach(() => vi.unstubAllGlobals())
describe('residential demo persistence', () => {
  it('loads saved observations and concern progress', () => {
    const saved = seedCare()
    saved.concerns.push({ id: 'review-1', observation: saved.observations[0].id, owner: 'Care coordinator', due: '2026-12-15', status: 'Acknowledged', outcome: 'Review assigned and acknowledged' })
    const getItem = vi.fn(() => JSON.stringify(saved))
    vi.stubGlobal('localStorage', { getItem })
    expect(loadCare()).toEqual(saved)
    expect(getItem).toHaveBeenCalledWith(CARE_KEY)
  })
  it('recovers from malformed saved records and unsupported versions', () => {
    for (const raw of ['{', JSON.stringify({ ...seedCare(), version: 2 }), JSON.stringify({ ...seedCare(), observations: [null] })]) {
      vi.stubGlobal('localStorage', { getItem: () => raw })
      expect(loadCare()).toEqual(seedCare())
    }
  })
  it('falls back safely if browser storage is unavailable', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('Storage blocked') } })
    expect(loadCare()).toEqual(seedCare())
  })
  it('rejects unsupported concern states and sharing destinations', () => {
    expect(isCareData({ ...seedCare(), sharing: ['Unknown destination'] })).toBe(false)
    expect(isCareData({ ...seedCare(), concerns: [{ id: '1', observation: '1', owner: 'Team', due: '2026-12-15', status: 'Anything', outcome: '' }] })).toBe(false)
  })
})
