import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BOT_REGEX = /bot|crawl|spider|slurp|preview|headless|facebookexternalhit|curl|wget/i

/**
 * Un mismo visitante (IP) suma como máximo 1 vez por app cada 10 minutos, para que
 * el contador refleje consultas reales y no se infle con clics repetidos.
 * (En memoria: en serverless cada instancia lleva su propio registro.)
 */
const DEDUPE_WINDOW_MS = 10 * 60_000
const lastClick = new Map<string, number>()

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown'
}

export async function POST(request: NextRequest) {
  let appId: unknown
  try {
    const body = (await request.json()) as { appId?: unknown }
    appId = body?.appId
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida.' }, { status: 400 })
  }

  if (typeof appId !== 'string' || !UUID_REGEX.test(appId)) {
    return NextResponse.json({ error: 'Aplicación inválida.' }, { status: 400 })
  }

  // Bots y previsualizadores no cuentan como consultas
  if (BOT_REGEX.test(request.headers.get('user-agent') ?? '')) {
    return NextResponse.json({ counted: false }, { status: 200 })
  }

  const now = Date.now()
  const key = `${getClientIp(request)}:${appId}`
  const last = lastClick.get(key)
  if (last !== undefined && now - last < DEDUPE_WINDOW_MS) {
    return NextResponse.json({ counted: false }, { status: 200 })
  }
  lastClick.set(key, now)

  if (lastClick.size > 5000) {
    for (const [k, ts] of lastClick) {
      if (now - ts >= DEDUPE_WINDOW_MS) lastClick.delete(k)
    }
  }

  const admin = createAdminClient()
  const { error } = await admin.rpc('increment_app_clicks', { p_app_id: appId })

  if (error) {
    lastClick.delete(key)
    console.error('[track-click]', error.message)
    return NextResponse.json({ error: 'No se pudo registrar.' }, { status: 500 })
  }

  return NextResponse.json({ counted: true }, { status: 200 })
}
