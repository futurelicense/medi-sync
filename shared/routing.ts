export const FEATURE_NAMES = [
  'Identifier agreement',
  'Demographic agreement',
  'Source agreement',
  'Trusted identifier conflict',
  'Critical field missing',
] as const

export const PROFILE_NAMES = ['Aligned', 'Incomplete', 'Trusted conflict', 'Weak agreement'] as const
export type ProfileName = (typeof PROFILE_NAMES)[number]
export type FeatureVector = [number, number, number, number, number]

export const PROFILES: Record<ProfileName, FeatureVector> = {
  Aligned: [1, 1, 1, 0, 0],
  Incomplete: [0, 1, 1, 0, 1],
  'Trusted conflict': [1, 1, 1, 1, 0],
  'Weak agreement': [0, 1, 0, 0, 1],
}

export const TRAIN_SIZE = 500
export const HOLDOUT_SIZE = 200

export function isProfile(value: string): value is ProfileName {
  return (PROFILE_NAMES as readonly string[]).includes(value)
}

type Row = { y: number; x: number[] }

function dataset(seed: number, count: number): Row[] {
  let state = seed
  const random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  const positive = [0.72, 0.87, 0.72, 0.035, 0.12]
  const negative = [0.12, 0.44, 0.38, 0.28, 0.29]
  return Array.from({ length: count }, () => {
    const y = Number(random() < 0.45)
    const chance = y ? positive : negative
    return { y, x: chance.map((probability) => Number(random() < probability)) }
  })
}

const logistic = (value: number) => 1 / (1 + Math.exp(-value))
const dot = (weights: number[], features: number[]) =>
  weights[0] + features.reduce((sum, feature, index) => sum + weights[index + 1] * feature, 0)

function fit(rows: Row[]): number[] {
  const weights = Array<number>(6).fill(0)
  for (let epoch = 0; epoch < 350; epoch += 1) {
    const gradient = Array<number>(6).fill(0)
    for (const { x, y } of rows) {
      const error = logistic(dot(weights, x)) - y
      gradient[0] += error
      x.forEach((feature, index) => {
        gradient[index + 1] += error * feature
      })
    }
    weights.forEach((value, index) => {
      weights[index] = value - 0.3 * (gradient[index] / rows.length + (index === 0 ? 0 : 0.012 * value))
    })
  }
  return weights
}

export const weights = fit(dataset(421, TRAIN_SIZE))
const holdout = dataset(913, HOLDOUT_SIZE)

export function scoreVector(features: number[]): number {
  return logistic(dot(weights, features))
}

export function scoreProfile(profile: ProfileName): number {
  return scoreVector(PROFILES[profile])
}

export type HoldoutMetrics = {
  precision: number | null
  recall: number
  brier: number
  tp: number
  fp: number
  fn: number
}

export function evaluateHoldout(threshold: number): HoldoutMetrics {
  let tp = 0
  let fp = 0
  let fn = 0
  let brier = 0
  for (const { x, y } of holdout) {
    const probability = scoreVector(x)
    const positive = probability >= threshold
    tp += Number(positive && y === 1)
    fp += Number(positive && y === 0)
    fn += Number(!positive && y === 1)
    brier += (probability - y) ** 2
  }
  return {
    precision: tp + fp ? tp / (tp + fp) : null,
    recall: tp + fn ? tp / (tp + fn) : 0,
    brier: brier / holdout.length,
    tp,
    fp,
    fn,
  }
}

export type RouteDecision = {
  route: 'Manual review' | 'Fast human review'
  reason: string
}

export function screenCandidate(
  features: number[],
  probability: number,
  alternate: number | null,
  threshold: number,
): RouteDecision {
  if (features[3]) return { route: 'Manual review', reason: 'Trusted identifier conflict' }
  if (features[4]) return { route: 'Manual review', reason: 'Critical field missing' }
  if (probability < threshold) return { route: 'Manual review', reason: 'Score below threshold' }
  if (alternate !== null && probability - alternate < 0.1) {
    return { route: 'Manual review', reason: 'Candidate margin below 0.10 or alternate ranks higher' }
  }
  return { route: 'Fast human review', reason: 'Demo score and margin meet the selected criteria' }
}

export function explainScenario(profile: ProfileName, alternate: ProfileName | 'None', threshold: number) {
  const features = PROFILES[profile]
  const probability = scoreProfile(profile)
  const alternateScore = alternate === 'None' ? null : scoreProfile(alternate)
  return {
    features,
    probability,
    alternateScore,
    decision: screenCandidate(features, probability, alternateScore, threshold),
    evaluation: evaluateHoldout(threshold),
  }
}
