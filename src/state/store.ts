import { useSyncExternalStore } from 'react'
import { DEFAULT_ECONOMICS, isEconomics, parseEconomics, type EconomicsInput } from '../domain/economics.ts'
import { AUTHORIZED_ROUTE, WORKED_IDS } from '../domain/fixtures.ts'
import { canAct, canView, type Fields, type Outcome, type Role, type ViewName, type Workspace } from '../domain/types.ts'
import {
  assignTask,
  completeTask,
  confirmDelivery,
  decideIdentity,
  decideReconciliation,
  isWorkspace,
  pauseInterface,
  receive,
  resetWorkspace,
  seed,
  sendDelivery,
} from '../domain/workflow.ts'

const STORAGE_KEY = 'medi-sync-workspace-v1'

export type UiState = {
  page: ViewName
  role: Role
  notice: string
  saveCount: number
  economics: EconomicsInput
}

function loadSaved(): { workspace: Workspace; economics: EconomicsInput } {
  const empty = { workspace: seed(), economics: { ...DEFAULT_ECONOMICS } }
  if (typeof localStorage === 'undefined') return empty
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return empty
    const record = parsed as { workspace?: unknown; economics?: unknown }
    return {
      workspace: isWorkspace(record.workspace) ? record.workspace : seed(),
      economics: isEconomics(record.economics) ? record.economics : { ...DEFAULT_ECONOMICS },
    }
  } catch {
    return empty
  }
}

const loaded = loadSaved()
let workspace = loaded.workspace
let ui: UiState = {
  page: 'Overview',
  role: 'Demo operator',
  notice: '',
  saveCount: 0,
  economics: loaded.economics,
}

const listeners = new Set<() => void>()
const now = () => new Date().toISOString()

function emit() {
  listeners.forEach((listener) => listener())
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ workspace, economics: ui.economics }))
  } catch {
    ui = { ...ui, notice: 'This browser could not store the workspace. The latest change is still on screen.' }
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function run(outcome: Outcome) {
  if (outcome.saved) {
    workspace = outcome.workspace
    ui = { ...ui, notice: outcome.message, saveCount: ui.saveCount + 1 }
    persist()
  } else {
    ui = { ...ui, notice: outcome.message }
  }
  emit()
}

export function getWorkspace(): Workspace {
  return workspace
}

export function getUi(): UiState {
  return ui
}

export function useWorkspace(): Workspace {
  return useSyncExternalStore(subscribe, getWorkspace, getWorkspace)
}

export function useUi(): UiState {
  return useSyncExternalStore(subscribe, getUi, getUi)
}

export function setRole(role: Role) {
  ui = { ...ui, role, page: 'Overview', notice: '' }
  emit()
}

export function openView(page: ViewName) {
  if (!canView(ui.role, page)) return
  ui = { ...ui, page, notice: '' }
  emit()
}

export function loadHandoff() {
  if (!canAct(ui.role, 'Integration lead')) {
    ui = { ...ui, notice: 'This role cannot receive exchange events.' }
    emit()
    return
  }
  let next = workspace
  let added = 0
  for (const id of WORKED_IDS) {
    const outcome = receive(next, ui.role, id, AUTHORIZED_ROUTE, now)
    if (!outcome.saved) {
      ui = { ...ui, notice: outcome.message }
      emit()
      return
    }
    next = outcome.workspace
    if (outcome.message === 'Source event accepted') added += 1
  }
  workspace = next
  ui = {
    ...ui,
    notice: added ? 'Worked handoff and identity exception fixtures loaded.' : 'Those fixtures are already in the register.',
    saveCount: ui.saveCount + 1,
  }
  persist()
  emit()
}

export function submitReceive(fields: Fields) {
  run(receive(workspace, ui.role, fields.id, fields.route, now))
}

export function submitIdentity(fields: Fields) {
  run(decideIdentity(workspace, ui.role, fields, now))
}

export function submitReconciliation(fields: Fields) {
  run(decideReconciliation(workspace, ui.role, fields, now))
}

export function submitSend(fields: Fields) {
  run(sendDelivery(workspace, ui.role, fields, now))
}

export function submitConfirm(fields: Fields) {
  run(confirmDelivery(workspace, ui.role, fields, now))
}

export function submitTask(fields: Fields) {
  run(assignTask(workspace, ui.role, fields, now))
}

export function submitComplete(fields: Fields) {
  run(completeTask(workspace, ui.role, fields, now))
}

export function togglePause() {
  run(pauseInterface(workspace, ui.role, now))
}

export function resetDemo() {
  run(resetWorkspace(ui.role, now))
}

export function saveEconomics(fields: Fields) {
  const next = parseEconomics(fields)
  if (!next) {
    ui = { ...ui, notice: 'Enter economics assumptions between 0 and 1,000,000.' }
    emit()
    return
  }
  ui = { ...ui, economics: next, notice: 'Pilot economics recalculated.' }
  persist()
  emit()
}
