import type { ReactNode } from 'react'

const PATHS: Record<string, string> = {
  overview: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z',
  gateway: 'M4 7h16M4 12h16M4 17h10',
  identity: 'M12 12a3.2 3.2 0 1 0-3.2-3.2A3.2 3.2 0 0 0 12 12zm-6.5 8a6.5 6.5 0 0 1 13 0',
  reconcile: 'M8 4h8l4 6-4 6H8L4 10z',
  sync: 'M20 12a8 8 0 0 1-13.6 5.8M4 12A8 8 0 0 1 17.6 6.2M4 16v4h4M20 8V4h-4',
  task: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  outcomes: 'M4 19V5M4 19h16M8 15l3-4 3 2 4-6',
  contract: 'M7 3h8l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm8 1v4h4',
  audit: 'M8 7h8M8 11h8M8 15h5M6 3h12a1 1 0 0 1 1 1v16l-3-2-3 2-3-2-3 2V4a1 1 0 0 1 1-1z',
  lab: 'M9 3h6M10 3v6L5.2 19a2 2 0 0 0 1.8 3h10a2 2 0 0 0 1.8-3L14 9V3',
  data: 'M12 4c4.4 0 8 1.2 8 2.8S16.4 9.6 12 9.6 4 8.4 4 6.8 7.6 4 12 4zM4 6.8v4.4c0 1.6 3.6 2.8 8 2.8s8-1.2 8-2.8V6.8M4 11.2v4.4C4 17.2 7.6 18.4 12 18.4s8-1.2 8-2.8v-4.4',
  menu: 'M4 7h16M4 12h16M4 17h16',
}

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name] ?? PATHS.overview} />
    </svg>
  )
}

export function Mark(): ReactNode {
  return (
    <span className="logo" aria-hidden="true">
      +
    </span>
  )
}
