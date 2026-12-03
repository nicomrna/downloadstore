import StoreFront, {
  type StoreApp,
  type StoreNews,
} from '@/components/StoreFront'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

type CodeStockRow = {
  app_id: string
  is_free: boolean
  expires_at: string | null
}

const PAGE_SIZE = 1000

/**
 * PostgREST limita cada respuesta (1000 filas por defecto), así que se pagina
 * para no subestimar el stock. Nunca se selecciona la columna `code`.
 */
async function fetchAvailableCodes(
  admin: ReturnType<typeof createAdminClient>
): Promise<CodeStockRow[]> {
  const rows: CodeStockRow[] = []

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await admin
      .from('codes')
      .select('app_id, is_free, expires_at')
      .eq('status', 'available')
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1)

    if (error) {
      console.error('[page] Error consultando codes:', error.message)
      return rows
    }

    rows.push(...((data ?? []) as CodeStockRow[]))
    if (!data || data.length < PAGE_SIZE) break
  }

  return rows
}

export default async function HomePage() {
  const supabase = await createClient()
  const admin = createAdminClient()

  const [appsRes, codes, newsRes] = await Promise.all([
    supabase
      .from('apps')
      .select('id, name, description, image_url, price')
      .eq('is_active', true)
      .order('created_at', { ascending: false }),
    fetchAvailableCodes(admin),
    supabase
      .from('news')
      .select('id, title, content, tag, created_at')
      .eq('is_published', true)
      .order('created_at', { ascending: false })
      .limit(10),
  ])

  if (appsRes.error) console.error('[page] Error consultando apps:', appsRes.error.message)
  if (newsRes.error) console.error('[page] Error consultando news:', newsRes.error.message)

  const now = new Date()
  const paidStockByApp = new Map<string, number>()
  const freeStockByApp = new Map<string, number>()
  const freeExpiryByApp = new Map<string, number>()

  for (const code of codes) {
    if (!code.is_free) {
      paidStockByApp.set(code.app_id, (paidStockByApp.get(code.app_id) ?? 0) + 1)
      continue
    }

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
      paidStock: paidStockByApp.get(app.id) ?? 0,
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

  return <StoreFront apps={apps} news={news} />
}
