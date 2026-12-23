$ErrorActionPreference='Stop'
$dir=(Resolve-Path outputs).Path
$word=New-Object -ComObject Word.Application
$word.Visible=$false
$word.DisplayAlerts=0
try{
$d=$word.Documents.Open("$dir\spaced.docx",$false,$true,$false)
$d.Repaginate()
$pages=@{}
foreach($b in $d.Bookmarks){if($b.Name -notlike '_*'){$pages[$b.Name]=$b.Range.Information(1)}}
$pages | ConvertTo-Json | Set-Content "$dir\spaced.json" -Encoding utf8
$pages["V4Ref40085"]; $d.ExportAsFixedFormat("$dir\preview6.pdf",17,$false,0,3,28,34)
}finally{if($d){$d.Close(0)};$word.Quit()}





