$ErrorActionPreference = 'Stop'
$target = 'C:\Users\ignac\OneDrive\Documentos\Antigravity\Gestion proyectos\tmp\specialty-pdf'
$excel = New-Object -ComObject Excel.Application
$excel.Visible = $false
$excel.DisplayAlerts = $false
$excel.AutomationSecurity = 3
try {
  foreach ($item in @(@('RG-OP-01-02 Protocolo Entrega pila-1.xlsx','original-ejecucion.pdf'),@('RG-OP-12-01 Protocolo Topografico.xlsx','original-topografia.pdf'))) {
    $book = $excel.Workbooks.Open(('C:\Users\ignac\Downloads\' + $item[0]),0,$true)
    try { $book.Worksheets.Item(1).ExportAsFixedFormat(0,(Join-Path $target $item[1])) } finally { $book.Close($false) }
  }
} finally { $excel.Quit(); [Runtime.InteropServices.Marshal]::ReleaseComObject($excel) | Out-Null }
