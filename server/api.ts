import { FHIR_RESOURCES, sandboxById } from '../shared/reference.ts'
import { explainScenario, FEATURE_NAMES, isProfile, PROFILES, type ProfileName } from '../shared/routing.ts'
import { parseApproximate, parseCapability, parseClinicalTable, parseLabel, parseNpi, parseRxProperties } from './parse.ts'

export const DEFAULT_MODEL = 'Qwen/Qwen2.5-7B-Instruct'

const SYSTEM_PROMPT = [
  'You explain a precomputed synthetic routing decision for MEDI-SYNC, a discharge handoff demo.',
  'You cannot verify a patient, approve a medication change, or authorize a write to a record.',
  'Use only the facts in the user message. Do not invent identifiers, patients, doses, or clinical advice.',
  'Write two or three plain sentences, under 90 words.',
].join(' ')

export type ApiEnv = {
  HF_TOKEN?: string
  HUGGINGFACE_HUB_TOKEN?: string
  HF_MODEL?: string
}

export type ApiResult = {
  status: number
  body: Record<string, unknown>
}

const hits = new Map<string, number[]>()

export function resetApiLimits(): void {
  hits.clear()
}

function limited(key: string): boolean {
  const now = Date.now()
  const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < 60_000)
  if (recent.length >= 20) {
    hits.set(key, recent)
    return true
  }
  recent.push(now)
  hits.set(key, recent)
  return false
}

export function resolveModel(env: ApiEnv): { model: string; valid: boolean } {
  const raw = env.HF_MODEL?.trim()
  if (!raw) return { model: DEFAULT_MODEL, valid: true }
  if (!/^[A-Za-z0-9][A-Za-z0-9_.:/-]{1,160}$/.test(raw)) return { model: raw.slice(0, 80), valid: false }
  return { model: raw, valid: true }
}

export function huggingFaceToken(env: ApiEnv): string {
  return (env.HF_TOKEN || env.HUGGINGFACE_HUB_TOKEN || '').trim()
}

export function buildExplanationMessages(input: {
  profile: string
  features: string
  score: number
  alternate: string
  margin: string
  threshold: number
  route: string
  reason: string
}) {
  return [
    { role: 'system' as const, content: SYSTEM_PROMPT },
    {
      role: 'user' as const,
      content: [
        `Profile: ${input.profile}`,
        `Features: ${input.features}`,
        `Candidate score: ${input.score.toFixed(3)}`,
        `Alternate profile: ${input.alternate}`,
        `Margin: ${input.margin}`,
        `Threshold: ${input.threshold.toFixed(2)}`,
        `Precomputed route: ${input.route}`,
        `Precomputed reason: ${input.reason}`,
        'Rewrite the reason for a data steward. Keep the same route. Do not add a clinical recommendation.',
      ].join('\n'),
    },
  ]
}

function messageText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return ''
  const choices = (payload as { choices?: unknown }).choices
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== 'object') return ''
  const content = (choices[0] as { message?: { content?: unknown } }).message?.content
  if (typeof content === 'string') return content.trim()
  if (!Array.isArray(content)) return ''
  return content
    .map((part) => {
      if (!part || typeof part !== 'object' || !('text' in part)) return ''
      const text = (part as { text?: unknown }).text
      return typeof text === 'string' ? text : ''
    })
    .join('')
    .trim()
}

async function fetchJson(url: string, fetchImpl: typeof fetch, accept = 'application/json'): Promise<{ ok: boolean; status: number; payload: unknown }> {
  try {
    const response = await fetchImpl(url, { headers: { accept }, signal: AbortSignal.timeout(20_000) })
    try {
      return { ok: response.ok, status: response.status, payload: await response.json() }
    } catch {
      return { ok: false, status: response.status, payload: null }
    }
  } catch {
    return { ok: false, status: 502, payload: null }
  }
}

function unavailable(error: string, provider: string): ApiResult {
  return { status: 502, body: { error, provider } }
}

