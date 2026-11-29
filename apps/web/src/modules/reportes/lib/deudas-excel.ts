function xml(valor: string) {
  return valor
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function celda(valor: string | number) {
  if (typeof valor === 'number') {
    return `<Cell><Data ss:Type="Number">${valor.toFixed(2)}</Data></Cell>`
  }
  return `<Cell><Data ss:Type="String">${xml(valor)}</Data></Cell>`
}

function fila(valores: Array<string | number>) {
  return `<Row>${valores.map(celda).join('')}</Row>`
}

export function descargarExcel(
  nombre: string,
  titulo: string,
  encabezados: string[],
  filas: Array<Array<string | number>>,
  hoja = 'Deudas',
) {
  const libro = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="${xml(hoja)}">
<Table>
${fila([titulo])}
${fila(encabezados)}
${filas.map(fila).join('\n')}
</Table>
</Worksheet>
</Workbook>`
  const blob = new Blob([libro], { type: 'application/vnd.ms-excel;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = `${nombre}.xls`
  enlace.click()
  URL.revokeObjectURL(url)
}
