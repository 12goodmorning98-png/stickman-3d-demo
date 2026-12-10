import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import ffmpegPath from 'ffmpeg-static';

const DIR = 'C:\\Users\\11813\\.gemini\\antigravity\\scratch\\stickman-3d-demo\\episodes\\highway-scam';
const TTS_DIR = path.join(DIR, 'tts');
const OUT_WAV = path.join(DIR, 'mixed.wav');
const OUT_TIMELINE = path.join(DIR, 'timeline.json');
const SR = 44100;

fs.mkdirSync(TTS_DIR, { recursive: true });

// Punchy 6-scene @styxscales-style script with rapid 1-3 word pop-in cues + Chinese subtitle line!
const SCRIPT = [
  {
    id: 'scene1',
    text: 'This guy faked twelve car crashes in one year, and got paid every single time!',
    cues: [
      { en: 'This guy faked', hl: 'faked', zh: '这哥们一年内', r: 0.28 },
      { en: '12 CAR CRASHES', hl: '12 CAR CRASHES', zh: '故意制造12起车祸', r: 0.34 },
      { en: 'and got PAID!', hl: 'PAID!', zh: '每次都赚得盆满钵满！', r: 0.38 }
    ]
  },
  {
    id: 'scene2',
    text: 'His trick was simple: slam the brakes in traffic, grab his neck, and scream whiplash!',
    cues: [
      { en: 'His trick?', hl: 'trick?', zh: '他的套路很简单：', r: 0.22 },
      { en: 'SLAM the brakes', hl: 'SLAM', zh: '车流中猛踩急刹', r: 0.30 },
      { en: 'grab his neck,', hl: 'neck,', zh: '捂着脖子装惨', r: 0.24 },
      { en: 'scream WHIPLASH!', hl: 'WHIPLASH!', zh: '大喊脖子撞伤了！', r: 0.24 }
    ]
  },
  {
    id: 'scene3',
    text: 'Insurance companies hated court, so they just wired him fifty grand to shut up!',
    cues: [
      { en: 'Insurers hated court', hl: 'court', zh: '保险公司嫌打官司麻烦', r: 0.36 },
      { en: 'wired him $50K', hl: '$50K', zh: '直接打款五万美元', r: 0.34 },
      { en: 'just to shut up!', hl: 'shut up!', zh: '花钱买清净！', r: 0.30 }
    ]
  },
  {
    id: 'scene4',
    text: 'By crash number twelve, he bought a neon-green supercar and felt untouchable!',
    cues: [
      { en: 'By crash #12,', hl: '#12,', zh: '碰瓷到第12次时，', r: 0.28 },
      { en: 'a NEON SUPERCAR', hl: 'NEON SUPERCAR', zh: '他提了辆荧光绿超跑', r: 0.38 },
      { en: 'felt untouchable!', hl: 'untouchable!', zh: '觉得自己天下无敌！', r: 0.34 }
    ]
  },
  {
    id: 'scene5',
    text: 'Until crash number thirteen, when he brake-checked an unmarked police SUV with a 4K dashcam!',
    cues: [
      { en: 'Until crash #13...', hl: '#13...', zh: '直到第13次碰瓷……', r: 0.26 },
      { en: 'an UNMARKED COP!', hl: 'UNMARKED COP!', zh: '竟逼停了便衣警车！', r: 0.38 },
      { en: 'with a 4K DASHCAM!', hl: '4K DASHCAM!', zh: '还自带4K行车记录仪！', r: 0.36 }
    ]
  },
  {
    id: 'scene6',
    text: 'Instead of fifty grand, the judge handed him five years in prison, all caught in 4K!',
    cues: [
      { en: 'Instead of $50K,', hl: '$50K,', zh: '赔偿金一分没拿到，', r: 0.30 },
      { en: '5 YEARS IN PRISON', hl: '5 YEARS', zh: '法官直接判他五年牢饭', r: 0.38 },
      { en: 'all caught in 4K!', hl: '4K!', zh: '全程4K高清铁证如山！', r: 0.32 }
    ]
  }
];

