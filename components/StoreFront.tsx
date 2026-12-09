'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  Archive,
  Check,
  Clock,
  Copy,
  Download,
  Gift,
  Loader2,
  MessageCircle,
  Newspaper,
  X,
} from 'lucide-react'

export type StoreApp = {
  id: string
  name: string
  description: string | null
  imageUrl: string | null
  price: number
  isArchived: boolean
  clicks: number
  freeStock: number
  freeExpiresAt: string | null
}

export type StoreNews = {
  id: string
  title: string
  content: string
  tag: string | null
  createdAt: string
}

export type WhatsAppConfig = {
  number: string
  message: string
}

type ClaimedCode = {
  appName: string
  code: string
  expiresAt: string | null
}

type Tab = 'catalog' | 'archived'

const priceFormatter = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 2,
})

const numberFormatter = new Intl.NumberFormat('es-AR')

const dateFormatter = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  timeZone: 'America/Argentina/Buenos_Aires',
})

const dateTimeFormatter = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Argentina/Buenos_Aires',
})

/** Arma el enlace wa.me reemplazando {app} y {precio} en el mensaje configurado. */
function buildWhatsAppUrl(config: WhatsAppConfig, app: StoreApp): string {
  const text = config.message
    .replace(/\{app\}/g, app.name)
    .replace(/\{precio\}/g, priceFormatter.format(app.price))
  return `https://wa.me/${config.number}?text=${encodeURIComponent(text)}`
}

/** Registra una consulta real (clic en el botón de WhatsApp) sin bloquear la navegación. */
function trackClick(appId: string) {
  try {
    const body = JSON.stringify({ appId })
    const sent = navigator.sendBeacon('/api/track-click', new Blob([body], { type: 'application/json' }))
    if (!sent) {
      void fetch('/api/track-click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      })
    }
  } catch {
    // El registro del contador nunca debe impedir abrir WhatsApp
  }
}

/** Reloj compartido; arranca en `null` para evitar diferencias de hidratación. */
function useNow(intervalMs = 1000) {
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])

  return now
}

function splitRemaining(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

function Countdown({ expiresAt, now }: { expiresAt: string | null; now: number | null }) {
  if (!expiresAt) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-slate-400">
        <Clock className="h-4 w-4" aria-hidden /> Sin fecha de vencimiento
      </span>
    )
  }

  const target = new Date(expiresAt).getTime()
  const remaining = now === null ? null : target - now

  if (remaining !== null && remaining <= 0) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-red-400">
        <Clock className="h-4 w-4" aria-hidden /> Finalizado
      </span>
    )
  }

  const { days, hours, minutes, seconds } = splitRemaining(remaining ?? 0)
  const units: Array<[string, string]> = [
    [remaining === null ? '--' : pad(days), 'd'],
    [remaining === null ? '--' : pad(hours), 'h'],
    [remaining === null ? '--' : pad(minutes), 'm'],
    [remaining === null ? '--' : pad(seconds), 's'],
  ]

  return (
    <div className="flex items-center gap-2" role="timer" aria-live="off">
      <Clock className="h-4 w-4 text-emerald-400" aria-hidden />
      <div className="flex items-center gap-1.5 font-mono tabular-nums">
        {units.map(([value, label]) => (
          <span
            key={label}
            className="rounded-md bg-slate-950 px-2 py-1 text-sm font-semibold text-emerald-300 ring-1 ring-slate-800"
          >
            {value}
            <span className="ml-0.5 text-xs font-normal text-slate-500">{label}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h3 className="text-lg font-semibold text-slate-100">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function AppCover({ app, className = '' }: { app: StoreApp; className?: string }) {
  const [failed, setFailed] = useState(false)

  if (app.imageUrl && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={app.imageUrl}
        alt={app.name}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`object-cover ${className}`}
      />
    )
  }

  return (
    <div
      className={`flex items-center justify-center bg-gradient-to-br from-indigo-600/40 via-slate-800 to-emerald-600/30 ${className}`}
      aria-label={app.name}
    >
      <Download className="h-10 w-10 text-slate-300/80" aria-hidden />
    </div>
  )
}

function ConsultCount({ clicks }: { clicks: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
      <MessageCircle className="h-3.5 w-3.5" aria-hidden />
      {numberFormatter.format(clicks)} {clicks === 1 ? 'consulta' : 'consultas'}
    </span>
  )
}

function ClaimModal({ claimed, onClose }: { claimed: ClaimedCode; onClose: () => void }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(id)
  }, [copied])

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(claimed.code)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = claimed.code
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    setCopied(true)
  }

  return (
    <Modal title="¡Tu código gratuito!" onClose={onClose}>
      <p className="mb-3 text-sm text-slate-400">
        Código para <span className="font-medium text-slate-200">{claimed.appName}</span>
      </p>

      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-slate-950 p-3">
        <code className="flex-1 break-all font-mono text-base font-semibold text-emerald-300">
          {claimed.code}
        </code>
        <button
          type="button"
          onClick={copyCode}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copiado' : 'Copiar'}
        </button>
      </div>

      {claimed.expiresAt && (
        <p className="mt-3 text-xs text-slate-400">
          Canjealo antes del {dateTimeFormatter.format(new Date(claimed.expiresAt))}.
        </p>
      )}

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p>
          Este código es de <strong>1 solo uso</strong>. Guardalo ahora: no volverá a mostrarse y
          no se puede recuperar.
        </p>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="mt-5 w-full rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-100 transition hover:bg-slate-700"
      >
        Listo
      </button>
    </Modal>
  )
}

