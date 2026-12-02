$ErrorActionPreference = 'Stop'

# Build "Panduan Penggunaan Wed-Inv" demo video (Windows PowerShell)
# Requirements: ffmpeg, edge-tts (pip install edge-tts), Node.js + Playwright
#   npm i -D playwright ; npx playwright install chromium
# Usage: powershell -ExecutionPolicy Bypass -File .\build.ps1

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

New-Item -ItemType Directory -Force -Path frames/scenes,audio,tmp | Out-Null

$Voice = if ($env:VOICE) { $env:VOICE } else { 'id-ID-ArdiNeural' }
$Rate  = if ($env:RATE)  { $env:RATE }  else { '+0%' }
$Fps   = 30

$Scenes = @('01-hook','02-pilih-desain','03-isi-detail','04-personalisasi','05-pratinjau-simpan','06-terbitkan-bagikan','07-selesai')
$Durs   = @(4,6,6,8,5,8,4)

Write-Host "[1/4] Render scene HTML -> PNG (1920x1080)"
foreach ($s in $Scenes) {
  Write-Host "  - $s"
  $uri = "file:///" + ($Root -replace '\\','/') + "/scenes/$s.html"
  npx --yes playwright screenshot --browser=chromium --viewport-size=1920,1080 $uri "frames/scenes/$s.png"
}

Write-Host "[2/4] Generate narration audio (edge-tts)"
foreach ($s in $Scenes) {
  Write-Host "  - $s ($Voice)"
  edge-tts --voice $Voice --rate=$Rate --file "narration/$s.txt" --write-media "audio/$s.mp3"
}

Write-Host "[3/4] Build per-scene video segments"
$list = @()
for ($i = 0; $i -lt $Scenes.Count; $i++) {
  $s = $Scenes[$i]; $d = $Durs[$i]
  ffmpeg -y -loop 1 -t $d -i "frames/scenes/$s.png" -i "audio/$s.mp3" `
    -vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,format=yuv420p,fps=$Fps" `
    -af "apad,atrim=0:$d,asetpts=PTS-STARTPTS" `
    -c:v libx264 -preset medium -crf 20 -c:a aac -b:a 192k -shortest `
    "tmp/$s.mp4"
  $list += "file '$Root/tmp/$s.mp4'"
}
[IO.File]::WriteAllLines("$Root/tmp/list.txt", $list)

Write-Host "[4/4] Concatenate -> output.mp4"
ffmpeg -y -f concat -safe 0 -i "tmp/list.txt" -c copy "output.mp4"

Write-Host "Done: $Root\output.mp4"