function readWavMonoFloat(buf) {
  const channels = buf.readUInt16LE(22);
  const sampleRate = buf.readUInt32LE(24);
  const bitsPerSample = buf.readUInt16LE(34);
  let dataOffset = -1, dataSize = 0;
  for (let i = 12; i < buf.length - 8; i++) {
    if (buf[i] === 0x64 && buf[i + 1] === 0x61 && buf[i + 2] === 0x74 && buf[i + 3] === 0x61) {
      dataSize = buf.readUInt32LE(i + 4);
      dataOffset = i + 8;
      break;
    }
  }
  const bps = bitsPerSample / 8;
  const frames = Math.floor(Math.min(dataSize, buf.length - dataOffset) / (bps * channels));
  const mono = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    let s = 0;
    for (let c = 0; c < channels; c++) s += buf.readInt16LE(dataOffset + (i * channels + c) * bps) / 32768;
    mono[i] = s / channels;
  }
  return { mono, sampleRate };
}

// Aggressive silence-cutting (per @styxscales step 2: "cut the silences in the voiceover")!
function cutSilences(samples, sr) {
  const win = Math.floor(sr * 0.02); // 20ms window
  const out = [];
  let silentRuns = 0;
  const maxSilentWins = 3; // cap any internal pause to 60ms!
  for (let i = 0; i < samples.length; i += win) {
    let peak = 0;
    const end = Math.min(samples.length, i + win);
    for (let j = i; j < end; j++) {
      const a = Math.abs(samples[j]);
      if (a > peak) peak = a;
    }
    if (peak < 0.016) {
      silentRuns++;
      if (silentRuns <= maxSilentWins && out.length > 0) {
        for (let j = i; j < end; j++) out.push(samples[j]);
      }
    } else {
      silentRuns = 0;
      for (let j = i; j < end; j++) out.push(samples[j]);
    }
  }
  // Trim trailing silence cleanly
  let last = out.length - 1;
  while (last > 0 && Math.abs(out[last]) < 0.014) last--;
  return new Float32Array(out.slice(0, Math.min(out.length, last + Math.floor(sr * 0.04))));
}

function addMix(L, R, startTime, genFn, durSec, gain = 1.0, pan = 0) {
  const startIdx = Math.floor(startTime * SR), len = Math.floor(durSec * SR);
  const gL = gain * Math.cos(((pan + 1) * Math.PI) / 4), gR = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= L.length) continue;
    const s = genFn(i / SR, i / len);
    L[idx] += s * gL; R[idx] += s * gR;
  }
}

function addWhoosh(L, R, time, dur = 0.24, gain = 0.36, pan = 0) {
  let lp = 0, hp = 0, prev = 0;
  addMix(L, R, time, (t, u) => {
    const env = Math.sin(u * Math.PI) ** 1.4, n = Math.random() * 2 - 1;
    lp += (0.05 + 0.36 * Math.sin(u * Math.PI)) * (n - lp);
    hp = 0.92 * (hp + lp - prev); prev = lp;
    return (hp * 1.45 + Math.sin(2 * Math.PI * (180 + 380 * Math.sin(u * Math.PI)) * t) * 0.14) * env;
  }, dur, gain, pan);
}

function addTireScreech(L, R, time, dur = 0.65, gain = 0.26) {
  let p1 = 0, p2 = 0;
  addMix(L, R, time, (t, u) => {
    const f = 1420 + Math.sin(t * 28) * 160 - u * 340;
    p1 += (2 * Math.PI * f) / SR;
    p2 += (2 * Math.PI * (f * 1.07)) / SR;
    const env = Math.sin(u * Math.PI) ** 0.6;
    const grit = (Math.random() * 2 - 1) * 0.18;
    return (Math.sin(p1) * 0.55 + Math.sin(p2) * 0.35 + grit) * env;
  }, dur, gain, -0.15);
}

