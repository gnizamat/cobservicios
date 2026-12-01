import { asOrganizacionError } from '@/modules/configuracion/api/errors'
import { supabase } from '@/shared/lib/supabase'
import type { Database } from '@/shared/types/database'

const BUCKET = 'cobranza'
const MAX_BYTES = 2 * 1024 * 1024
const MIME = new Set(['image/png', 'image/jpeg', 'image/webp'])

export type QrPago = Database['public']['Tables']['cfg_qr_pago']['Row']

export function qrPagoPublicUrl(path: string | null | undefined) {
  if (!path) return null
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return data.publicUrl
}

export function validarImagenQr(file: File) {
  if (!MIME.has(file.type)) return 'Elegí un archivo PNG, JPG o WebP.'
  if (file.size > MAX_BYTES) return 'La imagen supera los 2 MB.'
  return null
}

export async function getQrPago(): Promise<QrPago> {
  const { data, error } = await supabase.from('cfg_qr_pago').select('*').eq('id', true).maybeSingle()
  if (error) throw asOrganizacionError(error)
  if (!data) throw new Error('No hay configuración del QR de pago.')
  return data
}

function extensionDe(file: File) {
  if (file.type === 'image/png') return 'png'
  if (file.type === 'image/webp') return 'webp'
  return 'jpg'
}

export async function uploadQrPago(file: File): Promise<QrPago> {
  const invalido = validarImagenQr(file)
  if (invalido) throw new Error(invalido)

  const path = `qr/${crypto.randomUUID()}.${extensionDe(file)}`
  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
  })
  if (uploadError) throw new Error(uploadError.message)

  const current = await getQrPago()
  const { data, error } = await supabase
    .from('cfg_qr_pago')
    .update({ qr_path: path })
    .eq('id', true)
    .select('*')
    .single()
  if (error) {
    await supabase.storage.from(BUCKET).remove([path])
    throw asOrganizacionError(error)
  }

  if (current.qr_path && current.qr_path !== path) {
    await supabase.storage.from(BUCKET).remove([current.qr_path])
  }
  return data
}

export async function removeQrPago(): Promise<QrPago> {
  const current = await getQrPago()
  const { data, error } = await supabase
    .from('cfg_qr_pago')
    .update({ qr_path: '' })
    .eq('id', true)
    .select('*')
    .single()
  if (error) throw asOrganizacionError(error)
  if (current.qr_path) {
    await supabase.storage.from(BUCKET).remove([current.qr_path])
  }
  return data
}
