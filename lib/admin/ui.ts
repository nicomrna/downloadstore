/** Clases Tailwind compartidas por el panel de administración. */
export const ui = {
  card: 'rounded-2xl border border-slate-800 bg-slate-900 p-5',
  label: 'mb-1 block text-xs font-medium text-slate-400',
  input:
    'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40',
  btn: 'inline-flex items-center justify-center rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400',
  btnGhost:
    'inline-flex items-center justify-center rounded-lg bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:bg-slate-700',
  btnDanger:
    'inline-flex items-center justify-center rounded-lg bg-red-500/15 px-3 py-1.5 text-sm font-medium text-red-300 transition hover:bg-red-500/25',
  th: 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-400',
  td: 'px-3 py-2 text-sm text-slate-200',
  h1: 'text-2xl font-bold text-slate-100',
  h2: 'mb-3 text-lg font-semibold text-slate-100',
} as const

export const priceFormatter = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 2,
})

export const dateTimeFormatter = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Argentina/Buenos_Aires',
})
