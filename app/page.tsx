import StoreFront, {
  type StoreApp,
  type StoreNews,
  type WhatsAppConfig,
} from '@/components/StoreFront'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

type FreeCodeRow = {
  app_id: string
  expires_at: string | null
}

const PAGE_SIZE = 1000

/**
 * PostgREST limita cada respuesta (1000 filas por defecto), así que se pagina
 * para no subestimar el stock. Nunca se selecciona la columna `code`.
 */
async function fetchFreeCodes(
  admin: ReturnType<typeof createAdminClient>
): Promise<FreeCodeRow[]> {
  const rows: FreeCodeRow[] = []

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await admin
      .from('codes')
      .select('app_id, expires_at')
      .eq('status', 'available')
      .eq('is_free', true)
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1)

    if (error) {
      console.error('[page] Error consultando codes:', error.message)
      return rows
    }

    rows.push(...((data ?? []) as FreeCodeRow[]))
    if (!data || data.length < PAGE_SIZE) break
  }

  return rows
}

export default async function HomePage() {
  const supabase = await createClient()
  const admin = createAdminClient()

  const [appsRes, freeCodes, newsRes, settingsRes] = await Promise.all([
    supabase
      .from('apps')
      .select('id, name, description, image_url, price, is_archived, click_count')
      .eq('is_active', true)
      .order('created_at', { ascending: false }),
    fetchFreeCodes(admin),
    supabase
      .from('news')
      .select('id, title, content, tag, created_at')
      .eq('is_published', true)
      .order('created_at', { ascending: false })
      .limit(10),
    admin
      .from('site_settings')
      .select('whatsapp_number, whatsapp_message')
      .eq('id', 1)
      .maybeSingle(),
  ])

  if (appsRes.error) console.error('[page] Error consultando apps:', appsRes.error.message)
  if (newsRes.error) console.error('[page] Error consultando news:', newsRes.error.message)
  if (settingsRes.error) {
    console.error('[page] Error consultando site_settings:', settingsRes.error.message)
  }

  const now = new Date()
  const freeStockByApp = new Map<string, number>()
  const freeExpiryByApp = new Map<string, number>()

  for (const code of freeCodes) {
    // Código gratuito vigente: sin vencimiento o con vencimiento futuro
    if (!code.expires_at || new Date(code.expires_at) > now) {
      freeStockByApp.set(code.app_id, (freeStockByApp.get(code.app_id) ?? 0) + 1)

      if (code.expires_at) {
        const ts = new Date(code.expires_at).getTime()
        const current = freeExpiryByApp.get(code.app_id)
        if (current === undefined || ts < current) freeExpiryByApp.set(code.app_id, ts)
      }
    }
  }

  const apps: StoreApp[] = (appsRes.data ?? []).map((app) => {
    const expiry = freeExpiryByApp.get(app.id)
    return {
      id: app.id,
      name: app.name,
      description: app.description ?? null,
      imageUrl: app.image_url ?? null,
      price: Number(app.price ?? 0),
      isArchived: Boolean(app.is_archived),
      clicks: Number(app.click_count ?? 0),
      freeStock: freeStockByApp.get(app.id) ?? 0,
      freeExpiresAt: expiry !== undefined ? new Date(expiry).toISOString() : null,
    }
  })

  const news: StoreNews[] = (newsRes.data ?? []).map((item) => ({
    id: item.id,
    title: item.title,
    content: item.content ?? '',
    tag: item.tag ?? null,
    createdAt: item.created_at,
  }))

  const number = settingsRes.data?.whatsapp_number?.replace(/\D/g, '') ?? ''
  const whatsapp: WhatsAppConfig | null = number
    ? {
        number,
        message: settingsRes.data?.whatsapp_message || 'Hola, quiero comprar {app} ({precio}).',
      }
    : null

  return <StoreFront apps={apps} news={news} whatsapp={whatsapp} />
}
