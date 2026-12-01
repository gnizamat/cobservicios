import { jsPDF } from 'jspdf'
import { code39Bars } from '@/modules/facturacion/lib/code39'
import { COLORES_CONSUMO } from '@/modules/facturacion/lib/consumo-recibo'
import { AVISO_RECIBO, EMISOR_RECIBO } from '@/modules/facturacion/lib/recibo-document'
import { formatAmount, formatDate, mesCorto, mesLabel } from '@/modules/facturacion/labels'
import type { ReciboFactura } from '@/modules/facturacion/types'

const BLUE: [number, number, number] = [29, 79, 156]
const RED: [number, number, number] = [197, 22, 22]
const INK: [number, number, number] = [26, 26, 26]
const MARGIN = 6
const CONTENT_W = 136
const RIGHT = MARGIN + CONTENT_W

function rgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function amount(value: number | null) {
  if (value == null) return ''
  return formatAmount(value)
}

function fitText(doc: jsPDF, text: string, maxWidth: number) {
  const value = text.trim() || '—'
  if (maxWidth <= 2 || doc.getTextWidth(value) <= maxWidth) return value
  let end = value.length
  while (end > 1 && doc.getTextWidth(`${value.slice(0, end)}…`) > maxWidth) end -= 1
  return `${value.slice(0, end)}…`
}

