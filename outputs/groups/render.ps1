param([switch]$Final)
$ErrorActionPreference='Stop'
$dir=(Resolve-Path outputs/groups).Path
$file=if($Final){(Resolve-Path 'Bao-cao-PBL6_Dac-ta-chi-tiet-Sequence-GUC.docx').Path}else{"$dir\review.docx"}
$word=New-Object -ComObject Word.Application
$word.Visible=$false
$word.DisplayAlerts=0
try{
$d=$word.Documents.Open($file,$false,$true,$false)
$d.Repaginate()
$pages=@{}
foreach($b in $d.Bookmarks){if($b.Name -match '^(PBL6New|SeqTable|SeqPBL6|V4Ref|GUC|PBL|V14)'){$pages[$b.Name]=$b.Range.Information(1)}}
$pages|ConvertTo-Json|Set-Content "$dir\pages.json" -Encoding utf8
$pages['SeqPBL612'];$pages['SeqPBL627']
$d.ExportAsFixedFormat("$dir\proof.pdf",17)
}finally{if($d){$d.Close(0)};$word.Quit()}