function addCarCrash(L, R, time, dur = 0.75, gain = 0.52) {
  let phase = 0, lp = 0;
  addMix(L, R, time, (t, u) => {
    const n = Math.random() * 2 - 1;
    lp += 0.22 * (n - lp);
    phase += (2 * Math.PI * (135 * Math.exp(-t * 7) + 36)) / SR;
    const sub = Math.tanh(Math.sin(phase) * 2.2) * Math.exp(-t * 4.8);
    const crunch = (n * 0.5 + lp * 0.9) * Math.exp(-t * 5.6);
    const glass = Math.sin(2 * Math.PI * (3400 + (Math.random() * 1200)) * t) * Math.exp(-t * 11) * 0.22;
    return (sub * 0.72 + crunch * 0.65 + glass) * Math.min(1, t / 0.005);
  }, dur, gain, 0);
}

function addKaChing(L, R, time, gain = 0.34) {
  for (const [off, f1, f2, pan] of [[0.02, 1975, 2960, -0.25], [0.11, 2637, 3951, 0.25]]) {
    addMix(L, R, time + off, (t) => (Math.sin(2 * Math.PI * f1 * t) * 0.65 + Math.sin(2 * Math.PI * f2 * t) * 0.35) * Math.exp(-t * 6.0) * Math.min(1, t / 0.003), 0.5, gain, pan);
  }
}

function addPoliceSiren(L, R, time, dur = 2.6, gain = 0.22) {
  let phase = 0;
  addMix(L, R, time, (t, u) => {
    const wail = 0.5 - 0.5 * Math.cos(2 * Math.PI * 1.85 * t);
    const freq = 640 + wail * 720;
    phase += (2 * Math.PI * freq) / SR;
    const env = Math.min(1, t / 0.12) * Math.min(1, (dur - t) / 0.35);
    return (Math.sin(phase) * 0.7 + Math.sin(phase * 3) * 0.18) * env;
  }, dur, gain, 0.2);
}

function addEngineRev(L, R, time, dur = 1.1, gain = 0.22) {
  let p = 0;
  addMix(L, R, time, (t, u) => {
    const f = 72 + 125 * Math.sin(u * Math.PI);
    p += (2 * Math.PI * f) / SR;
    const env = Math.sin(u * Math.PI) ** 0.7;
    return (Math.tanh(Math.sin(p) * 2.2) * 0.55 + Math.sin(p * 2) * 0.3 + Math.sin(p * 3) * 0.15) * env;
  }, dur, gain, 0);
}

function addTrapGroove(L, R, totalSec) {
  // Subtle punchy 132 BPM dark-synth bass + hi-hat pulse under narration
  const stepSec = 60 / 132 / 2;
  const notes = [82.41, 0, 82.41, 98, 110, 0, 98, 73.42, 82.41, 0, 123.47, 0, 110, 98, 92.5, 73.42];
  for (let s = 0; s < Math.floor(totalSec / stepSec); s++) {
    const t0 = s * stepSec, f = notes[s % notes.length];
    if (f > 0) addMix(L, R, t0, (t) => (Math.sin(2 * Math.PI * f * t) * 0.76 + Math.sin(2 * Math.PI * f * 2 * t) * 0.2) * Math.exp(-t * 9.5) * Math.min(1, t / 0.005), 0.22, 0.09, 0);
    if (s % 2 === 1) {
      let prev = 0;
      addMix(L, R, t0, (t) => { const n = Math.random() * 2 - 1, hp = n - prev * 0.85; prev = n; return hp * Math.exp(-t * 48); }, 0.05, 0.028, s % 4 === 1 ? -0.25 : 0.25);
    }
  }
}

function writeStereoWav(filePath, L, R, sr) {
  const numSamples = L.length, dataSize = numSamples * 4;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataSize, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(dataSize, 40);
  let off = 44;
  for (let i = 0; i < numSamples; i++) {
    buf.writeInt16LE(Math.round(Math.max(-0.98, Math.min(0.98, Math.tanh(L[i]))) * 32767), off);
    buf.writeInt16LE(Math.round(Math.max(-0.98, Math.min(0.98, Math.tanh(R[i]))) * 32767), off + 2);
    off += 4;
  }
  fs.writeFileSync(filePath, buf);
}

