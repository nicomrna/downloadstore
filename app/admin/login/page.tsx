import { redirect } from 'next/navigation'
import Flash from '@/components/admin/Flash'
import { getAdminUser } from '@/lib/admin/auth'
import { ui } from '@/lib/admin/ui'
import { login } from '../actions'

export const dynamic = 'force-dynamic'

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  if (await getAdminUser()) redirect('/admin')

  const { error } = await searchParams

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100">
      <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <h1 className="mb-1 text-xl font-bold">Panel de administración</h1>
        <p className="mb-5 text-sm text-slate-400">Ingresá con tu usuario administrador.</p>

        <Flash error={error} />

        <form action={login} className="space-y-4">
          <div>
            <label htmlFor="email" className={ui.label}>
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              autoFocus
              className={ui.input}
            />
          </div>
          <div>
            <label htmlFor="password" className={ui.label}>
              Contraseña
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className={ui.input}
            />
          </div>
          <button type="submit" className={`${ui.btn} w-full`}>
            Ingresar
          </button>
        </form>
      </div>
    </main>
  )
}
