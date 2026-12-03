import Flash from '@/components/admin/Flash'
import { requireAdmin } from '@/lib/admin/auth'
import { dateTimeFormatter, ui } from '@/lib/admin/ui'
import { createAdminClient } from '@/lib/supabase/admin'
import { createNews, deleteNews, toggleNews } from '../../actions'

export const dynamic = 'force-dynamic'

type NewsRow = {
  id: string
  title: string
  content: string
  tag: string | null
  is_published: boolean
  created_at: string
}

export default async function AdminNewsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  await requireAdmin()
  const { ok, error } = await searchParams

  const admin = createAdminClient()
  const { data, error: dbError } = await admin
    .from('news')
    .select('id, title, content, tag, is_published, created_at')
    .order('created_at', { ascending: false })
    .limit(100)

  const news = (data ?? []) as NewsRow[]

  return (
    <div className="space-y-8">
      <h1 className={ui.h1}>Novedades</h1>
      <Flash ok={ok} error={error ?? (dbError ? 'No se pudieron cargar las novedades.' : undefined)} />

      <section className={ui.card}>
        <h2 className={ui.h2}>Nueva novedad</h2>
        <form action={createNews} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className={ui.label}>Título</label>
              <input name="title" required className={ui.input} />
            </div>
            <div>
              <label className={ui.label}>Etiqueta (opcional)</label>
              <input name="tag" placeholder="Novedad, Oferta, Aviso…" className={ui.input} />
            </div>
          </div>
          <div>
            <label className={ui.label}>Contenido</label>
            <textarea name="content" rows={4} className={ui.input} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              name="is_published"
              defaultChecked
              className="h-4 w-4 rounded border-slate-600 bg-slate-950"
            />
            Publicar ahora
          </label>
          <button type="submit" className={ui.btn}>
            Crear novedad
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className={ui.h2}>Novedades cargadas ({news.length})</h2>
        {news.length === 0 && <p className="text-sm text-slate-400">Todavía no hay novedades.</p>}

        {news.map((item) => (
          <article key={item.id} className={ui.card}>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {item.tag && (
                <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
                  {item.tag}
                </span>
              )}
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  item.is_published
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-slate-700 text-slate-300'
                }`}
              >
                {item.is_published ? 'Publicada' : 'Borrador'}
              </span>
              <time className="text-xs text-slate-500" dateTime={item.created_at}>
                {dateTimeFormatter.format(new Date(item.created_at))}
              </time>
            </div>
            <h3 className="font-semibold">{item.title}</h3>
            {item.content && (
              <p className="mt-1 whitespace-pre-line text-sm text-slate-400">{item.content}</p>
            )}

            <div className="mt-4 flex gap-2">
              <form action={toggleNews}>
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="publish" value={item.is_published ? 'false' : 'true'} />
                <button type="submit" className={ui.btnGhost}>
                  {item.is_published ? 'Despublicar' : 'Publicar'}
                </button>
              </form>
              <form action={deleteNews}>
                <input type="hidden" name="id" value={item.id} />
                <button type="submit" className={ui.btnDanger}>
                  Eliminar
                </button>
              </form>
            </div>
          </article>
        ))}
      </section>
    </div>
  )
}
