import { FHIR_RESOURCES } from '../shared/reference.ts'

export type RxProperties = {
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

export type LabelExcerpt = {
  brand: string
  generic: string
  indications: string
  warnings: string
}

export type NpiRecord = {
  name: string
  enumeration: string
  taxonomy: string
  location: string
}

export function parseRxProperties(payload: unknown): RxProperties | null {
  if (!payload || typeof payload !== 'object' || !('properties' in payload)) return null
  const properties = (payload as { properties?: unknown }).properties
  if (!properties || typeof properties !== 'object') return null
  const record = properties as { rxcui?: unknown; name?: unknown; synonym?: unknown; tty?: unknown }
  if (typeof record.name !== 'string' || typeof record.rxcui !== 'string') return null
  return {
    rxcui: record.rxcui,
    name: record.name,
    synonym: typeof record.synonym === 'string' ? record.synonym : '',
    tty: typeof record.tty === 'string' ? record.tty : '',
  }
}

export function parseApproximate(payload: unknown): ApproximateHit[] {
  if (!payload || typeof payload !== 'object') return []
  const group = (payload as { approximateGroup?: { candidate?: unknown } }).approximateGroup
  const candidates = group && Array.isArray(group.candidate) ? group.candidate : []
  const byCui = new Map<string, ApproximateHit>()
  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'object') continue
    const record = candidate as { rxcui?: unknown; name?: unknown; score?: unknown }
    if (typeof record.rxcui !== 'string') continue
    const name = typeof record.name === 'string' ? record.name : ''
    const current = byCui.get(record.rxcui)
    if (!current || (!current.name && name)) {
      byCui.set(record.rxcui, { rxcui: record.rxcui, name, score: typeof record.score === 'string' ? record.score : '' })
    }
    if (byCui.size === 5) break
  }
  return [...byCui.values()]
}

export function parseClinicalTable(kind: string, payload: unknown): { total: number; items: TermHit[] } {
  if (!Array.isArray(payload)) return { total: 0, items: [] }
  const total = typeof payload[0] === 'number' ? payload[0] : 0
  if (kind === 'rxterms') {
    const names = Array.isArray(payload[1]) ? payload[1].filter((item): item is string => typeof item === 'string') : []
    const extra = payload[2] && typeof payload[2] === 'object' ? (payload[2] as { RXCUIS?: unknown }).RXCUIS : []
    const rxcuis = Array.isArray(extra) ? extra : []
    return {
      total,
      items: names.slice(0, 8).map((label, index) => {
        const raw = rxcuis[index]
        const code = Array.isArray(raw) ? String(raw[0] ?? '') : typeof raw === 'string' ? raw : ''
        return { code, label }
      }),
    }
  }
  const rows = Array.isArray(payload[3]) ? payload[3] : []
  return {
    total,
    items: rows.slice(0, 8).flatMap((row) => {
      if (!Array.isArray(row) || typeof row[0] !== 'string') return []
      return [{ code: row[0], label: typeof row[1] === 'string' ? row[1] : row[0] }]
    }),
  }
}

function excerpt(value: unknown): string {
  const text = Array.isArray(value) ? value.find((item) => typeof item === 'string') : value
  if (typeof text !== 'string') return ''
  const clean = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  return clean.length <= 420 ? clean : `${clean.slice(0, 417)}...`
}

export function parseLabel(payload: unknown): LabelExcerpt | null {
  if (!payload || typeof payload !== 'object') return null
  const results = (payload as { results?: unknown }).results
  if (!Array.isArray(results) || !results[0] || typeof results[0] !== 'object') return null
  const record = results[0] as {
    indications_and_usage?: unknown
    purpose?: unknown
    warnings?: unknown
    boxed_warning?: unknown
    openfda?: { brand_name?: unknown; generic_name?: unknown }
  }
  const openfda = record.openfda ?? {}
  const brand = Array.isArray(openfda.brand_name) && typeof openfda.brand_name[0] === 'string' ? openfda.brand_name[0] : ''
  const generic = Array.isArray(openfda.generic_name) && typeof openfda.generic_name[0] === 'string' ? openfda.generic_name[0] : ''
  const indications = excerpt(record.indications_and_usage) || excerpt(record.purpose)
  const warnings = excerpt(record.warnings) || excerpt(record.boxed_warning)
  if (!brand && !generic && !indications && !warnings) return null
  return { brand, generic, indications, warnings }
}

export function parseNpi(payload: unknown): NpiRecord | null {
  if (!payload || typeof payload !== 'object') return null
  const results = (payload as { results?: unknown }).results
  if (!Array.isArray(results) || !results[0] || typeof results[0] !== 'object') return null
  const record = results[0] as {
    enumeration_type?: unknown
    basic?: { organization_name?: unknown; first_name?: unknown; last_name?: unknown }
    taxonomies?: { desc?: unknown; primary?: unknown }[]
    addresses?: { city?: unknown; state?: unknown; address_purpose?: unknown }[]
  }
  const basic = record.basic ?? {}
  const organization = typeof basic.organization_name === 'string' ? basic.organization_name : ''
  const person = [basic.first_name, basic.last_name].filter((part): part is string => typeof part === 'string').join(' ')
  const name = organization || person
  if (!name) return null
  const taxonomy = record.taxonomies?.find((item) => item?.primary) ?? record.taxonomies?.[0]
  const address = record.addresses?.find((item) => item?.address_purpose === 'LOCATION') ?? record.addresses?.[0]
  const city = typeof address?.city === 'string' ? address.city : ''
  const state = typeof address?.state === 'string' ? address.state : ''
  return {
    name,
    enumeration: record.enumeration_type === 'NPI-2' ? 'Organization' : record.enumeration_type === 'NPI-1' ? 'Individual' : 'NPI',
    taxonomy: typeof taxonomy?.desc === 'string' ? taxonomy.desc : '',
    location: [city, state].filter(Boolean).join(', '),
  }
}

export function parseCapability(payload: unknown): { fhirVersion: string; present: string[]; missing: string[] } | null {
  if (!payload || typeof payload !== 'object') return null
  const body = payload as { resourceType?: unknown; fhirVersion?: unknown; rest?: unknown }
  if (body.resourceType !== 'CapabilityStatement') return null
  const rest = Array.isArray(body.rest) ? body.rest[0] : undefined
  const resources =
    rest && typeof rest === 'object' && Array.isArray((rest as { resource?: unknown }).resource)
      ? (rest as { resource: { type?: unknown }[] }).resource
      : []
  const types = new Set(resources.flatMap((item) => (typeof item?.type === 'string' ? [item.type] : [])))
  if (!types.size) return null
  const required = [...FHIR_RESOURCES]
  return {
    fhirVersion: typeof body.fhirVersion === 'string' ? body.fhirVersion : '',
    present: required.filter((type) => types.has(type)),
    missing: required.filter((type) => !types.has(type)),
  }
}
