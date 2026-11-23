export type EconomicsInput = {
  count: number
  old: number
  next: number
  wage: number
  cost: number
}

export const DEFAULT_ECONOMICS: EconomicsInput = {
  count: 1000,
  old: 9,
  next: 5,
  wage: 45,
  cost: 2000,
}

const KEYS = ['count', 'old', 'next', 'wage', 'cost'] as const

export function pilotValue(input: EconomicsInput): number {
  return (input.count * (input.old - input.next) * input.wage) / 60 - input.cost
}

export function parseEconomics(fields: Record<string, string>): EconomicsInput | null {
  const next = { ...DEFAULT_ECONOMICS }
  for (const key of KEYS) {
    const value = Number(fields[key])
    if (!Number.isFinite(value) || value < 0 || value > 1_000_000) return null
    next[key] = value
  }
  return next
}

export function isEconomics(value: unknown): value is EconomicsInput {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<EconomicsInput>
  return KEYS.every((key) => {
    const item = record[key]
    return typeof item === 'number' && Number.isFinite(item) && item >= 0 && item <= 1_000_000
  })
}