function band(doc: jsPDF, text: string, y: number, x = MARGIN, width = CONTENT_W) {
  doc.setFillColor(...BLUE)
  doc.rect(x, y, width, 5.4, 'F')
  doc.setTextColor(255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text(fitText(doc, text, width - 3), x + 1.6, y + 3.7)
  doc.setTextColor(...INK)
  return y + 5.4
}

function drawDatos(doc: jsPDF, recibo: ReciboFactura, y: number) {
  const predio = [recibo.predio, recibo.numeroPredio].filter(Boolean).join(' ')
  const filas: Array<[string, string, string, string]> = [
    ['CODIGO:', recibo.codigo, 'CP:', recibo.sector],
    ['USUARIO:', recibo.usuario, 'DOCUMENTO:', recibo.documento],
    ['PREDIO:', predio, 'N° CASA:', recibo.numeroPredio],
    ['MANZANA:', recibo.manzana, 'LOTE:', recibo.lote],
  ]
  const colW = CONTENT_W / 2
  const alto = 4.8 * filas.length + 1.2
  doc.setDrawColor(210)
  doc.rect(MARGIN, y, CONTENT_W, alto)
  filas.forEach((fila, index) => {
    const lineY = y + 4.2 + index * 4.8
    ;[0, 1].forEach((side) => {
      const x = MARGIN + side * colW + 1.6
      const label = fila[side * 2]
      const value = fila[side * 2 + 1]
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.text(label, x, lineY)
      const usado = doc.getTextWidth(label) + 1.4
      doc.setFont('helvetica', 'normal')
      doc.text(fitText(doc, value || '—', colW - usado - 3), x + usado, lineY)
    })
  })
  return y + alto
}

function drawPanels(doc: jsPDF, recibo: ReciboFactura, y: number) {
  const gap = 2
  const panelW = (CONTENT_W - gap) / 2
  const rightX = MARGIN + panelW + gap
  const leftLines = [
    ...recibo.lineas.map((linea) => [`Costo servicio S/: ${linea.servicio}`, formatAmount(linea.costo)] as const),
    ['Lectura actual', amount(recibo.lecturaActual) || '—'] as const,
  ]
  const rightLines = [
    ['Volumen (m³)', formatAmount(recibo.volumen)] as const,
    ...recibo.lineas.map((linea) => [`Monto fact. S/: ${linea.servicio}`, formatAmount(linea.monto)] as const),
    ['Redondeo (S/)', '0.00'] as const,
  ]
  const rows = Math.max(leftLines.length, rightLines.length, 1)
  const body = 2.2 + rows * 4.6 + 6
  const bottom = y + 5.4 + body

  band(doc, 'DATOS DE SUMINISTRO Y CONSUMO', y, MARGIN, panelW)
  band(doc, 'IMPORTES FACTURADOS', y, rightX, panelW)

  function lines(items: ReadonlyArray<readonly [string, string]>, x: number, boldLast = false) {
    let cursor = y + 9.2
    items.forEach((item, index) => {
      const bold = boldLast && index === items.length - 1
      doc.setFont('helvetica', bold ? 'bold' : 'normal')
      doc.setFontSize(8)
      const valueWidth = doc.getTextWidth(item[1]) + 1.2
      doc.text(fitText(doc, item[0], panelW - valueWidth - 3.2), x + 1.6, cursor)
      doc.text(item[1], x + panelW - 1.6, cursor, { align: 'right' })
      cursor += 4.6
    })
    return cursor
  }

  lines(leftLines, MARGIN)
  const afterRight = lines(rightLines, rightX)
  doc.setDrawColor(20)
  doc.setLineWidth(0.2)
  doc.line(rightX + 1.6, afterRight - 1.2, rightX + panelW - 1.6, afterRight - 1.2)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('Total facturado mes (S/)', rightX + 1.6, afterRight + 2.2)
  doc.text(formatAmount(recibo.monto), rightX + panelW - 1.6, afterRight + 2.2, { align: 'right' })

  doc.setDrawColor(190)
  doc.setLineWidth(0.15)
  doc.rect(MARGIN, y, panelW, bottom - y)
  doc.rect(rightX, y, panelW, bottom - y)
  return bottom + 2
}

function drawConsumo(doc: jsPDF, recibo: ReciboFactura, y: number) {
  const plotTop = y + 5.4
  const plotH = 30
  const base = plotTop + 22
  doc.setFillColor(...BLUE)
  doc.rect(MARGIN, y, CONTENT_W, 5.4, 'F')
  doc.setTextColor(255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('CONSUMO ÚLTIMOS 6 MESES (m³)', MARGIN + 1.6, y + 3.7)

  const consumos = recibo.consumos
  const maximo = Math.max(...consumos.map((item) => item.volumen), 0)
  const escala = maximo > 0 ? maximo : 1
  const slot = (CONTENT_W - 8) / Math.max(consumos.length, 1)
  doc.setTextColor(...INK)
  consumos.forEach((item, index) => {
    const barra = (item.volumen / escala) * 16
    const ancho = Math.min(slot - 5, 12)
    const x = MARGIN + 6 + index * slot
    doc.setFillColor(...rgb(COLORES_CONSUMO[index % COLORES_CONSUMO.length]))
    if (barra > 0) doc.rect(x, base - barra, ancho, barra, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.text(formatAmount(item.volumen), x + ancho / 2, base - Math.max(barra, 3.6) - 1.2, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(mesCorto(item.mes), x + ancho / 2, base + 4.2, { align: 'center' })
  })
  doc.setDrawColor(180)
  doc.setLineWidth(0.2)
  doc.line(MARGIN + 4, base, RIGHT - 4, base)

  const columnas = ['Lectura anterior', 'Última lectura', 'Año', 'Mes', 'Dif. lectura (m³)']
  const anchos = [34, 30, 16, 28, 28]
  const valores = [
    amount(recibo.lecturaAnterior),
    amount(recibo.lecturaActual),
    recibo.lecturaActual == null ? '' : String(recibo.anio),
    recibo.lecturaActual == null ? '' : mesLabel(recibo.mes),
    amount(recibo.diferencia),
  ]
  let x = MARGIN
  const fila = plotTop + plotH
  doc.setFontSize(7.5)
  columnas.forEach((columna, index) => {
    doc.setFillColor(243, 243, 243)
    doc.setDrawColor(190)
    doc.rect(x, fila, anchos[index], 6, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.text(fitText(doc, columna, anchos[index] - 1.4), x + anchos[index] / 2, fila + 4, { align: 'center' })
    doc.setFillColor(255, 255, 255)
    doc.rect(x, fila + 6, anchos[index], 6, 'FD')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(fitText(doc, valores[index] || '—', anchos[index] - 1.4), x + anchos[index] / 2, fila + 10, {
      align: 'center',
    })
    doc.setFontSize(7.5)
    x += anchos[index]
  })
  doc.setDrawColor(190)
  doc.rect(MARGIN, y, CONTENT_W, fila + 12 - y)
  return fila + 14
}

function drawBarcode(doc: jsPDF, value: string, x: number, y: number, maxWidth: number) {
  const bars = code39Bars(value)
  const units = bars.reduce((sum, bar) => sum + bar.width, 0)
  const scale = Math.min(0.28, maxWidth / Math.max(units, 1))
  doc.setFillColor(20, 20, 20)
  let cursor = x
  for (const bar of bars) {
    const width = bar.width * scale
    if (bar.black) doc.rect(cursor, y, width, 8, 'F')
    cursor += width
  }
}

export function downloadReciboPdf(recibo: ReciboFactura) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5' })
  const periodo = `${mesLabel(recibo.mes)} ${recibo.anio}`
  const centro = MARGIN + CONTENT_W / 2

  doc.setTextColor(...INK)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text(EMISOR_RECIBO.titulo, centro, 9, { align: 'center' })
  doc.setFontSize(8)
  doc.text(EMISOR_RECIBO.lugar, centro, 13, { align: 'center' })

  doc.setDrawColor(26)
  doc.setLineWidth(0.3)
  doc.roundedRect(MARGIN, 16, 78, 18, 1.2, 1.2)
  doc.setFontSize(8.5)
  doc.text(`PERIODO:  ${periodo}`, MARGIN + 2.4, 21)
  doc.text(`RECIBO N°:  ${recibo.numero}`, MARGIN + 2.4, 25.4)
  doc.setFontSize(8)
  doc.text(fitText(doc, recibo.calle.toUpperCase(), 73), MARGIN + 2.4, 30)
  const tituloX = MARGIN + 80 + (CONTENT_W - 80) / 2
  doc.setFontSize(11)
  doc.text('RECIBO DE', tituloX, 22.2, { align: 'center' })
  doc.text('FACTURACION', tituloX, 27, { align: 'center' })
  doc.setFontSize(9)
  doc.text('SERVICIO AGUA', tituloX, 31.4, { align: 'center' })

  let y = band(doc, 'DATOS DEL USUARIO Y PREDIO', 37)
  y = drawDatos(doc, recibo, y) + 2.2
  y = drawPanels(doc, recibo, y) + 1.6
  y = drawConsumo(doc, recibo, y)

  doc.setTextColor(...RED)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text(`SALDO ANTERIOR S/:  ${formatAmount(recibo.saldoAnterior)}`, MARGIN, y + 1)
  y += 5.4
  doc.setFontSize(8)
  const aviso = doc.splitTextToSize(AVISO_RECIBO, CONTENT_W - 4)
  doc.text(aviso, centro, y, { align: 'center' })
  y += aviso.length * 3.5 + 1.4
  doc.setTextColor(...INK)
  doc.setFontSize(8)
  doc.text(`FECHA DE EMISION: ${formatDate(recibo.fecha)}`, MARGIN, y)
  doc.text(`FECHA DE VENCIMIENTO: ${formatDate(recibo.vencimiento)}`, RIGHT, y, { align: 'right' })
  y += 2.2
  doc.setDrawColor(120)
  doc.setLineDashPattern([0.8, 0.8], 0)
  doc.line(MARGIN, y, RIGHT, y)
  doc.setLineDashPattern([], 0)
  y += 2.4

  const stubH = 32
  doc.setDrawColor(26)
  doc.setLineWidth(0.3)
  doc.rect(MARGIN, y, CONTENT_W, stubH)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  const stubTextW = 72
  doc.text(fitText(doc, `USUARIO: ${recibo.usuario}`, stubTextW), MARGIN + 2, y + 5)
  doc.text(fitText(doc, `DOCUMENTO: ${recibo.documento || '—'}`, stubTextW), MARGIN + 2, y + 9.4)
  doc.text(fitText(doc, recibo.calle.toUpperCase(), stubTextW), MARGIN + 2, y + 13.8)
  doc.text(`MANZANA: ${recibo.manzana || '—'}    LOTE: ${recibo.lote || '—'}`, MARGIN + 2, y + 18.2)
  drawBarcode(doc, recibo.numero, MARGIN + 2, y + 20.4, 70)

  const pagarX = MARGIN + 78
  doc.rect(pagarX, y + 3, 56, 26)
  const payRows: Array<[string, string, boolean]> = [
    ['RECIBO N°', recibo.numero, false],
    ['PERIODO', periodo, false],
    ['TOTAL DEL MES S/', formatAmount(recibo.monto), false],
    ['TOTAL A PAGAR S/', formatAmount(recibo.totalPagar), true],
  ]
  payRows.forEach((row, index) => {
    const rowY = y + 8 + index * 5.4
    if (row[2]) {
      doc.setDrawColor(26)
      doc.line(pagarX, rowY - 3.6, pagarX + 56, rowY - 3.6)
    }
    doc.setFont('helvetica', row[2] ? 'bold' : 'normal')
    doc.setFontSize(row[2] ? 8.5 : 8)
    doc.text(row[0], pagarX + 1.8, rowY)
    doc.text(row[1], pagarX + 54.2, rowY, { align: 'right' })
  })

  doc.save(`${recibo.numero}.pdf`)
}
