$ErrorActionPreference='Stop'
$target='C:\Users\ignac\OneDrive\Documentos\Antigravity\Gestion proyectos\tmp\specialty-pdf'
$excel=New-Object -ComObject Excel.Application
$excel.Visible=$false
$excel.DisplayAlerts=$false
$excel.AutomationSecurity=3
$result=@{}
try {
 foreach($type in @('ejecucion','topografia')) {
  $name=if($type -eq 'ejecucion'){'RG-OP-01-02 Protocolo Entrega pila-1.xlsx'}else{'RG-OP-12-01 Protocolo Topografico.xlsx'}
  $book=$excel.Workbooks.Open(('C:\Users\ignac\Downloads\'+$name),0,$true)
  try {
   $sheet=$book.Worksheets.Item(1)
   for($i=$sheet.Shapes.Count;$i -ge 1;$i--){$sheet.Shapes.Item($i).Delete()}
   if($type -eq 'ejecucion') {
    $ranges=@('D6:H6','K6:O6','D7:H7','K7:O7','D8:H8','K8:L8','O8','D11:E11','H11','K11','O11','D12:E12','H12','K12','O12','C18:H37','J18:O37','E38','J38','O38','C41:H43','J41:O43','F47','J47','B48:D48','G48:H48','K48:M48','B50:D50','G50:H50','K50:M50','B52:D52','G52:H52','K52:M52','E49:F52','I49:J52','N49:O52')
    foreach($range in $ranges){$sheet.Range($range).ClearContents()}
    foreach($range in @('R6:V6','Y6:AC6','R7:V7','Y7:AC7','R8:V8','Y8:Z8','AC8','T47','X47','P48:R48','U48:V48','Y48:AA48','P50:R50','U50:V50','Y50:AA50','P52:R52','U52:V52','Y52:AA52','S49:T52','W49:X52','AB49:AC52')){$sheet.Range($range).ClearContents()}
    $blocks=@(@(2,15,53),@(16,29,53))
   }else{
    foreach($range in @('C24:K54','B55','N16:P21','T16:V21')){$sheet.Range($range).ClearContents()}
    $blocks=@(@(2,11,56),@(12,22,56))
   }
   $pages=@()
   foreach($block in $blocks){
    $area=$sheet.Range($sheet.Cells.Item(1,$block[0]),$sheet.Cells.Item($block[2],$block[1]))
    $cells=@{}
    for($row=1;$row -le $block[2];$row++){for($col=$block[0];$col -le $block[1];$col++){
     $cell=$sheet.Cells.Item($row,$col);$merge=$cell.MergeArea
     $address=$cell.Address($false,$false)
     $cells[$address]=@([double]($merge.Left-$area.Left),[double]($merge.Top-$area.Top),[double]$merge.Width,[double]$merge.Height)
    }}
    $pages+=@{width=[double]$area.Width;height=[double]$area.Height;cells=$cells}
   }
   $sheet.ExportAsFixedFormat(0,(Join-Path $target ('clean-'+$type+'.pdf')))
   $result[$type]=$pages
  } finally {$book.Close($false)}
 }
 $result|ConvertTo-Json -Depth 7 -Compress
}finally{$excel.Quit();[Runtime.InteropServices.Marshal]::ReleaseComObject($excel)|Out-Null}
