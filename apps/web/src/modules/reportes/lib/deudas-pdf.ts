import { jsPDF } from 'jspdf'

const MARGEN = 10
const ANCHO = 277
const PIE = 200

function texto(valor: string) {
  return valor.replaceAll('³', '3')
}

export function descargarPdfDeudas(
  nombre: string,
  titulo: string,
  subtitulo: string,
  encabezados: string[],
  filas: string[][],
  anchos: number[],
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  let y = 14
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(texto(titulo), MARGEN, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(80)
  doc.text(texto(subtitulo), MARGEN, y)
  doc.setTextColor(20)
  y += 6

  const dibujarEncabezado = () => {
    doc.setFillColor(15, 118, 110)
    doc.rect(MARGEN, y, ANCHO, 7, 'F')
    doc.setTextColor(255)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    let x = MARGEN + 1
    encabezados.forEach((columna, index) => {
      doc.text(texto(columna), x, y + 4.6)
      x += anchos[index] ?? 20
    })
    doc.setTextColor(20)
    doc.setFont('helvetica', 'normal')
    y += 8
  }

  dibujarEncabezado()
  filas.forEach((fila, indice) => {
    const alto = 6
    if (y + alto > PIE) {
      doc.addPage()
      y = 14
      dibujarEncabezado()
    }
    if (indice % 2 === 0) {
      doc.setFillColor(241, 245, 249)
      doc.rect(MARGEN, y - 4, ANCHO, alto, 'F')
    }
    let x = MARGEN + 1
    fila.forEach((celda, index) => {
      const ancho = (anchos[index] ?? 20) - 2
      const linea = doc.splitTextToSize(texto(celda || '—'), Math.max(ancho, 8))[0] ?? ''
      doc.text(linea, x, y)
      x += anchos[index] ?? 20
    })
    y += alto
  })

  doc.save(`${nombre}.pdf`)
}
