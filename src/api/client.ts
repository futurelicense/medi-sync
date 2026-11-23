export type Health = {
  provider: string
  model: string
  modelValid: boolean
  configured: boolean
  task: string
}

export type RxProperties = {
  found: boolean
  rxcui: string
  name: string
  synonym: string
  tty: string
}

export type ApproximateHit = {
  rxcui: string
  name: string
  score: string
}

export type TermHit = {
  code: string
  label: string
}

export type LabelInfo = {
  found: boolean
  rxcui: string
  name: string
  tty: string
  brand: string
  generic: string
  indications: string
  warnings: string
  labelError: string
}

export type NpiInfo = {
  found: boolean
  name: string
  enumeration: string
  taxonomy: string
  location: string
}

export type CapabilityInfo = {
  sandbox: string
  base: string
  fhirVersion: string
  present: string[]
  missing: string[]
}

async function readPayload(response: Response): Promise<Record<string, unknown>> {
  try {
    const payload: unknown = await response.json()
    if (payload && typeof payload === 'object') return payload as Record<string, unknown>
  } catch {
    return {}
  }
  return {}
}

async function request(path: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetch(path, { ...init, cache: 'no-store' })
  const payload = await readPayload(response)
  if (!response.ok) {
    const message = typeof payload.error === 'string' ? payload.error : 'Service unavailable.'
    throw new Error(message)
  }
  return payload
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

export async function fetchHealth(signal?: AbortSignal): Promise<Health> {
  const payload = await request('/api/health', { signal })
  return {
    provider: text(payload.provider) || 'huggingface',
    model: text(payload.model),
    modelValid: payload.modelValid !== false,
    configured: payload.configured === true,
    task: text(payload.task) || 'route-explanation',
  }
}

export async function fetchExplanation(input: { profile: string; alternate: string; threshold: number }): Promise<{ explanation: string; model: string }> {
  const payload = await request('/api/explain', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (typeof payload.explanation !== 'string' || !payload.explanation.trim()) throw new Error('Hugging Face returned an empty explanation.')
  return { explanation: payload.explanation.trim(), model: text(payload.model) || 'Hugging Face' }
}

export async function fetchRxNorm(rxcui: string): Promise<RxProperties> {
  const payload = await request(`/api/rxnorm?rxcui=${encodeURIComponent(rxcui)}`)
  return { found: payload.found === true, rxcui: text(payload.rxcui), name: text(payload.name), synonym: text(payload.synonym), tty: text(payload.tty) }
}

export async function fetchApproximate(term: string): Promise<ApproximateHit[]> {
  const payload = await request(`/api/rxnorm/approximate?term=${encodeURIComponent(term)}`)
  if (!Array.isArray(payload.candidates)) return []
  return payload.candidates.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const candidate = item as { rxcui?: unknown; name?: unknown; score?: unknown }
    if (typeof candidate.rxcui !== 'string') return []
    return [{ rxcui: candidate.rxcui, name: text(candidate.name), score: text(candidate.score) }]
  })
}

export async function fetchTerminology(kind: string, terms: string): Promise<{ total: number; items: TermHit[] }> {
  const payload = await request(`/api/terminology?kind=${encodeURIComponent(kind)}&terms=${encodeURIComponent(terms)}`)
  const items = Array.isArray(payload.items)
    ? payload.items.flatMap((item) => {
        if (!item || typeof item !== 'object') return []
        const row = item as { code?: unknown; label?: unknown }
        if (typeof row.label !== 'string') return []
        return [{ code: text(row.code), label: row.label }]
      })
    : []
  return { total: typeof payload.total === 'number' ? payload.total : items.length, items }
}

export async function fetchLabel(rxcui: string): Promise<LabelInfo> {
  const payload = await request(`/api/label?rxcui=${encodeURIComponent(rxcui)}`)
  return {
    found: payload.found === true,
    rxcui: text(payload.rxcui),
    name: text(payload.name),
    tty: text(payload.tty),
    brand: text(payload.brand),
    generic: text(payload.generic),
    indications: text(payload.indications),
    warnings: text(payload.warnings),
    labelError: text(payload.labelError),
  }
}

export async function fetchNpi(number: string): Promise<NpiInfo> {
  const payload = await request(`/api/npi?number=${encodeURIComponent(number)}`)
  return {
    found: payload.found === true,
    name: text(payload.name),
    enumeration: text(payload.enumeration),
    taxonomy: text(payload.taxonomy),
    location: text(payload.location),
  }
}

export async function fetchCapability(sandbox: string): Promise<CapabilityInfo> {
  const payload = await request(`/api/fhir/capability?sandbox=${encodeURIComponent(sandbox)}`)
  return {
    sandbox: text(payload.sandbox),
    base: text(payload.base),
    fhirVersion: text(payload.fhirVersion),
    present: strings(payload.present),
    missing: strings(payload.missing),
  }
}
