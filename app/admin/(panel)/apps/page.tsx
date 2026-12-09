import Flash from '@/components/admin/Flash'
import { requireAdmin } from '@/lib/admin/auth'
import { priceFormatter, ui } from '@/lib/admin/ui'
import { createAdminClient } from '@/lib/supabase/admin'
import { createApp, updateApp } from '../../actions'

export const dynamic = 'force-dynamic'

type AppRow = {
  id: string
  name: string
  description: string | null
  image_url: string | null
  price: number | string
  is_active: boolean
  is_archived: boolean
  click_count: number | string
}

function AppFields({ app }: { app?: AppRow }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label className={ui.label}>Nombre</label>
        <input name="name" required defaultValue={app?.name} className={ui.input} />
      </div>
      <div>
        <label className={ui.label}>Precio (ARS, 0 = solo códigos gratuitos)</label>
        <input
          name="price"
          type="number"
          min="0"
          step="0.01"
          required
          defaultValue={app ? Number(app.price) : 0}
          className={ui.input}
        />
      </div>
      <div className="sm:col-span-2">
        <label className={ui.label}>URL de la imagen (opcional)</label>
        <input
          name="image_url"
          type="url"
          placeholder="https://..."
          defaultValue={app?.image_url ?? ''}
          className={ui.input}
        />
      </div>
      <div className="sm:col-span-2">
        <label className={ui.label}>Descripción</label>
        <textarea
          name="description"
          rows={3}
          defaultValue={app?.description ?? ''}
          className={ui.input}
        />
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-300">
        <input
          type="checkbox"
          name="is_active"
          defaultChecked={app ? app.is_active : true}
          className="h-4 w-4 rounded border-slate-600 bg-slate-950"
        />
        Visible en la tienda
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-300">
        <input
          type="checkbox"
          name="is_archived"
          defaultChecked={app ? app.is_archived : false}
          className="h-4 w-4 rounded border-slate-600 bg-slate-950"
        />
        Archivada (ya no se vende; aparece en la pestaña Archivados)
      </label>
    </div>
  )
}

export default async function AdminAppsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  await requireAdmin()
  const { ok, error } = await searchParams

  const admin = createAdminClient()
  const { data, error: dbError } = await admin
    .from('apps')
    .select('id, name, description, image_url, price, is_active, is_archived, click_count')
    .order('created_at', { ascending: false })

  const apps = (data ?? []) as AppRow[]

  return (
    <div className="space-y-8">
      <h1 className={ui.h1}>Aplicaciones</h1>
      <Flash ok={ok} error={error ?? (dbError ? 'No se pudieron cargar las aplicaciones.' : undefined)} />

      <section className={ui.card}>
        <h2 className={ui.h2}>Nueva aplicación</h2>
        <form action={createApp} className="space-y-4">
          <AppFields />
          <button type="submit" className={ui.btn}>
            Crear aplicación
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className={ui.h2}>Aplicaciones cargadas ({apps.length})</h2>
        {apps.length === 0 && <p className="text-sm text-slate-400">Todavía no cargaste ninguna.</p>}

        {apps.map((app) => (
          <details key={app.id} className={`${ui.card} group`}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
              <span className="font-semibold">{app.name}</span>
              <span className="flex items-center gap-3 text-sm text-slate-400">
                {priceFormatter.format(Number(app.price))}
                <span className="text-xs text-slate-500">
                  {Number(app.click_count)} {Number(app.click_count) === 1 ? 'consulta' : 'consultas'}
                </span>
                {app.is_archived && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs text-amber-300">
                    Archivada
                  </span>
                )}
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    app.is_active
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {app.is_active ? 'Visible' : 'Oculta'}
                </span>
                <span className="text-indigo-400">Editar</span>
              </span>
            </summary>

            <form action={updateApp} className="mt-4 space-y-4 border-t border-slate-800 pt-4">
              <input type="hidden" name="id" value={app.id} />
              <AppFields app={app} />
              <button type="submit" className={ui.btn}>
                Guardar cambios
              </button>
            </form>
          </details>
        ))}
      </section>
    </div>
  )
}
