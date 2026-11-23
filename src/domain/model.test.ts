import { describe, expect, it } from 'vitest'
import { evaluateHoldout, explainScenario, scoreProfile, screenCandidate, weights } from './model.ts'

describe('synthetic routing model', () => {
  it('sends conflicts and thin margins to a person', () => {
    expect(screenCandidate([1, 1, 1, 1, 0], 0.99, null, 0.5)).toEqual({
      route: 'Manual review',
      reason: 'Trusted identifier conflict',
    })
    expect(screenCandidate([0, 1, 1, 0, 1], 0.99, null, 0.5).reason).toBe('Critical field missing')
    expect(screenCandidate([1, 1, 1, 0, 0], 0.7, null, 0.8).reason).toBe('Score below threshold')
    expect(screenCandidate([1, 1, 1, 0, 0], 0.86, 0.8, 0.8).reason).toMatch(/margin/)
    expect(screenCandidate([1, 1, 1, 0, 0], 0.95, 0.8, 0.8).route).toBe('Fast human review')
  })

  it('keeps the generated holdout inside a probability range', () => {
    expect(weights).toHaveLength(6)
    const aligned = scoreProfile('Aligned')
    const weak = scoreProfile('Weak agreement')
    expect(aligned).toBeGreaterThan(0)
    expect(aligned).toBeLessThan(1)
    expect(aligned).toBeGreaterThan(weak)
    const metrics = evaluateHoldout(0.8)
    expect(metrics.precision === null || (metrics.precision >= 0 && metrics.precision <= 1)).toBe(true)
    expect(metrics.recall).toBeGreaterThanOrEqual(0)
    expect(metrics.recall).toBeLessThanOrEqual(1)
    expect(metrics.brier).toBeGreaterThanOrEqual(0)
    expect(metrics.brier).toBeLessThanOrEqual(1)
    expect(metrics.tp + metrics.fp + metrics.fn).toBeGreaterThan(0)
  })

  it('explains a profile without reading free text', () => {
    const scenario = explainScenario('Trusted conflict', 'None', 0.8)
    expect(scenario.decision.route).toBe('Manual review')
    expect(scenario.decision.reason).toBe('Trusted identifier conflict')
  })
})
