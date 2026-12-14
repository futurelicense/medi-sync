import { useEffect, useRef, useState } from 'react'
import type { CareData } from './model.ts'
import { advanceSimulation, createSimulation, loadSimulation, SIMULATION_KEY, type Simulation } from './simulation.ts'

export function useSimulation(source: CareData, startOnOpen: boolean) {
  const [active, setActive] = useState(startOnOpen)
  const [simulation, setSimulation] = useState<Simulation | null>(() => startOnOpen ? loadSimulation() || createSimulation(source, crypto.randomUUID()) : loadSimulation())
  const [error, setError] = useState('')
  const [initialSnapshot] = useState(() => { try { return localStorage.getItem(SIMULATION_KEY) } catch { return null } })
  const savedSnapshot = useRef(initialSnapshot)
  const current = useRef(simulation)
  current.current = simulation
  function persist(next: Simulation): boolean {
    try {
      if (localStorage.getItem(SIMULATION_KEY) !== savedSnapshot.current) {
        const latest = loadSimulation(); current.current = latest; setSimulation(latest)
        savedSnapshot.current = localStorage.getItem(SIMULATION_KEY)
        setError('Simulation changed in another tab. Review the latest saved scenario before resuming.'); return false
      }
      const raw = JSON.stringify(next)
      localStorage.setItem(SIMULATION_KEY, raw)
      savedSnapshot.current = raw
      current.current = next; setSimulation(next); setError(''); return true
    } catch {
      setError('Simulation paused: browser storage could not save the next event. Free storage space and resume to retry.')
      if (current.current) { const paused = { ...current.current, status: current.current.status === 'complete' ? 'complete' as const : 'paused' as const }; current.current = paused; setSimulation(paused) }
      return false
    }
  }
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.storageArea !== localStorage || (event.key !== SIMULATION_KEY && event.key !== null)) return
      const latest = loadSimulation(); current.current = latest; setSimulation(latest)
      savedSnapshot.current = event.newValue
      setError('Simulation updated in another tab. Playback is paused here to avoid duplicate events.')
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  useEffect(() => {
    if (!active || simulation?.status !== 'running') return
    const timer = window.setTimeout(() => {
      const previous = current.current
      if (!previous || previous.status !== 'running') return
      try { persist(advanceSimulation(previous, new Date().toISOString())) }
      catch { setError('Simulation paused because the scenario could not advance. Run again to start a fresh scenario.'); setSimulation({ ...previous, status: 'paused' }) }
    }, 3200 / simulation.speed)
    return () => window.clearTimeout(timer)
  }, [active, simulation])
  return {
    active, simulation, error,
    start() { if (persist(createSimulation(source, crypto.randomUUID()))) setActive(true) },
    restore() { if (simulation) { setActive(true); if (simulation.status !== 'complete') persist({ ...simulation, status: 'paused' }) } },
    pause() { if (current.current && current.current.status === 'running') persist({ ...current.current, status: 'paused' }) },
    resume() { if (current.current && current.current.status === 'paused') persist({ ...current.current, status: 'running' }) },
    speed(speed: 1 | 2 | 4) { if (current.current) persist({ ...current.current, speed }) },
    exit() { if (current.current?.status === 'running') persist({ ...current.current, status: 'paused' }); setActive(false) },
  }
}