async function synthClip(voice, text, outWav) {
  const mp3 = outWav.replace(/\.wav$/i, '.mp3');
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(text, { rate: '+12%', pitch: '+3Hz' });
  const chunks = [];
  for await (const c of audioStream) chunks.push(c);
  fs.writeFileSync(mp3, Buffer.concat(chunks));
  execFileSync(ffmpegPath, ['-y', '-i', mp3, '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_s16le', outWav], { stdio: 'ignore' });
  try { tts.close(); } catch {}
  return fs.readFileSync(outWav);
}

async function main() {
  const voice = 'en-US-AndrewMultilingualNeural';
  console.log('Generating silence-cut Neural English narration:', voice);
  const scenes = [];
  let cursor = 0.12;

  for (const item of SCRIPT) {
    const wavPath = path.join(TTS_DIR, `${item.id}.wav`);
    const buf = await synthClip(voice, item.text, wavPath);
    const { mono } = readWavMonoFloat(buf);
    const tight = cutSilences(mono, SR);
    const dur = tight.length / SR;
    const start = cursor, end = start + dur;
    let cCur = start;
    const cues = item.cues.map((c) => {
      const cDur = dur * c.r;
      const out = { text: c.en, highlight: c.hl, zh: c.zh, start: Number(cCur.toFixed(3)), end: Number((cCur + cDur).toFixed(3)) };
      cCur += cDur;
      return out;
    });
    scenes.push({ id: item.id, text: item.text, start: Number(start.toFixed(3)), end: Number(end.toFixed(3)), duration: Number(dur.toFixed(3)), cues, samples: tight });
    console.log(`  ${item.id}: ${dur.toFixed(2)}s -> "${item.text}"`);
    cursor = end + 0.08; // ultra-tight Shorts cut!
  }

  const totalDuration = Number((cursor + 0.75).toFixed(3));
  const totalFrames = Math.ceil(totalDuration * SR);
  const L = new Float32Array(totalFrames);
  const R = new Float32Array(totalFrames);

  addTrapGroove(L, R, totalDuration - 0.25);

  for (const sc of scenes) {
    const idx0 = Math.floor(sc.start * SR);
    for (let i = 0; i < sc.samples.length; i++) {
      if (idx0 + i < totalFrames) {
        L[idx0 + i] += sc.samples[i] * 1.18;
        R[idx0 + i] += sc.samples[i] * 1.18;
      }
    }
  }

  const s = Object.fromEntries(scenes.map((x) => [x.id, x]));
  addEngineRev(L, R, 0.05, 1.4, 0.22);
  addKaChing(L, R, s.scene1.start + s.scene1.duration * 0.70, 0.34);

  addWhoosh(L, R, s.scene2.start - 0.06, 0.22, 0.34);
  addTireScreech(L, R, s.scene2.start + s.scene2.duration * 0.26, 0.72, 0.26);

  addWhoosh(L, R, s.scene3.start - 0.06, 0.24, 0.38);
  addCarCrash(L, R, s.scene3.start + 0.14, 0.72, 0.44);
  addKaChing(L, R, s.scene3.start + s.scene3.duration * 0.56, 0.36);

  addWhoosh(L, R, s.scene4.start - 0.06, 0.24, 0.36);
  addEngineRev(L, R, s.scene4.start + 0.40, 1.3, 0.26);

  addWhoosh(L, R, s.scene5.start - 0.06, 0.24, 0.40);
  addTireScreech(L, R, s.scene5.start + 0.30, 0.55, 0.24);
  addPoliceSiren(L, R, s.scene5.start + s.scene5.duration * 0.36, 2.8, 0.22);

  addWhoosh(L, R, s.scene6.start - 0.06, 0.24, 0.36);
  addCarCrash(L, R, s.scene6.start + s.scene6.duration * 0.48, 0.65, 0.46); // BUSTED gavel/slam!

  writeStereoWav(OUT_WAV, L, R, SR);

  const timeline = { fps: 30, width: 720, height: 1280, totalDuration, voice, scenes: scenes.map(({ samples, ...rest }) => rest) };
  fs.writeFileSync(OUT_TIMELINE, JSON.stringify(timeline, null, 2), 'utf8');
  console.log('DONE! Highway Scam mixed WAV:', OUT_WAV, 'Duration:', totalDuration, 'sec');
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
