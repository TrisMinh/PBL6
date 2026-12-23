$ErrorActionPreference='Stop'
$dir=(Resolve-Path outputs).Path
$word=New-Object -ComObject Word.Application
$word.Visible=$false
$word.DisplayAlerts=0
try{
$d=$word.Documents.Open("$dir\report.docx",$false,$true,$false)
$d.Repaginate()
$pages=@{}
foreach($b in $d.Bookmarks){if($b.Name -like 'V4Ref*'){$pages[$b.Name]=$b.Range.Information(1)}}
$pages | ConvertTo-Json | Set-Content "$dir\pages.json" -Encoding utf8
$d.ExportAsFixedFormat("$dir\check.pdf",17,$false,0,3,26,40)
}finally{if($d){$d.Close(0)};$word.Quit()}
