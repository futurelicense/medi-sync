import { describe, expect, it } from 'vitest'
import { isCareData, seedCare } from './model.ts'
import { assignConcern, changePreferences, localDay, progressConcern, recordObservation, toggleSharing, validDay } from './workflow.ts'
const at = '2026-12-12T12:00:00.000Z'
const today = '2026-12-12'
const assign = () => assignConcern(seedCare(), 'Direct support professional', 'OBS-DEMO', 'Care coordinator', '2026-12-15', 'review-1', today)
describe('resident concern workflow', () => {
  it('preserves the source and both review notes through assignment, acknowledgement, and closure', () => {
    const observed = recordObservation(seedCare(), 'Direct support professional', 'Meal and routine', 'Lunch observation', 'observation-2', at)
    const assigned = assignConcern(observed, 'Direct support professional', 'observation-2', 'Care coordinator', '2026-12-15', 'review-1', today)
    const acknowledged = progressConcern(assigned, 'Care coordinator', 'review-1', 'Open', 'Review accepted; checking context.', at)
    const closed = progressConcern(acknowledged, 'Clinical reviewer', 'review-1', 'Acknowledged', 'Reviewed and follow-up documented.', at)
    expect(closed.concerns[0].status).toBe('Closed')
    expect(closed.concerns[0].observation).toBe('observation-2')
    expect(closed.concerns[0].history?.map(n => n.text)).toEqual(['Review accepted; checking context.', 'Reviewed and follow-up documented.'])
    expect(isCareData(closed)).toBe(true)
    expect(seedCare().concerns).toHaveLength(0)
  })
  it('rejects repeated active concerns but allows a new review after closure', () => {
    expect(() => assignConcern(assign(), 'Demo operator', 'OBS-DEMO', 'Team', '2026-12-16', 'review-2', today)).toThrow('already has an open concern')
    const ack = progressConcern(assign(), 'Care coordinator', 'review-1', 'Open', 'Accepted', at)
    const closed = progressConcern(ack, 'Care coordinator', 'review-1', 'Acknowledged', 'Completed', at)
    expect(assignConcern(closed, 'Demo operator', 'OBS-DEMO', 'Team', '2026-12-16', 'review-2', today).concerns).toHaveLength(2)
  })
  it('blocks skipped, repeated, and closed transitions', () => {
    expect(() => progressConcern(assign(), 'Care coordinator', 'review-1', 'Acknowledged', 'Skip acknowledgement', at)).toThrow('changed')
    const ack = progressConcern(assign(), 'Care coordinator', 'review-1', 'Open', 'Accepted', at)
    expect(() => progressConcern(ack, 'Care coordinator', 'review-1', 'Open', 'Repeat', at)).toThrow('changed')
    const closed = progressConcern(ack, 'Care coordinator', 'review-1', 'Acknowledged', 'Done', at)
    expect(() => progressConcern(closed, 'Demo operator', 'review-1', 'Closed', 'Again', at)).toThrow('changed')
  })
  it('requires an existing observation, a valid due date, and a named owner', () => {
    expect(() => assignConcern(seedCare(), 'Demo operator', 'missing', 'Team', '2026-12-15', '1', today)).toThrow('existing')
    for (const due of ['2026-02-30', '2026-12-11', 'invalid']) expect(() => assignConcern(seedCare(), 'Demo operator', 'OBS-DEMO', 'Team', due, '1', today)).toThrow('date')
    expect(() => assignConcern(seedCare(), 'Demo operator', 'OBS-DEMO', ' ', today, '1', today)).toThrow('responsible')
  })
  it('requires notes and keeps direct support review responsibilities distinct', () => {
    expect(() => progressConcern(assign(), 'Care coordinator', 'review-1', 'Open', ' ', at)).toThrow('review notes')
    expect(() => progressConcern(assign(), 'Direct support professional', 'review-1', 'Open', 'Accepted', at)).toThrow('role')
    expect(() => changePreferences(seedCare(), 'Clinical reviewer', 'Changed')).toThrow('role')
  })
  it('keeps family access read-only across every mutation', () => {
    expect(() => recordObservation(seedCare(), 'Family representative', 'Shift note', 'Note', 'id', at)).toThrow('role')
    expect(() => assignConcern(seedCare(), 'Family representative', 'OBS-DEMO', 'Team', today, '1', today)).toThrow('role')
    expect(() => progressConcern(assign(), 'Family representative', 'review-1', 'Open', 'Review', at)).toThrow('role')
    expect(() => changePreferences(seedCare(), 'Family representative', 'Changed')).toThrow('role')
    expect(() => toggleSharing(seedCare(), 'Family representative', 'Pharmacy')).toThrow('role')
  })
  it('retains previously saved acknowledgement text when closing older demo records', () => {
    const older = assign()
    older.concerns[0] = { ...older.concerns[0], status: 'Acknowledged', outcome: 'Original acknowledgement', history: undefined }
    const closed = progressConcern(older, 'Demo operator', 'review-1', 'Acknowledged', 'Closure', at)
    expect(closed.concerns[0].history?.map(n => n.text)).toEqual(['Original acknowledgement', 'Closure'])
  })
  it('uses local calendar dates and rejects impossible dates', () => {
    expect(localDay(new Date(2026, 11, 12, 23, 59))).toBe('2026-12-12')
    expect(validDay('2026-02-30')).toBe(false)
    expect(validDay('2026-12-12')).toBe(true)
  })
})
