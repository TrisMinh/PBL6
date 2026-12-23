$ErrorActionPreference='Stop'
$dir=(Resolve-Path outputs).Path
$word=New-Object -ComObject Word.Application
$word.Visible=$false
$word.DisplayAlerts=0
try{
$d=$word.Documents.Open("$dir\spaced.docx",$false,$true,$false)
$d.Repaginate()
$pages=@{}


$pages["V4Ref40085"]; $d.ExportAsFixedFormat("$dir\tables6.pdf",17,$false,0,3,128,131)
}finally{if($d){$d.Close(0)};$word.Quit()}






