import Flash from '@/components/admin/Flash'
import { requireAdmin } from '@/lib/admin/auth'
import { fetchCodeStatRows } from '@/lib/admin/data'
import { dateTimeFormatter, ui } from '@/lib/admin/ui'
import { createAdminClient } from '@/lib/supabase/admin'
import { addCodes, deleteCode } from '../../actions'

export const dynamic = 'force-dynamic'

type RecentCode = {
  id: string
  code: string
  is_free: boolean
  status: string
  expires_at: string | null
  created_at: string
  apps: { name: string } | { name: string }[] | null
}

type Stats = {
  paidAvailable: number
  paidUsed: number
  freeAvailable: number
  freeClaimed: number
  freeExpired: number
}

const emptyStats = (): Stats => ({
  paidAvailable: 0,
  paidUsed: 0,
  freeAvailable: 0,
  freeClaimed: 0,
  freeExpired: 0,
})

function appName(apps: RecentCode['apps']): string {
  if (!apps) return '—'
  return Array.isArray(apps) ? (apps[0]?.name ?? '—') : apps.name
}

export default async function AdminCodesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  await requireAdmin()
  const { ok, error } = await searchParams

  const admin = createAdminClient()
  const [appsRes, statRows, recentRes] = await Promise.all([
    admin.from('apps').select('id, name').order('name', { ascending: true }),
    fetchCodeStatRows(),
    admin
      .from('codes')
      .select('id, code, is_free, status, expires_at, created_at, apps(name)')
      .order('created_at', { ascending: false })
      .limit(50),
  ])

  const apps = (appsRes.data ?? []) as { id: string; name: string }[]
  const recent = (recentRes.data ?? []) as unknown as RecentCode[]

  const now = Date.now()
  const statsByApp = new Map<string, Stats>()
  for (const row of statRows) {
    const s = statsByApp.get(row.app_id) ?? emptyStats()
    const expired = row.expires_at !== null && new Date(row.expires_at).getTime() <= now

    if (!row.is_free) {
      if (row.status === 'available') s.paidAvailable++
      else s.paidUsed++
    } else if (row.status === 'available') {
      if (expired) s.freeExpired++
      else s.freeAvailable++
    } else {
      s.freeClaimed++
    }
    statsByApp.set(row.app_id, s)
  }

  return (
    <div className="space-y-8">
      <h1 className={ui.h1}>Códigos</h1>
      <Flash ok={ok} error={error} />

      <section className={ui.card}>
        <h2 className={ui.h2}>Cargar códigos en lote</h2>

        {apps.length === 0 ? (
          <p className="text-sm text-slate-400">Primero creá una aplicación.</p>
        ) : (
          <form action={addCodes} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className={ui.label}>Aplicación</label>
                <select name="app_id" required className={ui.input} defaultValue="">
                  <option value="" disabled>
                    Elegí una…
                  </option>
                  {apps.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={ui.label}>Tipo</label>
                <select name="type" className={ui.input} defaultValue="paid">
                  <option value="paid">Pago (se vende)</option>
                  <option value="free">Gratuito (por tiempo limitado)</option>
                </select>
              </div>
              <div>
                <label className={ui.label}>Vence (solo gratuitos, hora de Argentina)</label>
                <input type="datetime-local" name="expires_at" className={ui.input} />
              </div>
            </div>

            <div>
              <label className={ui.label}>
                Códigos (uno por línea; también se aceptan comas o espacios). Máx. 5000.
              </label>
              <textarea
                name="codes"
                rows={8}
                required
                placeholder={'ABCD-1234\nEFGH-5678'}
                className={`${ui.input} font-mono`}
              />
            </div>

            <button type="submit" className={ui.btn}>
              Cargar códigos
            </button>
          </form>
        )}
      </section>

      <section className={ui.card}>
        <h2 className={ui.h2}>Disponibles y no disponibles por aplicación</h2>
        <p className="mb-3 text-xs text-slate-500">
          No disponible = vendido, reservado, reclamado o gratuito vencido. Cada línea cargada
          cuenta como 1 unidad, aunque el código se repita.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr className="border-b border-slate-800">
                <th className={ui.th}>Aplicación</th>
                <th className={ui.th}>Pagos disponibles</th>
                <th className={ui.th}>Pagos no disponibles</th>
                <th className={ui.th}>Gratis disponibles</th>
                <th className={ui.th}>Gratis no disponibles</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {apps.map((app) => {
                const s = statsByApp.get(app.id) ?? emptyStats()
                return (
                  <tr key={app.id}>
                    <td className={ui.td}>{app.name}</td>
                    <td className={ui.td}>{s.paidAvailable}</td>
                    <td className={ui.td}>{s.paidUsed}</td>
                    <td className={ui.td}>{s.freeAvailable}</td>
                    <td className={ui.td}>{s.freeClaimed + s.freeExpired}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className={ui.card}>
        <h2 className={ui.h2}>Últimos 50 códigos cargados</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-800">
                <th className={ui.th}>Código</th>
                <th className={ui.th}>Aplicación</th>
                <th className={ui.th}>Tipo</th>
                <th className={ui.th}>Estado</th>
                <th className={ui.th}>Vence</th>
                <th className={ui.th} />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {recent.length === 0 && (
                <tr>
                  <td className={ui.td} colSpan={6}>
                    Todavía no hay códigos.
                  </td>
                </tr>
              )}
              {recent.map((c) => (
                <tr key={c.id}>
                  <td className={`${ui.td} font-mono`}>{c.code}</td>
                  <td className={ui.td}>{appName(c.apps)}</td>
                  <td className={ui.td}>{c.is_free ? 'Gratis' : 'Pago'}</td>
                  <td className={ui.td}>{c.status}</td>
                  <td className={ui.td}>
                    {c.expires_at ? dateTimeFormatter.format(new Date(c.expires_at)) : '—'}
                  </td>
                  <td className={`${ui.td} text-right`}>
                    {c.status === 'available' && (
                      <form action={deleteCode}>
                        <input type="hidden" name="id" value={c.id} />
                        <button type="submit" className={ui.btnDanger}>
                          Eliminar
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