function readExplain(body: unknown): { profile: ProfileName; alternate: ProfileName | 'None'; threshold: number } | null {
  if (!body || typeof body !== 'object') return null
  const record = body as { profile?: unknown; alternate?: unknown; threshold?: unknown }
  if (typeof record.profile !== 'string' || !isProfile(record.profile)) return null
  if (record.alternate !== 'None' && (typeof record.alternate !== 'string' || !isProfile(record.alternate))) return null
  const threshold = typeof record.threshold === 'number' ? record.threshold : Number(record.threshold)
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) return null
  return { profile: record.profile, alternate: record.alternate, threshold }
}

async function explain(body: unknown, env: ApiEnv, fetchImpl: typeof fetch): Promise<ApiResult> {
  const input = readExplain(body)
  if (!input) return { status: 400, body: { error: 'Choose a known synthetic profile and a threshold from 0 to 1.' } }
  const scenario = explainScenario(input.profile, input.alternate, input.threshold)
  const margin = scenario.alternateScore === null ? 'not applicable' : (scenario.probability - scenario.alternateScore).toFixed(3)
  const messages = buildExplanationMessages({
    profile: input.profile,
    features: FEATURE_NAMES.map((name, index) => `${name}=${PROFILES[input.profile][index]}`).join(', '),
    score: scenario.probability,
    alternate: input.alternate,
    margin,
    threshold: input.threshold,
    route: scenario.decision.route,
    reason: scenario.decision.reason,
  })
  const { model, valid } = resolveModel(env)
  const local = { route: scenario.decision.route, reason: scenario.decision.reason, score: scenario.probability, provider: 'huggingface', model }
  if (!valid) return { status: 400, body: { error: 'HF_MODEL is not a valid Hugging Face model id.', ...local } }
  const token = huggingFaceToken(env)
  if (!token) {
    return {
      status: 503,
      body: { error: 'Set HF_TOKEN to use the Hugging Face model. The local route explanation is still available.', ...local },
    }
  }
  let response: Response
  try {
    response = await fetchImpl('https://router.huggingface.co/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, messages, max_tokens: 280, temperature: 0.2 }),
      signal: AbortSignal.timeout(45_000),
    })
  } catch {
    return { status: 502, body: { error: 'Hugging Face could not be reached.', ...local } }
  }
  if (!response.ok) {
    let detail = `Hugging Face returned ${response.status}.`
    try {
      const payload = (await response.json()) as { error?: { message?: string } | string }
      const message = typeof payload.error === 'string' ? payload.error : payload.error?.message
      if (message) detail = message.slice(0, 300)
    } catch {
      detail = `Hugging Face returned ${response.status}.`
    }
    return { status: 502, body: { error: detail, ...local } }
  }
  const explanation = messageText(await response.json()).slice(0, 1200)
  if (!explanation) return { status: 502, body: { error: 'Hugging Face returned an empty explanation.', ...local } }
  return { status: 200, body: { explanation, ...local } }
}

async function lookupRxNorm(rxcui: string, fetchImpl: typeof fetch): Promise<ApiResult> {
  const result = await fetchJson(`https://rxnav.nlm.nih.gov/REST/rxcui/${rxcui}/properties.json`, fetchImpl)
  if (!result.ok && result.status !== 404) return unavailable('RxNorm is unavailable.', 'rxnorm')
  const parsed = result.ok ? parseRxProperties(result.payload) : null
  if (!parsed) return { status: 200, body: { found: false, rxcui, name: '', synonym: '', tty: '', provider: 'rxnorm' } }
  return { status: 200, body: { found: true, ...parsed, provider: 'rxnorm' } }
}

async function lookupApproximate(term: string, fetchImpl: typeof fetch): Promise<ApiResult> {
  const endpoint = new URL('https://rxnav.nlm.nih.gov/REST/approximateTerm.json')
  endpoint.searchParams.set('term', term)
  endpoint.searchParams.set('maxEntries', '8')
  const result = await fetchJson(endpoint.toString(), fetchImpl)
  if (!result.ok) return unavailable('RxNorm is unavailable.', 'rxnorm')
  return { status: 200, body: { candidates: parseApproximate(result.payload), provider: 'rxnorm' } }
}

