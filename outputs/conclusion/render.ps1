param([switch]$Final)
$ErrorActionPreference='Stop'
$dir=(Resolve-Path outputs/conclusion).Path
$file=if($Final){(Resolve-Path 'Bao-cao-PBL6_Ket-luan.docx').Path}else{"$dir\review.docx"}
$word=New-Object -ComObject Word.Application
$word.Visible=$false
$word.DisplayAlerts=0
try{
$d=$word.Documents.Open($file,$false,$true,$false)
$d.Repaginate()
$pages=@{}; $d.ComputeStatistics(2)
foreach($b in @($d.Bookmarks.Item("PBL6New1077"))){if($b.Name -match '^(Deploy|C4|PBL6New|SeqTable|SeqPBL6|V4Ref|GUC|PBL|V14)'){$pages[$b.Name]=$b.Range.Information(1)}}
$pages|ConvertTo-Json|Set-Content "$dir\pages.json" -Encoding utf8
$pages['C4Head0'];$pages['C4Figure2']
$d.ExportAsFixedFormat("$dir\Ket-luan.pdf",17,$false,0,3,99,99)
}finally{if($d){$d.Close(0)};$word.Quit()}






