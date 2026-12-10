$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech

$outDir = 'C:\Users\11813\.gemini\antigravity\scratch\stickman-3d-demo\episodes\pepsi-navy\tts'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$beats = @(
  @{ id = 'beat1'; text = '1989年，一家卖汽水的公司，竟然拥有了世界第六大海军！' },
  @{ id = 'beat2'; text = '当时苏联人狂爱喝百事可乐，但手里根本没有美元付账！' },
  @{ id = 'beat3'; text = '百事老板正发愁，苏联大佬大手一挥：没钱，我们用军舰抵债！' },
  @{ id = 'beat4'; text = '十七艘潜艇、一艘巡洋舰外加驱逐舰，打包全换成了可乐糖浆！' },
  @{ id = 'beat5'; text = '消息一出白宫直接傻眼，百事总裁却笑称：我们裁军比你们快多了！' },
  @{ id = 'beat6'; text = '可惜这支汽水舰队没打过一仗，最后全被百事当废铁卖了换钱！' }
)

$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.SelectVoice('Microsoft Huihui Desktop')
$synth.Rate = 2
$synth.Volume = 100

$results = @()
foreach ($b in $beats) {
  $wavPath = Join-Path $outDir ($b.id + '.wav')
  $synth.SetOutputToWaveFile($wavPath)
  $synth.Speak($b.text)
  $synth.SetOutputToNull()

  $bytes = [System.IO.File]::ReadAllBytes($wavPath)
  $sampleRate = [BitConverter]::ToInt32($bytes, 24)
  $byteRate = [BitConverter]::ToInt32($bytes, 28)
  $dataSize = 0
  for ($i = 12; $i -lt ($bytes.Length - 8); $i++) {
    if ($bytes[$i] -eq 100 -and $bytes[$i+1] -eq 97 -and $bytes[$i+2] -eq 116 -and $bytes[$i+3] -eq 97) {
      $dataSize = [BitConverter]::ToInt32($bytes, $i + 4)
      break
    }
  }
  $dur = [Math]::Round($dataSize / [double]$byteRate, 3)
  $results += [PSCustomObject]@{
    id = $b.id
    text = $b.text
    file = $wavPath
    duration = $dur
    sampleRate = $sampleRate
  }
}

$json = $results | ConvertTo-Json -Depth 3
$metaPath = Join-Path $outDir 'beats.json'
[System.IO.File]::WriteAllText($metaPath, $json, [System.Text.Encoding]::UTF8)
Write-Output $json
