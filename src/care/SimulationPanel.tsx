import { Badge } from '../components/ui.tsx'
import { SIMULATION_STEPS } from './simulation.ts'
import type { useSimulation } from './useSimulation.ts'
import type { CarePage } from './permissions.ts'

type Controls = ReturnType<typeof useSimulation>
export function SimulationPanel({ controls, onView, canView, onExit, follow, onFollow, canRun }: { controls: Controls; onView: (page: CarePage) => void; canView: (page: CarePage) => boolean; follow: boolean; onFollow: (value: boolean) => void; canRun: boolean; onExit: () => void }) {
  const { simulation: sim } = controls
  if (!controls.active || !sim) return <>{controls.error && <p className="note" role="alert">{controls.error}</p>}{controls.active && <button className="btn alt" onClick={onExit}>Exit simulation</button>}</>
  const current = SIMULATION_STEPS[Math.max(0, sim.step - 1)]
  return <section className="simulation-panel" aria-label="Simulation controls">
    <div className="spread"><div><span className="eyebrow">AFYA-SYNC LIVE SIMULATION</span><h2>{sim.status === 'complete' ? 'Care episode complete' : sim.step === 0 ? 'Starting Alex’s care journey' : current.title}</h2></div><Badge tone={sim.status === 'running' ? 'good' : 'neutral'}>{sim.status === 'running' ? 'Running' : sim.status === 'paused' ? 'Paused' : 'Complete'}</Badge></div>
    <p>Scripted activity across the care team. Simulation records are separate from your saved workspace.</p>
    <div className="simulation-progress" role="progressbar" aria-label="Simulation progress" aria-valuenow={sim.step} aria-valuemin={0} aria-valuemax={SIMULATION_STEPS.length}><span style={{ width: `${100 * sim.step / SIMULATION_STEPS.length}%` }} /></div>
    <div className="simulation-actions"><label className="simulation-follow"><input type="checkbox" checked={follow} onChange={event => onFollow(event.target.checked)} />Follow stages</label><span>Step {sim.step} of {SIMULATION_STEPS.length}</span>{sim.status === 'running' && <button className="btn alt" onClick={controls.pause}>Pause simulation</button>}{sim.status === 'paused' && <button className="btn" onClick={controls.resume}>Resume simulation</button>}{sim.status === 'complete' && canRun && <button className="btn" onClick={controls.start}>Run again</button>}<label>Playback speed<select aria-label="Playback speed" value={sim.speed} onChange={e => controls.speed(Number(e.target.value) as 1 | 2 | 4)}><option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option></select></label>{sim.step > 0 && canView(current.page) && <button className="btn alt" onClick={() => onView(current.page)}>View current stage</button>}<button className="btn alt" onClick={onExit}>Exit simulation</button></div>
    {controls.error && <p className="note" role="alert">{controls.error}</p>}
    <ol className="simulation-stages">{SIMULATION_STEPS.map((stage, i) => <li key={stage.title} className={i < sim.step ? 'done' : ''} aria-current={i === sim.step - 1 ? 'step' : undefined}><span>{i < sim.step ? '✓' : '○'}</span>{stage.title}</li>)}</ol>
    <div className="simulation-live" role="status" aria-live="polite">{sim.step > 0 ? <><strong>{current.role}</strong><p>{current.text}</p><small>{new Date(sim.events[sim.events.length - 1].at).toLocaleTimeString()} · Simulated event</small></> : 'The first event will appear shortly.'}</div>
  </section>
}
