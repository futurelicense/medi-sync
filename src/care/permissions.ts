import type { CareRole } from './model.ts'

export const CARE_PAGES = ['Dashboard', 'Resident profile', 'Daily observations', 'Care timeline', 'Care plans', 'Care coordination', 'Care network', 'Emergency summary', 'Reports', 'Sharing and audit', 'Exchange administration'] as const
export type CarePage = typeof CARE_PAGES[number]
export const CARE_PAGE_ICONS: Record<CarePage, string> = {
  Dashboard: 'overview', 'Resident profile': 'identity', 'Daily observations': 'task',
  'Care timeline': 'audit', 'Care plans': 'contract', 'Care coordination': 'sync',
  'Care network': 'gateway', 'Emergency summary': 'contract', Reports: 'outcomes',
  'Sharing and audit': 'audit', 'Exchange administration': 'data',
}

export const CARE_PAGE_ACCESS: Record<CareRole, readonly CarePage[]> = {
  'Demo operator': CARE_PAGES,
  'Direct support professional': ['Dashboard', 'Resident profile', 'Daily observations', 'Care plans', 'Care coordination', 'Emergency summary'],
  'Residential manager': ['Dashboard', 'Resident profile', 'Daily observations', 'Care timeline', 'Care plans', 'Care coordination', 'Care network', 'Emergency summary', 'Reports', 'Sharing and audit'],
  'Care coordinator': ['Dashboard', 'Resident profile', 'Care timeline', 'Care plans', 'Care coordination', 'Care network', 'Emergency summary', 'Sharing and audit'],
  'Clinical reviewer': ['Dashboard', 'Resident profile', 'Daily observations', 'Care timeline', 'Care plans', 'Care coordination', 'Emergency summary'],
  'Family representative': ['Dashboard', 'Resident profile', 'Care plans', 'Care coordination', 'Care network'],
}

export const canViewCarePage = (role: CareRole, page: CarePage) => CARE_PAGE_ACCESS[role]?.includes(page) ?? false
export const carePageForRole = (role: CareRole, requested: CarePage): CarePage => canViewCarePage(role, requested) ? requested : 'Dashboard'
export const canRecordCare = (role: CareRole) => canViewCarePage(role, 'Daily observations') && role !== 'Family representative'
export const canAssignCare = (role: CareRole) => canViewCarePage(role, 'Care coordination') && role !== 'Family representative'
export const canManageCare = (role: CareRole) => ['Demo operator', 'Residential manager', 'Care coordinator'].includes(role)
export const canReviewCare = (role: CareRole) => canManageCare(role) || role === 'Clinical reviewer'
