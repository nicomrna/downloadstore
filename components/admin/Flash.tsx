export default function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (!ok && !error) return null

  return (
    <p
      role={error ? 'alert' : 'status'}
      className={`mb-5 rounded-lg px-4 py-3 text-sm ${
        error
          ? 'bg-red-500/10 text-red-300 ring-1 ring-red-500/30'
          : 'bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/30'
      }`}
    >
      {error ?? ok}
    </p>
  )
}
