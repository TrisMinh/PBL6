param([switch]$Final)
$ErrorActionPreference='Stop'
$dir=(Resolve-Path outputs/Architecture).Path
$file=if($Final){(Resolve-Path 'Bao-cao-PBL6_Kien-truc-he-thong.docx').Path}else{"$dir\review.docx"}
$word=New-Object -ComObject Word.Application
$word.Visible=$false
$word.DisplayAlerts=0
try{
$d=$word.Documents.Open($file,$false,$true,$false)
$d.Repaginate()
$pages=@{}

$pages|ConvertTo-Json|Set-Content "$dir\pages.json" -Encoding utf8
$pages['C4Head0'];$pages['C4Figure2']
$d.ExportAsFixedFormat("$dir\proof.pdf",17,$false,0,3,12,14)
}finally{if($d){$d.Close(0)};$word.Quit()}




