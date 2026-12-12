import { describe, expect, it } from 'vitest'
import { CARE_ROLES } from './model.ts'
import { CARE_PAGES, CARE_PAGE_ACCESS, canAssignCare, canRecordCare, canViewCarePage, carePageForRole } from './permissions.ts'

const expected = {
  'Demo operator': ['Dashboard', 'Resident profile', 'Daily observations', 'Care timeline', 'Care plans', 'Care coordination', 'Care network', 'Emergency summary', 'Reports', 'Sharing and audit', 'Exchange administration'],
  'Direct support professional': ['Dashboard', 'Resident profile', 'Daily observations', 'Care plans', 'Care coordination', 'Emergency summary'],
  'Residential manager': ['Dashboard', 'Resident profile', 'Daily observations', 'Care timeline', 'Care plans', 'Care coordination', 'Care network', 'Emergency summary', 'Reports', 'Sharing and audit'],
  'Care coordinator': ['Dashboard', 'Resident profile', 'Care timeline', 'Care plans', 'Care coordination', 'Care network', 'Emergency summary', 'Sharing and audit'],
  'Clinical reviewer': ['Dashboard', 'Resident profile', 'Daily observations', 'Care timeline', 'Care plans', 'Care coordination', 'Emergency summary'],
  'Family representative': ['Dashboard', 'Resident profile', 'Care plans', 'Care coordination', 'Care network'],
}
describe('role-specific workspace access', () => {
  it.each(CARE_ROLES)('%s has only its agreed pages and restricted requests fall back to the dashboard', role => {
    expect(CARE_PAGE_ACCESS[role]).toEqual(expected[role])
    for (const page of CARE_PAGES) {
      const allowed = (expected[role] as readonly string[]).includes(page)
      expect(canViewCarePage(role, page)).toBe(allowed)
      expect(carePageForRole(role, page)).toBe(allowed ? page : 'Dashboard')
    }
  })
  it('lets coordinators assign follow-up without observation-entry access', () => {
    expect(canAssignCare('Care coordinator')).toBe(true)
    expect(canRecordCare('Care coordinator')).toBe(false)
  })
  it('keeps family access read-only and exchange administration exclusive to demo operators', () => {
    expect(canAssignCare('Family representative')).toBe(false)
    expect(canRecordCare('Family representative')).toBe(false)
    expect(CARE_ROLES.filter(role => canViewCarePage(role, 'Exchange administration'))).toEqual(['Demo operator'])
  })
})
