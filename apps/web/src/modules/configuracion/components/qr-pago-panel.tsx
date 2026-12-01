import { ImagePlus, LoaderCircle, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button, Icon } from '@/design-system/atoms'
import { qrPagoPublicUrl, validarImagenQr } from '@/modules/configuracion/api/qr-pago-api'
import { useQrPago, useRemoveQrPago, useUploadQrPago } from '@/modules/configuracion/api/use-cobranza-config'

export function QrPagoPanel() {
  const qr = useQrPago()
  const upload = useUploadQrPago()
  const remove = useRemoveQrPago()
  const fileRef = useRef<HTMLInputElement>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const imagen = qrPagoPublicUrl(qr.data?.qr_path)
  const error =
    aviso ??
    (qr.error as Error | null)?.message ??
    (upload.error as Error | null)?.message ??
    (remove.error as Error | null)?.message

  function elegir(file: File) {
    const invalido = validarImagenQr(file)
    if (invalido) {
      setAviso(invalido)
      return
    }
    setAviso(null)
    upload.mutate(file)
  }

  return (
    <div className="max-w-xl space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-foreground">QR Yape / Plin</h2>
        <p className="text-sm text-muted-foreground">
          Subí la imagen del código QR que usan los usuarios para pagar con Yape o Plin.
        </p>
      </div>

      {qr.isLoading ? <p className="text-sm text-muted-foreground">Cargando QR…</p> : null}

      <div className="flex flex-wrap items-start gap-4">
        <div className="flex h-44 w-44 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
          {imagen ? (
            <img src={imagen} alt="Código QR de Yape o Plin" className="h-full w-full object-contain" />
          ) : (
            <Icon icon={ImagePlus} className="text-muted-foreground" />
          )}
        </div>
        <div className="flex min-w-[12rem] flex-1 flex-col items-start gap-2">
          <p className="text-xs text-muted-foreground">PNG, JPG o WebP. Hasta 2 MB.</p>
          <input
            ref={fileRef}
            id="qr-pago"
            type="file"
            aria-label="Imagen del QR de Yape o Plin"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) elegir(file)
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={upload.isPending}
            onClick={() => fileRef.current?.click()}
          >
            {upload.isPending ? <Icon icon={LoaderCircle} className="animate-spin" /> : null}
            {imagen ? 'Cambiar imagen' : 'Subir imagen'}
          </Button>
          {imagen ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive"
              disabled={remove.isPending}
              onClick={() => {
                setAviso(null)
                remove.mutate()
              }}
            >
              {remove.isPending ? <Icon icon={LoaderCircle} className="animate-spin" /> : <Icon icon={Trash2} size={14} />}
              Quitar imagen
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
