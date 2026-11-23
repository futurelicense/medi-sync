export function usd(value: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value)
}

export function percent(value: number | null): string {
  if (value === null || Number.isNaN(value)) return 'N/A'
  return `${(100 * value).toFixed(1)}%`
}

export function when(value: string): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function statusTone(status: string): 'good' | 'warn' | 'neutral' {
  if (status === 'Confirmed' || status === 'Completed' || status === 'Enabled') return 'good'
  if (status === 'Link rejected' || status === 'Closed without write' || status === 'Outcome unknown') return 'neutral'
  return 'warn'
}