function terminologyUrl(kind: string, terms: string): string {
  const encoded = encodeURIComponent(terms)
  if (kind === 'loinc') {
    return `https://clinicaltables.nlm.nih.gov/api/loinc_items/v3/search?sf=LOINC_NUM,LONG_COMMON_NAME&df=LOINC_NUM,LONG_COMMON_NAME&maxList=8&terms=${encoded}`
  }
  if (kind === 'icd10cm') {
    return `https://clinicaltables.nlm.nih.gov/api/icd10cm/v3/search?sf=code,name&df=code,name&maxList=8&terms=${encoded}`
  }
  return `https://clinicaltables.nlm.nih.gov/api/rxterms/v3/search?ef=RXCUIS&maxList=8&terms=${encoded}`
}

async function lookupTerminology(kind: string, terms: string, fetchImpl: typeof fetch): Promise<ApiResult> {
  const result = await fetchJson(terminologyUrl(kind, terms), fetchImpl)
  if (!result.ok) return unavailable('NLM Clinical Tables is unavailable.', 'clinical-tables')
  const parsed = parseClinicalTable(kind, result.payload)
  return { status: 200, body: { total: parsed.total, items: parsed.items, provider: 'clinical-tables' } }
}

function labelUrl(search: string): string {
  const endpoint = new URL('https://api.fda.gov/drug/label.json')
  endpoint.searchParams.set('search', search)
  endpoint.searchParams.set('limit', '1')
  return endpoint.toString()
}

function ingredientSearch(name: string): string | null {
  const cleaned = name.toUpperCase().replace(/[^A-Z0-9 -]/g, ' ').replace(/\s+/g, ' ').trim()
  const phrase = /\d/.test(cleaned) ? (cleaned.split(' ')[0] ?? '') : cleaned
  if (phrase.length < 3) return null
  return labelUrl(`openfda.generic_name.exact:"${phrase}"`)
}

async function lookupLabel(rxcui: string, fetchImpl: typeof fetch): Promise<ApiResult> {
  const properties = await fetchJson(`https://rxnav.nlm.nih.gov/REST/rxcui/${rxcui}/properties.json`, fetchImpl)
  const drug = properties.ok ? parseRxProperties(properties.payload) : null
  let label = await fetchJson(labelUrl(`openfda.rxcui:${rxcui}`), fetchImpl)
  if (label.status === 404 && drug?.name) {
    const fallback = ingredientSearch(drug.name)
    if (fallback) label = await fetchJson(fallback, fetchImpl)
  }
  const parsed = label.ok ? parseLabel(label.payload) : null
  if (!parsed && !drug && label.status !== 404) return unavailable('OpenFDA is unavailable.', 'openfda')
  const labelDown = !parsed && label.status !== 404
  return {
    status: 200,
    body: {
      found: Boolean(parsed),
      rxcui,
      name: drug?.name ?? '',
      tty: drug?.tty ?? '',
      brand: parsed?.brand ?? '',
      generic: parsed?.generic ?? '',
      indications: parsed?.indications ?? '',
      warnings: parsed?.warnings ?? '',
      labelError: labelDown ? 'OpenFDA did not respond. The RxNorm name is still available.' : '',
      provider: 'openfda',
    },
  }
}

async function lookupNpi(number: string, fetchImpl: typeof fetch): Promise<ApiResult> {
  const endpoint = new URL('https://npiregistry.cms.hhs.gov/api/')
  endpoint.searchParams.set('version', '2.1')
  endpoint.searchParams.set('number', number)
  const result = await fetchJson(endpoint.toString(), fetchImpl)
  if (!result.ok) return unavailable('The NPI registry is unavailable.', 'nppes')
  const record = parseNpi(result.payload)
  if (!record) return { status: 200, body: { found: false, provider: 'nppes' } }
  return { status: 200, body: { found: true, ...record, provider: 'nppes' } }
}

async function lookupCapability(sandbox: string, fetchImpl: typeof fetch): Promise<ApiResult> {
  const known = sandboxById(sandbox)
  if (!known) return { status: 400, body: { error: 'Choose a public sandbox from the list.' } }
  const result = await fetchJson(`${known.base}/metadata`, fetchImpl, 'application/fhir+json')
  const capability = result.ok ? parseCapability(result.payload) : null
  if (!capability) return unavailable('The FHIR sandbox did not return a capability statement.', 'fhir')
  return {
    status: 200,
    body: {
      sandbox: known.label,
      base: known.base,
      fhirVersion: capability.fhirVersion,
      present: capability.present,
      missing: capability.missing,
      checked: [...FHIR_RESOURCES],
      provider: 'fhir',
    },
  }
}

