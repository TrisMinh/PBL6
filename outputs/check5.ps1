$ErrorActionPreference='Stop'
$dir=(Resolve-Path outputs).Path
$word=New-Object -ComObject Word.Application
$word.Visible=$false
$word.DisplayAlerts=0
try{
$d=$word.Documents.Open("$dir\fitted.docx",$false,$true,$false)
$d.Repaginate()
$pages=@{}
foreach($b in $d.Bookmarks){if($b.Name -notlike '_*'){$pages[$b.Name]=$b.Range.Information(1)}}
$pages | ConvertTo-Json | Set-Content "$dir\fitted.json" -Encoding utf8
$d.ExportAsFixedFormat("$dir\PBL6-ERD-v5.pdf",17,$false,0,3,29,31)
}finally{if($d){$d.Close(0)};$word.Quit()}




