import { createAdminClient } from '@/lib/supabase/admin'

export type CodeStatRow = {
  app_id: string
  is_free: boolean
  status: string
  expires_at: string | null
}

const PAGE_SIZE = 1000

/** Trae todas las filas de codes (sin la columna `code`) paginando de a 1000. */
export async function fetchCodeStatRows(): Promise<CodeStatRow[]> {
  const admin = createAdminClient()
  const rows: CodeStatRow[] = []

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await admin
      .from('codes')
      .select('app_id, is_free, status, expires_at')
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1)

    if (error) {
      console.error('[admin] Error consultando codes:', error.message)
      break
    }
    rows.push(...((data ?? []) as CodeStatRow[]))
    if (!data || data.length < PAGE_SIZE) break
  }

  return rows
}
