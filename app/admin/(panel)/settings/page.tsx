import Flash from '@/components/admin/Flash'
import { requireAdmin } from '@/lib/admin/auth'
import { ui } from '@/lib/admin/ui'
import { createAdminClient } from '@/lib/supabase/admin'
import { saveSettings } from '../../actions'

export const dynamic = 'force-dynamic'

const DEFAULT_MESSAGE = 'Hola, quiero comprar {app} ({precio}).'

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  await requireAdmin()
  const { ok, error } = await searchParams

  const admin = createAdminClient()
  const { data, error: dbError } = await admin
    .from('site_settings')
    .select('whatsapp_number, whatsapp_message')
    .eq('id', 1)
    .maybeSingle()

  const number = data?.whatsapp_number ?? ''
  const message = data?.whatsapp_message ?? DEFAULT_MESSAGE

  const previewText = message
    .replace(/\{app\}/g, 'Nombre de la app')
    .replace(/\{precio\}/g, '$ 4.999,00')
  const previewUrl = number ? `https://wa.me/${number}?text=${encodeURIComponent(previewText)}` : null

  return (
    <div className="space-y-8">
      <h1 className={ui.h1}>WhatsApp</h1>
      <Flash
        ok={ok}
        error={
          error ??
          (dbError
            ? 'No se pudo leer la configuración. ¿Ejecutaste supabase/catalog.sql en Supabase?'
            : undefined)
        }
      />

      <section className={ui.card}>
        <h2 className={ui.h2}>Botón &quot;Comprar por WhatsApp&quot;</h2>
        <p className="mb-4 text-sm text-slate-400">
          Cada tarjeta del catálogo abre un chat de WhatsApp con este número y este mensaje.
        </p>

        <form action={saveSettings} className="space-y-4">
          <div>
            <label htmlFor="whatsapp_number" className={ui.label}>
              Número de WhatsApp (con código de país, sin + ni espacios)
            </label>
            <input
              id="whatsapp_number"
              name="whatsapp_number"
              inputMode="numeric"
              placeholder="5491123456789"
              defaultValue={number}
              className={ui.input}
            />
            <p className="mt-1 text-xs text-slate-500">
              Argentina (celular): 549 + código de área sin 0 + número sin 15. Ej.: 5491123456789.
              Si lo dejás vacío, el botón queda desactivado.
            </p>
          </div>

          <div>
            <label htmlFor="whatsapp_message" className={ui.label}>
              Mensaje predeterminado
            </label>
            <textarea
              id="whatsapp_message"
              name="whatsapp_message"
              rows={3}
              maxLength={500}
              required
              defaultValue={message}
              className={ui.input}
            />
            <p className="mt-1 text-xs text-slate-500">
              Podés usar <code className="text-slate-300">{'{app}'}</code> (nombre de la app) y{' '}
              <code className="text-slate-300">{'{precio}'}</code> (precio en pesos).
            </p>
          </div>

          <button type="submit" className={ui.btn}>
            Guardar
          </button>
        </form>
      </section>

      <section className={ui.card}>
        <h2 className={ui.h2}>Probar el enlace</h2>
        {previewUrl ? (
          <>
            <p className="mb-3 text-sm text-slate-400">
              Así se abrirá el chat (con datos de ejemplo). Guardá antes de probar si cambiaste algo.
            </p>
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={ui.btnGhost}
            >
              Abrir en WhatsApp
            </a>
          </>
        ) : (
          <p className="text-sm text-slate-400">Cargá un número para poder probar el enlace.</p>
        )}
      </section>
    </div>
  )
}
