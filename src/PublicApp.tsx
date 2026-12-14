import { useEffect, useState, type FormEvent } from 'react'
import { CareApp } from './care/CareApp.tsx'
import { Icon, Mark } from './components/Icon.tsx'
import { CARE_ROLES as ROLES, type CareRole as Role } from './care/model.ts'


const steps = [
  { icon: 'identity', title: 'Start with the person', text: 'Bring communication preferences, routines, support needs, and relevant clinical context into a resident profile.' },
  { icon: 'reconcile', title: 'Connect everyday observations', text: 'Record changes in wellbeing, meals, readings, and daily routines so the next reviewer can see the context.' },
  { icon: 'sync', title: 'Close the loop', text: 'Assign concerns to a responsible team, acknowledge the review, and record follow-up outcomes.' },
]

function Brand() {
  return <a className="public-brand" href="#/"><Mark /><span>Afya-Sync<span>Connected care. Shared context.</span></span></a>
}

function Landing() {
  return <div className="public-site">
    <a className="skip" href="#public-main">Skip to content</a>
    <header className="public-header"><Brand /><nav aria-label="Main navigation"><a href="#how-it-works">How it works</a><a href="#for-teams">For care teams</a><a className="public-button small" href="#/login">Log in</a></nav></header>
    <main id="public-main" className="public-main">
      <section className="landing-hero">
        <div className="landing-intro"><span className="eyebrow">PERSON-CENTERED CARE</span><h1>From fragmented care to connected support.</h1><p>Afya-Sync brings residential observations, care plans, and follow-up together around the person—connecting the context held by care teams, support services, and family.</p><div className="public-actions"><a className="public-button" href="#/simulation">Run Simulation</a><a className="public-text-link" href="#/login">Explore the workspace</a><a className="public-text-link" href="#how-it-works">See how it works</a></div><p className="hero-caption">Built around care teams. Reviewed by people.</p></div>
        <div className="handoff-preview" aria-label="Illustrative residential coordination preview"><div className="preview-top"><span><Icon name="task" /> Alex’s care overview</span><span className="preview-demo">SYNTHETIC DEMO</span></div><div className="preview-patient"><div className="patient-avatar"><Icon name="identity" size={28} /></div><div><strong>One person. A connected care team.</strong><span>Residential support · Wider care network</span></div></div><div className="journey-line"><span>Group home</span><span className="journey-connector" /><Mark /><span className="journey-connector" /><span>Care network</span></div><ul className="preview-checklist"><li><span className="check-circle">✓</span><div><strong>Resident context available</strong><span>Communication, routines, and support needs</span></div><span className="preview-tag">Available</span></li><li><span className="check-circle">✓</span><div><strong>Daily observation recorded</strong><span>Behavioral change captured with context</span></div><span className="preview-tag">Recorded</span></li><li><span className="pending-circle"><Icon name="task" size={16} /></span><div><strong>Concern assigned for review</strong><span>Clear ownership and follow-up</span></div><span className="preview-tag pending">Next step</span></li></ul><div className="preview-bottom"><Icon name="audit" size={17} /><span>Every decision has a traceable history.</span></div></div>
      </section>
      <section className="principles" aria-label="Platform principles"><span><Icon name="contract" /> Residential and clinical context</span><span><Icon name="identity" /> Person-centered coordination</span><span><Icon name="audit" /> Traceable decisions</span></section>
      <section className="landing-section" id="how-it-works"><div className="section-heading"><span className="eyebrow">FROM OBSERVATION TO FOLLOW-UP</span><h2>Information moves.<br />Responsibility stays clear.</h2><p>From a change noticed at home to a documented follow-up, Afya-Sync helps teams preserve context, assign responsibility, and track the next step.</p></div><div className="feature-grid">{steps.map(step => <article key={step.title}><span className="feature-icon"><Icon name={step.icon} size={25} /></span><h3>{step.title}</h3><p>{step.text}</p></article>)}</div></section>
      <section className="teams-section" id="for-teams"><div><span className="eyebrow">SHARED WORK. DEFINED ROLES.</span><h2>A shared view around the person.</h2><p>Residential staff contribute daily observations. Clinicians bring treatment context. Pharmacy, behavioral health, Medicaid, and authorized representatives each hold part of the care story.</p><a className="public-button" href="#/login">Find your role in the demo</a></div><div className="team-note"><Icon name="audit" size={30} /><h3>People make the decisions.</h3><p>Keep observations and sources visible, record review decisions, and follow responsibility through to completion.</p><span>Frontend demo · Local storage · Synthetic records</span></div></section>
    </main><footer className="public-footer"><Brand /><p>Connected support around everyday life.</p><a href="#/login">Open demo workspace</a></footer>
  </div>
}