export default function StoreFront({
  apps,
  news,
  whatsapp,
}: {
  apps: StoreApp[]
  news: StoreNews[]
  whatsapp: WhatsAppConfig | null
}) {
  const router = useRouter()
  const now = useNow(1000)

  const [tab, setTab] = useState<Tab>('catalog')
  const [claimingId, setClaimingId] = useState<string | null>(null)
  const [claimError, setClaimError] = useState<string | null>(null)
  const [claimed, setClaimed] = useState<ClaimedCode | null>(null)

  const closeClaim = useCallback(() => setClaimed(null), [])

  const freeApps = apps.filter(
    (app) =>
      !app.isArchived &&
      app.freeStock > 0 &&
      (!app.freeExpiresAt || now === null || new Date(app.freeExpiresAt).getTime() > now)
  )
  const catalogApps = apps.filter((app) => !app.isArchived && app.price > 0)
  const archivedApps = apps.filter((app) => app.isArchived)
  const visibleApps = tab === 'catalog' ? catalogApps : archivedApps

  async function handleClaim(app: StoreApp) {
    if (claimingId) return
    setClaimingId(app.id)
    setClaimError(null)

    try {
      const res = await fetch('/api/claim-free', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId: app.id }),
      })
      const data: { code?: string; expiresAt?: string | null; error?: string } | null =
        await res.json().catch(() => null)

      if (!res.ok || !data?.code) {
        setClaimError(data?.error ?? 'No pudimos entregar el código. Intentá nuevamente.')
      } else {
        setClaimed({ appName: app.name, code: data.code, expiresAt: data.expiresAt ?? null })
      }
      // Refresca el stock real desde el servidor
      router.refresh()
    } catch {
      setClaimError('Error de conexión. Revisá tu internet e intentá nuevamente.')
    } finally {
      setClaimingId(null)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/80 backdrop-blur">
        <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-emerald-400 text-slate-950">
              <Download className="h-4 w-4" aria-hidden />
            </span>
            Downloader<span className="text-emerald-400">Codes</span>
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Columna izquierda */}
          <div className="space-y-10 lg:col-span-8">
            {/* Códigos gratuitos */}
            {(freeApps.length > 0 || claimError) && (
              <section aria-labelledby="free-title">
                <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-slate-900 to-slate-900 p-5 sm:p-6">
                  <div className="mb-4 flex items-center gap-2">
                    <Gift className="h-5 w-5 text-emerald-400" aria-hidden />
                    <h2 id="free-title" className="text-xl font-bold">
                      Códigos Gratuitos Activos
                    </h2>
                  </div>

                  {claimError && (
                    <p
                      role="alert"
                      className="mb-4 flex items-start gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      {claimError}
                    </p>
                  )}

                  <ul className="grid gap-4 sm:grid-cols-2">
                    {freeApps.map((app) => (
                      <li
                        key={app.id}
                        className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-4"
                      >
                        <div className="flex items-center gap-3">
                          <AppCover app={app} className="h-12 w-12 shrink-0 rounded-lg" />
                          <div className="min-w-0">
                            <h3 className="truncate font-semibold">{app.name}</h3>
                            <p className="text-sm text-emerald-300">Disponible</p>
                          </div>
                        </div>

                        <Countdown expiresAt={app.freeExpiresAt} now={now} />

                        <button
                          type="button"
                          onClick={() => handleClaim(app)}
                          disabled={claimingId !== null}
                          className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {claimingId === app.id ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" /> Obteniendo…
                            </>
                          ) : (
                            <>
                              <Gift className="h-4 w-4" /> Obtener Código Gratis
                            </>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}

            {/* Catálogo */}
            <section aria-labelledby="apps-title">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 id="apps-title" className="text-xl font-bold">
                  Aplicaciones
                </h2>

                <div role="tablist" aria-label="Catálogo" className="inline-flex rounded-xl bg-slate-900 p-1 ring-1 ring-slate-800">
                  {(
                    [
                      ['catalog', 'Disponibles', catalogApps.length],
                      ['archived', 'Archivados', archivedApps.length],
                    ] as const
                  ).map(([key, label, count]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={tab === key}
                      onClick={() => setTab(key)}
                      className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                        tab === key
                          ? 'bg-indigo-500 text-white'
                          : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {label} <span className="opacity-70">({count})</span>
                    </button>
                  ))}
                </div>
              </div>

              {visibleApps.length === 0 ? (
                <p className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-sm text-slate-400">
                  {tab === 'catalog'
                    ? 'Todavía no hay aplicaciones en el catálogo.'
                    : 'No hay aplicaciones archivadas.'}
                </p>
              ) : (
                <ul className="grid gap-5 sm:grid-cols-2">
                  {visibleApps.map((app) => (
                    <li
                      key={app.id}
                      className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 transition hover:border-slate-700"
                    >
                      <div className="relative">
                        <AppCover
                          app={app}
                          className={`h-40 w-full ${app.isArchived ? 'opacity-60 grayscale' : ''}`}
                        />
                        {app.isArchived && (
                          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-slate-950/80 px-2.5 py-1 text-xs font-medium text-slate-300 ring-1 ring-slate-700">
                            <Archive className="h-3 w-3" aria-hidden /> Archivada
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col gap-3 p-4">
                        <div>
                          <h3 className="text-lg font-semibold">{app.name}</h3>
                          {app.description && (
                            <p className="mt-1 line-clamp-3 text-sm text-slate-400">
                              {app.description}
                            </p>
                          )}
                        </div>

                        <div className="mt-auto space-y-3">
                          <div className="flex items-center justify-between gap-3">
                            <p
                              className={`text-xl font-bold ${
                                app.isArchived ? 'text-slate-500' : 'text-slate-100'
                              }`}
                            >
                              {app.price > 0 ? priceFormatter.format(app.price) : 'Gratis'}
                            </p>
                            <ConsultCount clicks={app.clicks} />
                          </div>

                          {app.isArchived ? (
                            <p className="rounded-xl bg-slate-950/60 px-4 py-2.5 text-center text-sm text-slate-400">
                              Ya no está a la venta
                            </p>
                          ) : whatsapp ? (
                            <a
                              href={buildWhatsAppUrl(whatsapp, app)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => trackClick(app.id)}
                              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
                            >
                              <MessageCircle className="h-4 w-4" aria-hidden />
                              Comprar por WhatsApp
                            </a>
                          ) : (
                            <button
                              type="button"
                              disabled
                              className="inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-500"
                            >
                              <MessageCircle className="h-4 w-4" aria-hidden />
                              Contacto no disponible
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Columna derecha */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start" aria-labelledby="news-title">
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <div className="mb-4 flex items-center gap-2">
                <Newspaper className="h-5 w-5 text-indigo-400" aria-hidden />
                <h2 id="news-title" className="text-lg font-bold">
                  Últimas Novedades
                </h2>
              </div>

              {news.length === 0 ? (
                <p className="text-sm text-slate-400">Aún no hay novedades.</p>
              ) : (
                <ul className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
                  {news.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        {item.tag ? (
                          <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-medium text-indigo-300 ring-1 ring-indigo-500/30">
                            {item.tag}
                          </span>
                        ) : (
                          <span />
                        )}
                        <time dateTime={item.createdAt} className="text-xs text-slate-500">
                          {dateFormatter.format(new Date(item.createdAt))}
                        </time>
                      </div>
                      <h3 className="font-semibold text-slate-100">{item.title}</h3>
                      <p className="mt-1 whitespace-pre-line text-sm text-slate-400">
                        {item.content}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </main>

      {claimed && <ClaimModal claimed={claimed} onClose={closeClaim} />}
    </div>
  )
}
