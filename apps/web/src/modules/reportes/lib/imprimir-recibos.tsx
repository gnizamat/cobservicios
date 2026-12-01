import { renderToStaticMarkup } from 'react-dom/server'
import { ReciboDocument } from '@/modules/facturacion/lib/recibo-document'
import { imprimirRecibo } from '@/modules/facturacion/lib/recibo-print'
import type { ReciboFactura } from '@/modules/facturacion/types'

const salto =
  '<style>.recibo{break-after:page;page-break-after:always}.recibo:last-child{break-after:auto;page-break-after:auto}</style>'

export function imprimirRecibosMasivos(recibos: ReciboFactura[], titulo: string) {
  const cuerpo = renderToStaticMarkup(
    <>
      {recibos.map((recibo) => (
        <ReciboDocument key={recibo.id} recibo={recibo} />
      ))}
    </>,
  )
  imprimirRecibo(titulo, `${salto}${cuerpo}`, Math.min(1500, 250 + recibos.length * 12))
}
