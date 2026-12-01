import { jsPDF } from 'jspdf'
import { code39Bars } from '@/modules/facturacion/lib/code39'
import { COLORES_CONSUMO } from '@/modules/facturacion/lib/consumo-recibo'
import { AVISO_RECIBO, EMISOR_RECIBO } from '@/modules/facturacion/lib/recibo-document'
import { formatAmount, formatDate, mesCorto, mesLabel } from '@/modules/facturacion/labels'
import type { ReciboFactura } from '@/modules/facturacion/types'

const BLUE: [number, number, number] = [29, 79, 156]
const RED: [number, number, number] = [197, 22, 22]
const LEFT = 5
const WIDTH = 138
const RIGHT = LEFT + WIDTH

function rgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function amount(value: number | null) {
  if (value == null) return ''
  return formatAmount(value)
}

function band(doc: jsPDF, text: string, y: number, x = LEFT, width = WIDTH) {
  doc.setFillColor(...BLUE)
  doc.rect(x, y, width, 4.2, 'F')
  doc.setTextColor(255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.text(text, x + 1.4, y + 2.9)
  doc.setTextColor(20)
  return y + 5.4
}

function drawConsumo(doc: jsPDF, recibo: ReciboFactura, y: number) {
  const alto = 28
  doc.setDrawColor(180)
  doc.rect(LEFT, y, WIDTH, alto)
  doc.setFillColor(...BLUE)
  doc.rect(LEFT, y, WIDTH, 4.2, 'F')
  doc.setTextColor(255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.text('CONSUMO ÚLTIMOS 6 MESES (m³)', LEFT + 1.4, y + 2.9)

  const consumos = recibo.consumos
  const maximo = Math.max(...consumos.map((item) => item.volumen), 0)
  const escala = maximo > 0 ? maximo : 1
  const base = y + 22
  const techo = y + 8
  const slot = (WIDTH - 8) / Math.max(consumos.length, 1)
  doc.setTextColor(20)
  consumos.forEach((item, index) => {
    const barra = (item.volumen / escala) * (base - techo - 1.5)
    const x = LEFT + 4 + index * slot
    const ancho = Math.max(slot - 6, 4)
    doc.setFillColor(...rgb(COLORES_CONSUMO[index % COLORES_CONSUMO.length]))
    if (barra > 0) doc.rect(x, base - barra, ancho, barra, 'F')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(5.5)
    doc.text(formatAmount(item.volumen), x + ancho / 2, base - barra - 0.8, { align: 'center' })
    doc.text(mesCorto(item.mes), x + ancho / 2, base + 2.6, { align: 'center' })
  })

  const columnas = ['Lectura anterior', 'Última lectura', 'Año', 'Mes', 'Dif. lectura (m³)']
  const anchos = [30, 28, 16, 34, 30]
  const valores = [
    amount(recibo.lecturaAnterior),
    amount(recibo.lecturaActual),
    recibo.lecturaActual == null ? '' : String(recibo.anio),
    recibo.lecturaActual == null ? '' : mesLabel(recibo.mes),
    amount(recibo.diferencia),
  ]
  let x = LEFT
  const fila = y + alto
  doc.setDrawColor(180)
  doc.setFontSize(6)
  columnas.forEach((columna, index) => {
    doc.setFillColor(243, 243, 243)
    doc.rect(x, fila, anchos[index], 4, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.text(columna, x + anchos[index] / 2, fila + 2.7, { align: 'center' })
    doc.setFillColor(255, 255, 255)
    doc.rect(x, fila + 4, anchos[index], 4, 'FD')
    doc.setFont('helvetica', 'normal')
    doc.text(valores[index], x + anchos[index] / 2, fila + 6.7, { align: 'center' })
    x += anchos[index]
  })
  return fila + 10
}

function drawBarcode(doc: jsPDF, value: string, x: number, y: number) {
  const bars = code39Bars(value)
  doc.setFillColor(20, 20, 20)
  let cursor = x
  for (const bar of bars) {
    const width = bar.width * 0.22
    if (bar.black) doc.rect(cursor, y, width, 10, 'F')
    cursor += width
  }
}

export function downloadReciboPdf(recibo: ReciboFactura) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5' })
  const periodo = `${mesLabel(recibo.mes)} ${recibo.anio}`
  const predio = [recibo.predio, recibo.numeroPredio].filter(Boolean).join(' ')
  const centro = LEFT + WIDTH / 2
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text(EMISOR_RECIBO.titulo, centro, 8, { align: 'center' })
  doc.setFontSize(7)
  doc.text(EMISOR_RECIBO.lugar, centro, 11.2, { align: 'center' })

  doc.setDrawColor(20)
  doc.roundedRect(LEFT, 13.5, 74, 14, 1.2, 1.2)
  doc.setFontSize(7.5)
  doc.text(`PERIODO:  ${periodo}`, LEFT + 2, 17.2)
  doc.text(`RECIBO N°:  ${recibo.numero}`, LEFT + 2, 20.6)
  doc.setFontSize(7)
  doc.text(recibo.calle.toUpperCase(), LEFT + 2, 24.2)
  doc.setFontSize(9)
  doc.text('RECIBO DE FACTURACION', LEFT + 106, 18.4, { align: 'center' })
  doc.setFontSize(8)
  doc.text('SERVICIO AGUA', LEFT + 106, 22.4, { align: 'center' })

  let y = band(doc, 'DATOS DEL USUARIO Y PREDIO', 29)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  const datos: Array<[string, string, string, string]> = [
    ['CODIGO:', recibo.codigo, 'CP:', recibo.sector],
    ['USUARIO:', recibo.usuario, 'DOCUMENTO:', recibo.documento],
    ['PREDIO:', predio, 'N° CASA:', recibo.numeroPredio],
    ['MANZANA:', recibo.manzana, 'LOTE:', recibo.lote],
  ]
  for (const [leftLabel, leftValue, rightLabel, rightValue] of datos) {
    doc.setFont('helvetica', 'bold')
    doc.text(leftLabel, LEFT + 1.4, y)
    doc.text(rightLabel, LEFT + 72, y)
    doc.setFont('helvetica', 'normal')
    doc.text(leftValue || '—', LEFT + 16, y)
    doc.text(rightValue || '—', LEFT + 92, y)
    y += 3.4
  }

  y += 0.6
  const panelTop = y
  const panelWidth = WIDTH / 2 - 1
  band(doc, 'DATOS DE SUMINISTRO Y CONSUMO', y, LEFT, panelWidth)
  let left = y + 6
  doc.setFontSize(6.5)
  for (const linea of recibo.lineas) {
    doc.text(`Costo servicio S/: ${linea.servicio}`, LEFT + 1.4, left)
    doc.text(formatAmount(linea.costo), LEFT + panelWidth - 1.4, left, { align: 'right' })
    left += 3.2
  }
  doc.text('Lectura actual', LEFT + 1.4, left)
  doc.text(amount(recibo.lecturaActual), LEFT + panelWidth - 1.4, left, { align: 'right' })

  const rightX = LEFT + panelWidth + 2
  doc.setFillColor(...BLUE)
  doc.rect(rightX, panelTop, panelWidth, 4.2, 'F')
  doc.setTextColor(255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.text('IMPORTES FACTURADOS', rightX + 1.4, panelTop + 2.9)
  doc.setTextColor(20)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.5)
  let right = panelTop + 6.4
  doc.text('Volumen (m³)', rightX + 1.4, right)
  doc.text(formatAmount(recibo.volumen), RIGHT - 1.4, right, { align: 'right' })
  right += 3.2
  for (const linea of recibo.lineas) {
    doc.text(`Monto fact. S/: ${linea.servicio}`, rightX + 1.4, right)
    doc.text(formatAmount(linea.monto), RIGHT - 1.4, right, { align: 'right' })
    right += 3.2
  }
  doc.text('Redondeo (S/)', rightX + 1.4, right)
  doc.text('0.00', RIGHT - 1.4, right, { align: 'right' })
  right += 3.4
  doc.setFont('helvetica', 'bold')
  doc.text('Total facturado mes (S/)', rightX + 1.4, right)
  doc.text(formatAmount(recibo.monto), RIGHT - 1.4, right, { align: 'right' })

  y = drawConsumo(doc, recibo, Math.max(left, right) + 2.5)
  doc.setTextColor(...RED)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text(`SALDO ANTERIOR S/:  ${formatAmount(recibo.saldoAnterior)}`, LEFT, y)
  y += 4.2
  doc.setFontSize(6.5)
  const aviso = doc.splitTextToSize(AVISO_RECIBO, WIDTH - 4)
  doc.text(aviso, centro, y, { align: 'center' })
  y += aviso.length * 2.6 + 1.6
  doc.setTextColor(20)
  doc.setFontSize(6.5)
  doc.text(`FECHA DE EMISION: ${formatDate(recibo.fecha)}`, LEFT, y)
  doc.text(`FECHA DE VENCIMIENTO: ${formatDate(recibo.vencimiento)}`, RIGHT, y, { align: 'right' })
  y += 2
  doc.setDrawColor(120)
  doc.setLineDashPattern([0.8, 0.8], 0)
  doc.line(LEFT, y, RIGHT, y)
  doc.setLineDashPattern([], 0)
  y += 2.4

  doc.setDrawColor(20)
  doc.rect(LEFT, y, WIDTH, 26)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.5)
  doc.text(`USUARIO: ${recibo.usuario}`, LEFT + 1.6, y + 4)
  doc.text(`DOCUMENTO: ${recibo.documento || '—'}`, LEFT + 1.6, y + 7.4)
  doc.text(recibo.calle.toUpperCase(), LEFT + 1.6, y + 10.8)
  doc.text(`MANZANA: ${recibo.manzana || '—'}    LOTE: ${recibo.lote || '—'}`, LEFT + 1.6, y + 14.2)
  drawBarcode(doc, recibo.numero, LEFT + 1.6, y + 16)

  const pagarX = LEFT + 76
  doc.rect(pagarX, y + 2, 60, 22)
  doc.text('RECIBO N°', pagarX + 1.6, y + 6)
  doc.text(recibo.numero, RIGHT - 3, y + 6, { align: 'right' })
  doc.text('PERIODO', pagarX + 1.6, y + 10)
  doc.text(periodo, RIGHT - 3, y + 10, { align: 'right' })
  doc.text('TOTAL DEL MES S/', pagarX + 1.6, y + 14)
  doc.text(formatAmount(recibo.monto), RIGHT - 3, y + 14, { align: 'right' })
  doc.setFont('helvetica', 'bold')
  doc.text('TOTAL A PAGAR S/', pagarX + 1.6, y + 19)
  doc.text(formatAmount(recibo.totalPagar), RIGHT - 3, y + 19, { align: 'right' })

  doc.save(`${recibo.numero}.pdf`)
}
