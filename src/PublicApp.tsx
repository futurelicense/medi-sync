import { useEffect, useState, type FormEvent } from 'react'
import { App } from './App.tsx'
import { Icon, Mark } from './components/Icon.tsx'
import { ROLES, type Role } from './domain/types.ts'
import { setRole } from './state/store.ts'

const steps = [
  { icon: 'identity', title: 'Match the right person', text: 'Review patient identity and resolve conflicting identifiers before a handoff moves forward.' },
  { icon: 'reconcile', title: 'Reconcile the details', text: 'Compare medication changes side by side. Keep both values visible while a clinical reviewer decides.' },
  { icon: 'sync', title: 'Close the loop', text: 'Track delivery, confirm that the receiving team can use the record, and assign the next follow-up.' },
]

function Brand() {
  return <a className="public-brand" href="#/"><Mark /><span>MEDI-SYNC<span>Connected care. Clear handoffs.</span></span></a>
}

function Landing() {
  return <div className="public-site">
    <a className="skip" href="#public-main">Skip to content</a>
    <header className="public-header"><Brand /><nav aria-label="Main navigation"><a href="#how-it-works">How it works</a><a href="#for-teams">For care teams</a><a className="public-button small" href="#/login">Log in</a></nav></header>
    <main id="public-main" className="public-main">
      <section className="landing-hero">
        <div className="landing-intro"><span className="eyebrow">FROM DISCHARGE TO FOLLOW-UP</span><h1>The next chapter of care starts with a clear handoff.</h1><p>Medi Sync brings hospital discharge information, patient identity review, medication reconciliation, and primary care follow-up into one shared workflow.</p><div className="public-actions"><a className="public-button" href="#/login">Explore the demo</a><a className="public-text-link" href="#how-it-works">See how it works</a></div><p className="hero-caption">Built around care teams. Reviewed by people.</p></div>
        <div className="handoff-preview" aria-label="Illustrative discharge handoff preview"><div className="preview-top"><span><Icon name="task" /> Handoff overview</span><span className="preview-demo">SYNTHETIC DEMO</span></div><div className="preview-patient"><div className="patient-avatar"><Icon name="identity" size={28} /></div><div><strong>One patient. A connected journey.</strong><span>Hospital discharge · Primary care</span></div></div><div className="journey-line"><span>Hospital team</span><span className="journey-connector" /><Mark /><span className="journey-connector" /><span>Primary care</span></div><ul className="preview-checklist"><li><span className="check-circle">✓</span><div><strong>Patient identity reviewed</strong><span>The right record for the right person</span></div><span className="preview-tag">Verified</span></li><li><span className="check-circle">✓</span><div><strong>Medication changes reconciled</strong><span>A clinical decision at every discrepancy</span></div><span className="preview-tag">Reviewed</span></li><li><span className="pending-circle"><Icon name="task" size={16} /></span><div><strong>Receiving team confirmation</strong><span>Know when the handoff is usable</span></div><span className="preview-tag pending">Next step</span></li></ul><div className="preview-bottom"><Icon name="audit" size={17} /><span>Every decision has a traceable history.</span></div></div>
      </section>
      <section className="principles" aria-label="Platform principles"><span><Icon name="contract" /> Structured discharge information</span><span><Icon name="identity" /> Role-based review</span><span><Icon name="audit" /> Traceable decisions</span></section>
      <section className="landing-section" id="how-it-works"><div className="section-heading"><span className="eyebrow">A CLEAR PATH FOR EVERY HANDOFF</span><h2>Information moves.<br />Responsibility stays clear.</h2><p>From a discharge event to a confirmed receipt, Medi Sync gives each team a place to review, act, and see what comes next.</p></div><div className="feature-grid">{steps.map(step => <article key={step.title}><span className="feature-icon"><Icon name={step.icon} size={25} /></span><h3>{step.title}</h3><p>{step.text}</p></article>)}</div></section>
      <section className="teams-section" id="for-teams"><div><span className="eyebrow">SHARED WORK. DEFINED ROLES.</span><h2>A workspace for both sides of the handoff.</h2><p>Integration leads manage exchange. Data stewards review identity. Clinical reviewers resolve discrepancies. Receiving teams confirm receipts and coordinate follow-up.</p><a className="public-button" href="#/login">Find your role in the demo</a></div><div className="team-note"><Icon name="audit" size={30} /><h3>Human review at every write.</h3><p>Keep the source and receiving values in view, record decisions, and follow the audit trail across the handoff.</p><span>Demo environment · Synthetic records only</span></div></section>
    </main><footer className="public-footer"><Brand /><p>A clearer connection between hospital and home.</p><a href="#/login">Open demo workspace</a></footer>
  </div>
}

function Login({ onEnter }: { onEnter: (role: Role) => void }) {
  const [role, selectRole] = useState<Role>('Demo operator')
  function submit(event: FormEvent) { event.preventDefault(); onEnter(role) }
  return <div className="public-site login-page"><header className="public-header"><Brand /><a className="public-text-link" href="#/">Back to home</a></header><main className="login-main"><section className="login-story"><span className="eyebrow">THE NEXT STEP IN CONNECTED CARE</span><h1>A clearer handoff.<br />A shared next step.</h1><p>Bring every review, decision, and follow-up together in your Medi Sync workspace.</p><div className="login-story-detail"><Icon name="sync" size={28} /><span>From hospital discharge<br /><strong>to primary care follow-up.</strong></span></div></section><section className="login-card" aria-labelledby="login-title"><span className="login-symbol"><Mark /></span><span className="eyebrow">MEDI-SYNC WORKSPACE</span><h2 id="login-title">Welcome to Medi Sync</h2><p>Choose a role to explore the discharge handoff demo.</p><form onSubmit={submit}><label htmlFor="demo-role">Your demo role<select id="demo-role" value={role} onChange={event => selectRole(event.target.value as Role)}>{ROLES.map(item => <option key={item}>{item}</option>)}</select></label><p className="role-hint">{role === 'Demo operator' ? 'Explore every page and try the complete handoff workflow.' : `Explore the views and actions available to the ${role.toLowerCase()}.`}</p><button className="public-button" type="submit">Enter demo workspace</button></form><div className="login-disclosure"><Icon name="contract" size={20} /><p><strong>This is demo access.</strong> No account or password is required. Records are synthetic and saved in this browser. Account authentication is not connected.</p></div><a className="public-text-link" href="#/">Learn how Medi Sync works</a></section></main><footer className="login-footer">Synthetic records only. This workspace does not write to a patient chart.</footer></div>
}

export function PublicApp() {
  const [hash, setHash] = useState(window.location.hash || '#/')
  const [entered, setEntered] = useState(false)
  useEffect(() => {
    const update = () => { setHash(window.location.hash || '#/'); if (window.location.hash.startsWith('#/')) window.scrollTo(0, 0) }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  const inWorkspace = hash === '#/workspace' && entered
  const login = hash === '#/login' || (hash === '#/workspace' && !entered)
  useEffect(() => {
    if (!inWorkspace) document.title = login ? 'MEDI-SYNC · Demo login' : 'MEDI-SYNC · Connected care, clear handoffs'
  }, [inWorkspace, login])
  if (inWorkspace) return <App onExit={() => { setEntered(false); window.location.hash = '/login' }} />
  if (login) return <Login onEnter={role => { setRole(role); setEntered(true); window.location.hash = '/workspace' }} />
  return <Landing />
}
