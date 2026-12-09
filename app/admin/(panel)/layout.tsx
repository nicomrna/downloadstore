import Link from 'next/link'
import { requireAdmin } from '@/lib/admin/auth'
import { ui } from '@/lib/admin/ui'
import { logout } from '../actions'

export const dynamic = 'force-dynamic'

const links = [
  { href: '/admin/apps', label: 'Aplicaciones' },
  { href: '/admin/codes', label: 'Códigos' },
  { href: '/admin/news', label: 'Novedades' },
  { href: '/admin/settings', label: 'WhatsApp' },
]

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin()

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <nav className="flex items-center gap-1 overflow-x-auto">
            <Link href="/" className="mr-3 shrink-0 text-sm font-bold text-emerald-400">
              ← Tienda
            </Link>
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:inline">{user.email}</span>
            <form action={logout}>
              <button type="submit" className={ui.btnGhost}>
                Salir
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  )
}
