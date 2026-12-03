import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

/**
 * Lista de administradores permitidos: variable ADMIN_EMAILS en .env.local
 * (emails separados por coma). Si no está definida, nadie es administrador.
 */
export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false
  const allowed = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
  return allowed.includes(email.toLowerCase())
}

/** Devuelve el usuario admin autenticado o null. Valida el JWT contra Supabase. */
export async function getAdminUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user || !user.email_confirmed_at || !isAdminEmail(user.email)) return null
  return user
}

/** Úsalo al inicio de cada página y Server Action del panel. */
export async function requireAdmin() {
  const user = await getAdminUser()
  if (!user) redirect('/admin/login')
  return user
}
