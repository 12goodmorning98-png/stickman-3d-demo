$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech

$outDir = 'C:\Users\11813\.gemini\antigravity\scratch\stickman-3d-demo\audio\tts'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$beats = @(
  @{ id = 'beat1'; text = '1925年，有个狠人，居然把埃菲尔铁塔给卖了！' },
  @{ id = 'beat2'; text = '他伪造政府红头文件，约来全巴黎最大的废铁老板。' },
  @{ id = 'beat3'; text = '他说铁塔年久失修，政府决定秘密拆掉，按斤卖废铁！' },
  @{ id = 'beat4'; text = '老板一听，七千吨顶级钢铁？当场掏出巨款现金抢购！' },
  @{ id = 'beat5'; text = '骗子卷钱光速跑路，老板却因为太丢人，根本不敢报警！' },
  @{ id = 'beat6'; text = '最离谱的是，一个月后他又回来，把铁塔再卖了一次！' }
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

  # Read WAV header to compute exact duration
  $bytes = [System.IO.File]::ReadAllBytes($wavPath)
  $sampleRate = [BitConverter]::ToInt32($bytes, 24)
  $byteRate = [BitConverter]::ToInt32($bytes, 28)
  # Find 'data' chunk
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
