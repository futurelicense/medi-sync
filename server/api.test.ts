import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_MODEL, handleApi, resetApiLimits } from './api.ts'
import { parseApproximate, parseCapability, parseClinicalTable, parseLabel, parseNpi, parseRxProperties } from './parse.ts'

afterEach(() => {
  resetApiLimits()
})

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

describe('reference parsers', () => {
  it('reads RxNorm, deduped approximate matches, and clinical tables', () => {
    expect(parseRxProperties({ properties: { rxcui: '314076', name: 'lisinopril 10 MG Oral Tablet', synonym: '', tty: 'SCD' } })?.tty).toBe('SCD')
    expect(
      parseApproximate({
        approximateGroup: {
          candidate: [
            { rxcui: '29046', name: 'Lisinopril', score: '11' },
            { rxcui: '29046', score: '11' },
            { rxcui: '104377', name: 'Lisinopril / HCTZ', score: '8' },
          ],
        },
      }),
    ).toEqual([
      { rxcui: '29046', name: 'Lisinopril', score: '11' },
      { rxcui: '104377', name: 'Lisinopril / HCTZ', score: '8' },
    ])
    expect(parseClinicalTable('loinc', [164, ['18842-5'], null, [['18842-5', 'Discharge Summary']]]).items[0]).toEqual({
      code: '18842-5',
      label: 'Discharge Summary',
    })
    expect(parseClinicalTable('rxterms', [1, ['Lisinopril'], { RXCUIS: [['29046']] }, null]).items[0]?.code).toBe('29046')
  })

  it('reads a label excerpt, an NPI, and a capability statement', () => {
    expect(
      parseLabel({
        results: [{ openfda: { brand_name: ['Example'], generic_name: ['LISINOPRIL'] }, indications_and_usage: ['<p>For pressure.</p>'], warnings: ['Review the label.'] }],
      }),
    ).toMatchObject({ brand: 'Example', indications: 'For pressure.' })
    expect(
      parseNpi({
        results: [{ enumeration_type: 'NPI-2', basic: { organization_name: 'Demo Practice' }, taxonomies: [{ desc: 'Clinic', primary: true }], addresses: [{ city: 'Austin', state: 'TX', address_purpose: 'LOCATION' }] }],
      })?.name,
    ).toBe('Demo Practice')
    const capability = parseCapability({
      resourceType: 'CapabilityStatement',
      fhirVersion: '4.0.1',
      rest: [{ resource: [{ type: 'Patient' }, { type: 'DocumentReference' }, { type: 'Task' }] }],
    })
    expect(capability?.present).toContain('Patient')
    expect(capability?.missing).toContain('Provenance')
  })
})

describe('MEDI-SYNC API', () => {
  it('reports Hugging Face as the explanation model without exposing a token', async () => {
    const health = await handleApi('GET', '/api/health', new URLSearchParams(), undefined, { HF_TOKEN: 'hf_secret' })
    expect(health.status).toBe(200)
    expect(health.body).toMatchObject({ provider: 'huggingface', model: DEFAULT_MODEL, configured: true, task: 'route-explanation' })
    expect(JSON.stringify(health.body)).not.toContain('hf_secret')
  })

  it('refuses to send free text or an unknown profile to Hugging Face', async () => {
    let called = false
    const fetchImpl: typeof fetch = async () => {
      called = true
      return jsonResponse({})
    }
    const unknown = await handleApi('POST', '/api/explain', new URLSearchParams(), { profile: 'Real patient Jane', alternate: 'None', threshold: 0.8 }, { HF_TOKEN: 'hf_test' }, fetchImpl)
    expect(unknown.status).toBe(400)
    expect(called).toBe(false)

    const missing = await handleApi('POST', '/api/explain', new URLSearchParams(), { profile: 'Aligned', alternate: 'None', threshold: 0.8, note: 'patient Jane Doe' }, {}, fetchImpl)
    expect(missing.status).toBe(503)
    expect(called).toBe(false)
  })

  it('asks Hugging Face to rewrite only the precomputed route', async () => {
    let captured = ''
    let authorization = ''
    const fetchImpl: typeof fetch = async (_input, init) => {
      captured = String(init?.body ?? '')
      authorization = new Headers(init?.headers).get('authorization') ?? ''
      return jsonResponse({ choices: [{ message: { content: 'A person still has to confirm this synthetic route.' } }] })
    }
    const result = await handleApi(
      'POST',
      '/api/explain',
      new URLSearchParams(),
      { profile: 'Trusted conflict', alternate: 'None', threshold: 0.8, patient: 'Jane Doe', note: 'discharged yesterday' },
      { HF_TOKEN: 'hf_test_token' },
      fetchImpl,
    )
    expect(result.status).toBe(200)
    expect(result.body.explanation).toMatch(/person still has to confirm/)
    expect(result.body.route).toBe('Manual review')
    expect(authorization).toBe('Bearer hf_test_token')
    expect(captured).toContain('Trusted conflict')
    expect(captured).toContain('Precomputed route')
    expect(captured).not.toContain('Jane')
    expect(captured).not.toContain('yesterday')
  })

  it('does not call a sandbox that is not on the allowlist', async () => {
    let called = false
    const fetchImpl: typeof fetch = async () => {
      called = true
      return jsonResponse({})
    }
    const result = await handleApi('GET', '/api/fhir/capability', new URLSearchParams('sandbox=https://evil.example'), undefined, {}, fetchImpl)
    expect(result.status).toBe(400)
    expect(called).toBe(false)
  })

  it('falls back from a missing RxCUI label to the ingredient name', async () => {
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input)
      if (url.includes('/properties.json')) return jsonResponse({ properties: { rxcui: '29046', name: 'lisinopril', synonym: '', tty: 'IN' } })
      if (url.includes('openfda.rxcui')) return jsonResponse({ error: { code: 'NOT_FOUND' } }, 404)
      if (url.includes('generic_name.exact')) {
        return jsonResponse({ results: [{ openfda: { generic_name: ['LISINOPRIL'], brand_name: ['Example'] }, indications_and_usage: ['For pressure.'], warnings: ['See the label.'] }] })
      }
      return jsonResponse({}, 500)
    }
    const result = await handleApi('GET', '/api/label', new URLSearchParams('rxcui=29046'), undefined, {}, fetchImpl)
    expect(result.status).toBe(200)
    expect(result.body).toMatchObject({ found: true, generic: 'LISINOPRIL', name: 'lisinopril' })
  })

  it('keeps the RxNorm name when OpenFDA does not respond', async () => {
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input)
      if (url.includes('/properties.json')) return jsonResponse({ properties: { rxcui: '314076', name: 'lisinopril 10 MG Oral Tablet', synonym: '', tty: 'SCD' } })
      throw new Error('down')
    }
    const result = await handleApi('GET', '/api/label', new URLSearchParams('rxcui=314076'), undefined, {}, fetchImpl)
    expect(result.status).toBe(200)
    expect(result.body).toMatchObject({ found: false, name: 'lisinopril 10 MG Oral Tablet', tty: 'SCD' })
    expect(result.body.labelError).toMatch(/did not respond/)
  })

  it('rejects a non-numeric RxCUI before calling RxNorm', async () => {
    let called = false
    const fetchImpl: typeof fetch = async () => {
      called = true
      return jsonResponse({})
    }
    const result = await handleApi('GET', '/api/rxnorm', new URLSearchParams('rxcui=lisinopril'), undefined, {}, fetchImpl)
    expect(result.status).toBe(400)
    expect(called).toBe(false)
  })
})
