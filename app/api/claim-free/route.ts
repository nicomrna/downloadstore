import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const RATE_LIMIT_WINDOW_MS = 60_000
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Rate limit básico en memoria: 1 reclamo por IP cada 60 segundos.
 * Nota: en entornos serverless cada instancia mantiene su propio mapa; para un
 * límite global estricto usá un store compartido (p. ej. Upstash Redis).
 */
const lastClaimByIp = new Map<string, number>()

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown'
}

function pruneExpired(now: number) {
  if (lastClaimByIp.size < 1000) return
  for (const [ip, ts] of lastClaimByIp) {
    if (now - ts >= RATE_LIMIT_WINDOW_MS) lastClaimByIp.delete(ip)
  }
}

type ClaimRow = { out_code: string; out_expires_at: string | null }

export async function POST(request: NextRequest) {
  // 1) Validar body
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida.' }, { status: 400 })
  }

  const appId =
    body && typeof body === 'object' && 'appId' in body
      ? (body as { appId: unknown }).appId
      : null

  if (typeof appId !== 'string' || !UUID_REGEX.test(appId)) {
    return NextResponse.json(
      { error: 'El identificador de la aplicación no es válido.' },
      { status: 400 }
    )
  }

  // 2) Rate limit por IP (se reserva el cupo antes de consultar la base para evitar ráfagas)
  const ip = getClientIp(request)
  const now = Date.now()
  pruneExpired(now)

  const last = lastClaimByIp.get(ip)
  if (last !== undefined && now - last < RATE_LIMIT_WINDOW_MS) {
    const retryAfter = Math.ceil((RATE_LIMIT_WINDOW_MS - (now - last)) / 1000)
    return NextResponse.json(
      { error: `Esperá ${retryAfter} segundos antes de reclamar otro código.` },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } }
    )
  }
  lastClaimByIp.set(ip, now)

  // 3) Reclamar el código de forma atómica vía RPC
  try {
    const supabase = createAdminClient()
    const { data, error } = await supabase.rpc('claim_free_code', {
      p_app_id: appId,
    })

    if (error) {
      lastClaimByIp.delete(ip)
      const message = error.message ?? ''

      if (message.includes('APP_NOT_FOUND')) {
        return NextResponse.json(
          { error: 'La aplicación no existe o no está disponible.' },
          { status: 404 }
        )
      }
      if (message.includes('NO_FREE_STOCK')) {
        return NextResponse.json(
          { error: 'No quedan códigos gratuitos disponibles para esta aplicación.' },
          { status: 404 }
        )
      }

      console.error('[claim-free] Error RPC:', error)
      return NextResponse.json(
        { error: 'No pudimos entregar el código. Intentá nuevamente.' },
        { status: 500 }
      )
    }

    const row = (Array.isArray(data) ? data[0] : data) as ClaimRow | undefined
    if (!row?.out_code) {
      lastClaimByIp.delete(ip)
      return NextResponse.json(
        { error: 'No quedan códigos gratuitos disponibles para esta aplicación.' },
        { status: 404 }
      )
    }

    return NextResponse.json(
      { code: row.out_code, expiresAt: row.out_expires_at },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err) {
    lastClaimByIp.delete(ip)
    console.error('[claim-free] Error inesperado:', err)
    return NextResponse.json(
      { error: 'Error interno del servidor.' },
      { status: 500 }
    )
  }
}