function rxcui(query: URLSearchParams): string | null {
  const value = (query.get('rxcui') ?? '').trim()
  return /^\d{1,10}$/.test(value) ? value : null
}

export async function handleApi(
  method: string,
  pathname: string,
  query: URLSearchParams,
  body: unknown,
  env: ApiEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<ApiResult> {
  const path = pathname.replace(/\/$/, '') || '/'
  if (path === '/api/health' && method === 'GET') {
    const { model, valid } = resolveModel(env)
    return {
      status: 200,
      body: { provider: 'huggingface', model, modelValid: valid, configured: Boolean(huggingFaceToken(env)), task: 'route-explanation' },
    }
  }
  if (path === '/api/explain' && method === 'POST') {
    if (limited('explain')) return { status: 429, body: { error: 'Too many explanation requests. Wait a minute and try again.' } }
    return explain(body, env, fetchImpl)
  }
  if (path === '/api/rxnorm' && method === 'GET') {
    const code = rxcui(query)
    if (!code) return { status: 400, body: { error: 'Enter a numeric RxCUI.' } }
    if (limited('rxnorm')) return { status: 429, body: { error: 'Too many RxNorm lookups. Wait a minute and try again.' } }
    return lookupRxNorm(code, fetchImpl)
  }
  if (path === '/api/rxnorm/approximate' && method === 'GET') {
    const term = (query.get('term') ?? '').trim()
    if (!/^[A-Za-z0-9][A-Za-z0-9 .,'()/+-]{1,47}$/.test(term)) {
      return { status: 400, body: { error: 'Enter a short medication name, 2 to 48 characters.' } }
    }
    if (limited('approximate')) return { status: 429, body: { error: 'Too many RxNorm lookups. Wait a minute and try again.' } }
    return lookupApproximate(term, fetchImpl)
  }
  if (path === '/api/terminology' && method === 'GET') {
    const kind = (query.get('kind') ?? '').trim()
    const terms = (query.get('terms') ?? '').trim()
    if (!['loinc', 'icd10cm', 'rxterms'].includes(kind)) return { status: 400, body: { error: 'Choose LOINC, ICD-10-CM, or RxTerms.' } }
    if (!/^[A-Za-z0-9][A-Za-z0-9 .,'()/+-]{1,47}$/.test(terms)) {
      return { status: 400, body: { error: 'Enter a short code or term, 2 to 48 characters.' } }
    }
    if (limited('terminology')) return { status: 429, body: { error: 'Too many terminology searches. Wait a minute and try again.' } }
    return lookupTerminology(kind, terms, fetchImpl)
  }
  if (path === '/api/label' && method === 'GET') {
    const code = rxcui(query)
    if (!code) return { status: 400, body: { error: 'Enter a numeric RxCUI.' } }
    if (limited('label')) return { status: 429, body: { error: 'Too many label lookups. Wait a minute and try again.' } }
    return lookupLabel(code, fetchImpl)
  }
  if (path === '/api/npi' && method === 'GET') {
    const number = (query.get('number') ?? '').trim()
    if (!/^\d{10}$/.test(number)) return { status: 400, body: { error: 'Enter a 10-digit NPI.' } }
    if (limited('npi')) return { status: 429, body: { error: 'Too many NPI lookups. Wait a minute and try again.' } }
    return lookupNpi(number, fetchImpl)
  }
  if (path === '/api/fhir/capability' && method === 'GET') {
    const sandbox = (query.get('sandbox') ?? '').trim()
    if (!sandboxById(sandbox)) return { status: 400, body: { error: 'Choose a public sandbox from the list.' } }
    if (limited('fhir')) return { status: 429, body: { error: 'Too many capability checks. Wait a minute and try again.' } }
    return lookupCapability(sandbox, fetchImpl)
  }
  if (path.startsWith('/api/')) {
    return { status: method === 'GET' || method === 'POST' ? 404 : 405, body: { error: method === 'GET' || method === 'POST' ? 'Unknown API route.' : 'Method not allowed.' } }
  }
  return { status: 404, body: { error: 'Unknown API route.' } }
}
