import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import ffmpegPath from 'ffmpeg-static';

const ROOT = 'C:\\Users\\11813\\.gemini\\antigravity\\scratch\\stickman-3d-demo';
const OUT_DIR = path.join(ROOT, 'web-audio');
const TMP_DIR = path.join(ROOT, 'audio', 'web_tmp');
const SR = 44100;

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

// Exact beat start timestamps from index.html TIMELINE so voiceover aligns 1:1 with animation & captions!
const BEATS_ZH = [
  { id: 'b1', start: 0.25, text: '1925年，有个狠人，居然把埃菲尔铁塔给卖了！' },
  { id: 'b2', start: 4.59, text: '他伪造政府红头文件，约来巴黎最大的废铁老板。' },
  { id: 'b3', start: 8.88, text: '他说铁塔年久失修，政府决定秘密拆掉，按斤卖废铁！' },
  { id: 'b4', start: 13.66, text: '老板一听，七千吨顶级钢铁？当场掏出巨款现金抢购！' },
  { id: 'b5', start: 18.88, text: '骗子卷钱光速跑路，老板却因为太丢人，根本不敢报警！' },
  { id: 'b6', start: 23.93, text: '最离谱的是，一个月后他又回来，把铁塔再卖了一次！' }
];

const BEATS_EN = [
  { id: 'b1', start: 0.25, text: 'In 1925, one bold conman actually sold the Eiffel Tower!' },
  { id: 'b2', start: 4.59, text: 'He forged official government papers and invited Paris biggest scrap metal dealers.' },
  { id: 'b3', start: 8.88, text: 'He claimed the tower was rusting away, and the city was secretly selling it for scrap!' },
  { id: 'b4', start: 13.66, text: 'Seven thousand tons of steel? One dealer slammed down a briefcase of cash on the spot!' },
  { id: 'b5', start: 18.88, text: 'The conman vanished with the money, and the victim was too embarrassed to call the police!' },
  { id: 'b6', start: 23.93, text: 'The wildest part? One month later he came back and sold the Eiffel Tower a second time!' }
];

function readWavMonoFloat(filePath) {
  const buf = fs.readFileSync(filePath);
  const channels = buf.readUInt16LE(22);
  const bits = buf.readUInt16LE(34);
  let off = -1, size = 0;
  for (let i = 12; i < buf.length - 8; i++) {
    if (buf[i] === 0x64 && buf[i + 1] === 0x61 && buf[i + 2] === 0x74 && buf[i + 3] === 0x61) {
      size = buf.readUInt32LE(i + 4); off = i + 8; break;
    }
  }
  const bps = bits / 8;
  const frames = Math.floor(Math.min(size, buf.length - off) / (bps * channels));
  const out = new Float32Array(frames);
  for (let i = 0; i < frames; i++) out[i] = buf.readInt16LE(off + i * channels * bps) / 32768;
  return out;
}

function trimSil(samples, sr) {
  let s = 0, e = samples.length - 1;
  while (s < e && Math.abs(samples[s]) < 0.012) s++;
  while (e > s && Math.abs(samples[e]) < 0.012) e--;
  return samples.slice(Math.max(0, s - Math.floor(sr * 0.02)), Math.min(samples.length, e + Math.floor(sr * 0.04)));
}

function writeMonoWav(filePath, data, sr) {
  const buf = Buffer.alloc(44 + data.length * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + data.length * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i++) {
    buf.writeInt16LE(Math.round(Math.max(-0.98, Math.min(0.98, Math.tanh(data[i]))) * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buf);
}

async function buildTrack(voice, rate, pitch, beats, outMp3Name) {
  console.log('Synthesizing web track:', outMp3Name, 'with', voice);
  const totalSec = 29.277;
  const mix = new Float32Array(Math.ceil(totalSec * SR));

  for (let i = 0; i < beats.length; i++) {
    const b = beats[i];
    const nextStart = i < beats.length - 1 ? beats[i + 1].start - 0.08 : totalSec - 0.1;
    const maxSlot = Math.max(1.0, nextStart - b.start);

    const mp3 = path.join(TMP_DIR, `${outMp3Name}_${b.id}.mp3`);
    const wav = path.join(TMP_DIR, `${outMp3Name}_${b.id}.wav`);
    if (!fs.existsSync(mp3) || fs.statSync(mp3).size < 2000) {
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          if (attempt > 0) await new Promise((r) => setTimeout(r, 1200 * attempt));
          const tts = new MsEdgeTTS();
          await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
          const { audioStream } = tts.toStream(b.text, { rate, pitch });
          const chunks = [];
          for await (const c of audioStream) chunks.push(c);
          fs.writeFileSync(mp3, Buffer.concat(chunks));
          try { tts.close(); } catch {}
          await new Promise((r) => setTimeout(r, 350));
          break;
        } catch (err) {
          if (attempt === 4) throw err;
        }
      }
    }

    execFileSync(ffmpegPath, ['-y', '-i', mp3, '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_s16le', wav], { stdio: 'ignore' });
    let samples = trimSil(readWavMonoFloat(wav), SR);
    const dur = samples.length / SR;

    // Gentle speed fit ONLY if slightly longer than its beat window so beats never overlap
    if (dur > maxSlot) {
      const tempo = Math.min(1.35, dur / maxSlot);
      const fitWav = path.join(TMP_DIR, `${outMp3Name}_${b.id}_fit.wav`);
      execFileSync(ffmpegPath, ['-y', '-i', wav, '-filter:a', `atempo=${tempo.toFixed(3)}`, '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_s16le', fitWav], { stdio: 'ignore' });
      samples = trimSil(readWavMonoFloat(fitWav), SR);
    }

    const idx0 = Math.floor(b.start * SR);
    for (let j = 0; j < samples.length && idx0 + j < mix.length; j++) {
      mix[idx0 + j] += samples[j] * 1.15;
    }
    console.log(`  ${b.id}: ${(samples.length / SR).toFixed(2)}s @ ${b.start}s`);
  }

  const fullWav = path.join(TMP_DIR, `${outMp3Name}_full.wav`);
  const outMp3 = path.join(OUT_DIR, outMp3Name);
  writeMonoWav(fullWav, mix, SR);
  execFileSync(ffmpegPath, ['-y', '-i', fullWav, '-c:a', 'libmp3lame', '-b:a', '96k', outMp3], { stdio: 'ignore' });
  const kb = (fs.statSync(outMp3).size / 1024).toFixed(1);
  console.log(`DONE ${outMp3} (${kb} KB)`);
}

async function main() {
  if (!fs.existsSync(path.join(OUT_DIR, 'eiffel_zh.mp3'))) {
    await buildTrack('zh-CN-YunxiNeural', '+12%', '+2Hz', BEATS_ZH, 'eiffel_zh.mp3');
  }
  await buildTrack('en-US-AndrewMultilingualNeural', '+12%', '+2Hz', BEATS_EN, 'eiffel_en.mp3');
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
