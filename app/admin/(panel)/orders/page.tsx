import { requireAdmin } from '@/lib/admin/auth'
import { dateTimeFormatter, priceFormatter, ui } from '@/lib/admin/ui'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

type OrderRow = {
  id: string
  email: string
  amount: number | string
  status: string
  mp_payment_id: string | null
  created_at: string
  paid_at: string | null
  apps: { name: string } | { name: string }[] | null
}

const statusStyles: Record<string, string> = {
  pending: 'bg-amber-500/15 text-amber-300',
  paid: 'bg-emerald-500/15 text-emerald-300',
  rejected: 'bg-red-500/15 text-red-300',
  cancelled: 'bg-slate-700 text-slate-300',
  refunded: 'bg-sky-500/15 text-sky-300',
}

const statusLabels: Record<string, string> = {
  pending: 'Pendiente',
  paid: 'Pagado',
  rejected: 'Rechazado',
  cancelled: 'Cancelado',
  refunded: 'Reintegrado',
}

function appName(apps: OrderRow['apps']): string {
  if (!apps) return '—'
  return Array.isArray(apps) ? (apps[0]?.name ?? '—') : apps.name
}

export default async function AdminOrdersPage() {
  await requireAdmin()

  const admin = createAdminClient()
  const { data, error } = await admin
    .from('orders')
    .select('id, email, amount, status, mp_payment_id, created_at, paid_at, apps(name)')
    .order('created_at', { ascending: false })
    .limit(100)

  const orders = (data ?? []) as unknown as OrderRow[]

  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Pedidos</h1>

      {error && (
        <p role="alert" className="rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-300">
          No se pudieron cargar los pedidos.
        </p>
      )}

      <section className={ui.card}>
        <p className="mb-3 text-xs text-slate-500">Últimos 100 pedidos.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead>
              <tr className="border-b border-slate-800">
                <th className={ui.th}>Fecha</th>
                <th className={ui.th}>Email</th>
                <th className={ui.th}>Aplicación</th>
                <th className={ui.th}>Monto</th>
                <th className={ui.th}>Estado</th>
                <th className={ui.th}>ID pago MP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {orders.length === 0 && (
                <tr>
                  <td className={ui.td} colSpan={6}>
                    Todavía no hay pedidos.
                  </td>
                </tr>
              )}
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className={ui.td}>{dateTimeFormatter.format(new Date(o.created_at))}</td>
                  <td className={ui.td}>{o.email}</td>
                  <td className={ui.td}>{appName(o.apps)}</td>
                  <td className={ui.td}>{priceFormatter.format(Number(o.amount))}</td>
                  <td className={ui.td}>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        statusStyles[o.status] ?? 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {statusLabels[o.status] ?? o.status}
                    </span>
                  </td>
                  <td className={`${ui.td} font-mono text-xs`}>{o.mp_payment_id ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
