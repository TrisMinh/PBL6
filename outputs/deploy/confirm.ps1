param([switch]$Final)
$ErrorActionPreference='Stop'
$dir=(Resolve-Path outputs/deploy).Path
$file=if($Final){(Resolve-Path 'Bao-cao-PBL6_Trien-khai-he-thong.docx').Path}else{"$dir\review.docx"}
$word=New-Object -ComObject Word.Application
$word.Visible=$false
$word.DisplayAlerts=0
try{
$d=$word.Documents.Open($file,$false,$true,$false)
$d.Repaginate()
$pages=@{}
foreach($b in $d.Bookmarks){if($b.Name -match '^(Deploy|C4|PBL6New|SeqTable|SeqPBL6|V4Ref|GUC|PBL|V14)'){$pages[$b.Name]=$b.Range.Information(1)}}
$pages|ConvertTo-Json|Set-Content "$dir\pages.json" -Encoding utf8
$pages['C4Head0'];$pages['C4Figure2']
$d.ExportAsFixedFormat("$dir\confirmed.pdf",17)
}finally{if($d){$d.Close(0)};$word.Quit()}