function Login({ onEnter }: { onEnter: (role: Role) => void }) {
  const [role, selectRole] = useState<Role>('Demo operator')
  function submit(event: FormEvent) { event.preventDefault(); onEnter(role) }
  return <div className="public-site login-page"><header className="public-header"><Brand /><a className="public-text-link" href="#/">Back to home</a></header><main className="login-main"><section className="login-story"><span className="eyebrow">THE NEXT STEP IN CONNECTED CARE</span><h1>Connected context.<br />A shared next step.</h1><p>Bring residential observations, care context, and follow-up together around the person.</p><div className="login-story-detail"><Icon name="sync" size={28} /><span>From daily observations<br /><strong>to coordinated follow-up.</strong></span></div></section><section className="login-card" aria-labelledby="login-title"><span className="login-symbol"><Mark /></span><span className="eyebrow">Afya-Sync WORKSPACE</span><h2 id="login-title">Welcome to Afya-Sync</h2><p>Choose a role to explore Alex’s residential care demo.</p><form onSubmit={submit}><label htmlFor="demo-role">Your demo role<select id="demo-role" value={role} onChange={event => selectRole(event.target.value as Role)}>{ROLES.map(item => <option key={item}>{item}</option>)}</select></label><p className="role-hint">{role === 'Demo operator' ? 'Explore the resident workspace and retained exchange administration tools.' : `Explore the views and actions available to the ${role.toLowerCase()}.`}</p><button className="public-button" type="submit">Enter demo workspace</button></form><div className="login-disclosure"><Icon name="contract" size={20} /><p><strong>This is demo access.</strong> No account or password is required. Records are synthetic and saved in this browser. Account authentication is not connected.</p></div><a className="public-text-link" href="#/">Learn how Afya-Sync works</a></section></main><footer className="login-footer">Synthetic records only. All changes stay in this browser.</footer></div>
}

export function PublicApp() {
  const [hash, setHash] = useState(window.location.hash || '#/')
  const [entered, setEntered] = useState(false)
  const [activeRole, setActiveRole] = useState<Role>('Demo operator')
  useEffect(() => {
    const update = () => {
      const next = window.location.hash || '#/'
      // In-page anchors (including skip links) must preserve the current route.
      if (next.startsWith('#/')) { setHash(next); window.scrollTo(0, 0) }
      else setHash(current => {
        if (current === '#/workspace' || current === '#/simulation') window.history.replaceState(null, '', current)
        return current
      })
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  const simulationRoute = hash === '#/simulation'
  const inWorkspace = simulationRoute || hash === '#/workspace' && entered
  const login = hash === '#/login' || (hash === '#/workspace' && !entered)
  useEffect(() => {
    if (!inWorkspace) document.title = login ? 'Afya-Sync · Demo login' : 'Afya-Sync · Connected care, shared context'
  }, [inWorkspace, login])
  if (inWorkspace) return <CareApp initialRole={simulationRoute ? 'Demo operator' : activeRole} startSimulation={simulationRoute} onSimulationExit={() => { setEntered(true); setHash('#/workspace'); window.history.replaceState(null, '', '#/workspace') }} onExit={() => { setEntered(false); window.location.hash = '/login' }} />
  if (login) return <Login onEnter={role => { setActiveRole(role); setEntered(true); window.location.hash = '/workspace' }} />
  return <Landing />
}
