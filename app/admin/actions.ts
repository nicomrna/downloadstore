'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isAdminEmail, requireAdmin } from '@/lib/admin/auth'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_CODES_PER_BATCH = 5000
const CHUNK_SIZE = 500

function str(fd: FormData, key: string): string {
  const value = fd.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

function go(path: string, kind: 'ok' | 'error', message: string): never {
  redirect(`${path}?${kind}=${encodeURIComponent(message)}`)
}

function parsePrice(raw: string): number | null {
  if (raw === '') return 0
  const n = Number(raw)
  if (!Number.isFinite(n) || n < 0 || n > 100_000_000) return null
  return Math.round(n * 100) / 100
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

/** `datetime-local` (YYYY-MM-DDTHH:mm) interpretado en hora de Argentina (UTC-03:00). */
function parseArgentinaDate(raw: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return null
  const date = new Date(`${raw}:00-03:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

function revalidateStore(extra: string) {
  revalidatePath('/')
  revalidatePath(extra)
}

// ---------------------------------------------------------------- Sesión

export async function login(formData: FormData) {
  const email = str(formData, 'email')
  const password = String(formData.get('password') ?? '')

  if (!email || !password) {
    go('/admin/login', 'error', 'Ingresá tu email y contraseña.')
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })

  if (error || !data.user) {
    go('/admin/login', 'error', 'Email o contraseña incorrectos.')
  }

  if (!isAdminEmail(data.user.email)) {
    await supabase.auth.signOut()
    go('/admin/login', 'error', 'Tu usuario no tiene permisos de administrador.')
  }

  redirect('/admin')
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/admin/login')
}

// ------------------------------------------------------------------ Apps

export async function createApp(formData: FormData) {
  await requireAdmin()
  const back = '/admin/apps'

  const name = str(formData, 'name')
  const description = str(formData, 'description')
  const imageUrl = str(formData, 'image_url')
  const price = parsePrice(str(formData, 'price'))

  if (!name) go(back, 'error', 'El nombre es obligatorio.')
  if (price === null) go(back, 'error', 'El precio no es válido.')
  if (imageUrl && !isHttpUrl(imageUrl)) go(back, 'error', 'La URL de la imagen no es válida.')

  const admin = createAdminClient()
  const { error } = await admin.from('apps').insert({
    name,
    description: description || null,
    image_url: imageUrl || null,
    price,
    is_active: formData.get('is_active') === 'on',
    is_archived: formData.get('is_archived') === 'on',
  })

  if (error) {
    console.error('[admin] createApp:', error.message)
    go(back, 'error', 'No se pudo crear la aplicación.')
  }

  revalidateStore(back)
  go(back, 'ok', `Aplicación "${name}" creada.`)
}

export async function updateApp(formData: FormData) {
  await requireAdmin()
  const back = '/admin/apps'

  const id = str(formData, 'id')
  const name = str(formData, 'name')
  const description = str(formData, 'description')
  const imageUrl = str(formData, 'image_url')
  const price = parsePrice(str(formData, 'price'))

  if (!UUID_REGEX.test(id)) go(back, 'error', 'Identificador inválido.')
  if (!name) go(back, 'error', 'El nombre es obligatorio.')
  if (price === null) go(back, 'error', 'El precio no es válido.')
  if (imageUrl && !isHttpUrl(imageUrl)) go(back, 'error', 'La URL de la imagen no es válida.')

  const admin = createAdminClient()
  const { error } = await admin
    .from('apps')
    .update({
      name,
      description: description || null,
      image_url: imageUrl || null,
      price,
      is_active: formData.get('is_active') === 'on',
      is_archived: formData.get('is_archived') === 'on',
    })
    .eq('id', id)

  if (error) {
    console.error('[admin] updateApp:', error.message)
    go(back, 'error', 'No se pudo guardar la aplicación.')
  }

  revalidateStore(back)
  go(back, 'ok', `Aplicación "${name}" actualizada.`)
}

// ---------------------------------------------------------------- Códigos

export async function addCodes(formData: FormData) {
  await requireAdmin()
  const back = '/admin/codes'

  const appId = str(formData, 'app_id')
  const isFree = str(formData, 'type') === 'free'
  const expiresRaw = str(formData, 'expires_at')
  const rawCodes = String(formData.get('codes') ?? '')

  if (!UUID_REGEX.test(appId)) go(back, 'error', 'Elegí una aplicación.')

  // Cada línea cuenta como 1 unidad: los códigos repetidos NO se descartan.
  const codes = rawCodes
    .split(/[\s,;]+/)
    .map((c) => c.trim())
    .filter(Boolean)

  if (codes.length === 0) go(back, 'error', 'Pegá al menos un código.')
  if (codes.length > MAX_CODES_PER_BATCH) {
    go(back, 'error', `Máximo ${MAX_CODES_PER_BATCH} códigos por carga.`)
  }
  if (codes.some((c) => c.length > 200)) {
    go(back, 'error', 'Hay códigos de más de 200 caracteres.')
  }

  let expiresAt: string | null = null
  if (isFree && expiresRaw) {
    const date = parseArgentinaDate(expiresRaw)
    if (!date) go(back, 'error', 'La fecha de vencimiento no es válida.')
    if (date.getTime() <= Date.now()) {
      go(back, 'error', 'La fecha de vencimiento debe ser futura.')
    }
    expiresAt = date.toISOString()
  }

  const admin = createAdminClient()

  const { data: app } = await admin.from('apps').select('id').eq('id', appId).maybeSingle()
  if (!app) go(back, 'error', 'La aplicación no existe.')

  let inserted = 0
  for (let i = 0; i < codes.length; i += CHUNK_SIZE) {
    const rows = codes.slice(i, i + CHUNK_SIZE).map((code) => ({
      app_id: appId,
      code,
      is_free: isFree,
      status: 'available',
      expires_at: expiresAt,
    }))

    const { data, error } = await admin.from('codes').insert(rows).select('id')

    if (error) {
      console.error('[admin] addCodes:', error.message)
      revalidateStore(back)
      go(back, 'error', `Error al cargar. Se cargaron ${inserted} códigos antes de fallar.`)
    }
    inserted += data?.length ?? 0
  }

  revalidateStore(back)
  go(back, 'ok', `${inserted} ${inserted === 1 ? 'código cargado' : 'códigos cargados'}.`)
}

export async function deleteCode(formData: FormData) {
  await requireAdmin()
  const back = '/admin/codes'
  const id = str(formData, 'id')

  if (!UUID_REGEX.test(id)) go(back, 'error', 'Identificador inválido.')

  const admin = createAdminClient()
  // Solo se pueden borrar códigos todavía disponibles
  const { error } = await admin.from('codes').delete().eq('id', id).eq('status', 'available')

  if (error) {
    console.error('[admin] deleteCode:', error.message)
    go(back, 'error', 'No se pudo eliminar el código.')
  }

  revalidateStore(back)
  go(back, 'ok', 'Código eliminado.')
}

// -------------------------------------------------------------- Novedades

export async function createNews(formData: FormData) {
  await requireAdmin()
  const back = '/admin/news'

  const title = str(formData, 'title')
  const content = str(formData, 'content')
  const tag = str(formData, 'tag')

  if (!title) go(back, 'error', 'El título es obligatorio.')

  const admin = createAdminClient()
  const { error } = await admin.from('news').insert({
    title,
    content,
    tag: tag || null,
    is_published: formData.get('is_published') === 'on',
  })

  if (error) {
    console.error('[admin] createNews:', error.message)
    go(back, 'error', 'No se pudo crear la novedad.')
  }

  revalidateStore(back)
  go(back, 'ok', 'Novedad creada.')
}

export async function toggleNews(formData: FormData) {
  await requireAdmin()
  const back = '/admin/news'
  const id = str(formData, 'id')
  const publish = str(formData, 'publish') === 'true'

  if (!UUID_REGEX.test(id)) go(back, 'error', 'Identificador inválido.')

  const admin = createAdminClient()
  const { error } = await admin.from('news').update({ is_published: publish }).eq('id', id)

  if (error) {
    console.error('[admin] toggleNews:', error.message)
    go(back, 'error', 'No se pudo cambiar el estado.')
  }

  revalidateStore(back)
  go(back, 'ok', publish ? 'Novedad publicada.' : 'Novedad despublicada.')
}

export async function deleteNews(formData: FormData) {
  await requireAdmin()
  const back = '/admin/news'
  const id = str(formData, 'id')

  if (!UUID_REGEX.test(id)) go(back, 'error', 'Identificador inválido.')

  const admin = createAdminClient()
  const { error } = await admin.from('news').delete().eq('id', id)

  if (error) {
    console.error('[admin] deleteNews:', error.message)
    go(back, 'error', 'No se pudo eliminar la novedad.')
  }

  revalidateStore(back)
  go(back, 'ok', 'Novedad eliminada.')
}

// --------------------------------------------------------------- WhatsApp

export async function saveSettings(formData: FormData) {
  await requireAdmin()
  const back = '/admin/settings'

  // Se aceptan espacios, +, guiones y paréntesis al pegar; se guardan solo dígitos
  const number = str(formData, 'whatsapp_number').replace(/[\s+()-]/g, '')
  const message = str(formData, 'whatsapp_message')

  if (number !== '' && !/^[1-9]\d{7,14}$/.test(number)) {
    go(
      back,
      'error',
      'El número debe tener entre 8 y 15 dígitos, con código de país y sin ceros iniciales (ej: 5491123456789).'
    )
  }
  if (!message || message.length > 500) {
    go(back, 'error', 'El mensaje es obligatorio y puede tener hasta 500 caracteres.')
  }

  const admin = createAdminClient()
  const { error } = await admin.from('site_settings').upsert({
    id: 1,
    whatsapp_number: number || null,
    whatsapp_message: message,
    updated_at: new Date().toISOString(),
  })

  if (error) {
    console.error('[admin] saveSettings:', error.message)
    go(back, 'error', 'No se pudo guardar la configuración.')
  }

  revalidateStore(back)
  go(
    back,
    'ok',
    number
      ? 'Configuración de WhatsApp guardada.'
      : 'Número eliminado: el botón de compra quedó desactivado en la tienda.'
  )
}
