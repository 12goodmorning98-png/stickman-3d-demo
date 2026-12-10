import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import ffmpegPath from 'ffmpeg-static';

const DIR = 'C:\\Users\\11813\\.gemini\\antigravity\\scratch\\stickman-3d-demo\\episodes\\pepsi-navy';
const TTS_DIR = path.join(DIR, 'tts_en');
const OUT_WAV = path.join(DIR, 'mixed_en.wav');
const OUT_TIMELINE = path.join(DIR, 'timeline_en.json');
const SR = 44100;

fs.mkdirSync(TTS_DIR, { recursive: true });

// High-energy YouTube Shorts English script (Ricks Clips pacing)
const SCRIPT = [
  {
    id: 'beat1',
    text: 'In 1989, a soda company accidentally became the sixth largest navy on Earth!',
    phrases: [
      { text: 'In 1989, a soda company', highlight: 'soda company', ratio: 0.45 },
      { text: 'became the 6th largest NAVY!', highlight: 'NAVY!', ratio: 0.55 }
    ]
  },
  {
    id: 'beat2',
    text: 'Soviet citizens were obsessed with Pepsi. The problem? They had zero US dollars to pay for it!',
    phrases: [
      { text: 'Soviets were obsessed with Pepsi', highlight: 'Pepsi', ratio: 0.48 },
      { text: 'but had ZERO US dollars!', highlight: 'ZERO', ratio: 0.52 }
    ]
  },
  {
    id: 'beat3',
    text: 'So Soviet generals slammed a wild deal on the table: no cash? Take our warships instead!',
    phrases: [
      { text: 'Soviet generals made a deal:', highlight: 'generals', ratio: 0.46 },
      { text: 'No cash? Take our WARSHIPS!', highlight: 'WARSHIPS!', ratio: 0.54 }
    ]
  },
  {
    id: 'beat4',
    text: 'Seventeen submarines, a cruiser, and a destroyer... all traded straight for cola syrup!',
    phrases: [
      { text: '17 submarines + warships', highlight: '17 submarines', ratio: 0.52 },
      { text: 'traded straight for COLA SYRUP!', highlight: 'COLA SYRUP!', ratio: 0.48 }
    ]
  },
  {
    id: 'beat5',
    text: "The White House panicked! But Pepsi's CEO just laughed: we're disarming them faster than you are!",
    phrases: [
      { text: 'The White House panicked!', highlight: 'panicked!', ratio: 0.36 },
      { text: 'Pepsi: We disarm FASTER than you!', highlight: 'FASTER', ratio: 0.64 }
    ]
  },
  {
    id: 'beat6',
    text: 'Too bad the soda fleet never fired a single shot. Pepsi just sold the whole navy for scrap metal!',
    phrases: [
      { text: 'The soda fleet never fought...', highlight: 'soda fleet', ratio: 0.48 },
      { text: 'Pepsi sold it for SCRAP METAL!', highlight: 'SCRAP METAL!', ratio: 0.52 }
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

function resampleLinear(samples, fromSr, toSr) {
  if (fromSr === toSr) return samples;
  const ratio = fromSr / toSr;
  const out = new Float32Array(Math.floor(samples.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const pos = i * ratio, idx = Math.floor(pos), frac = pos - idx;
    out[i] = (samples[idx] || 0) * (1 - frac) + (samples[Math.min(idx + 1, samples.length - 1)] || 0) * frac;
  }
  return out;
}

function trimSilence(samples, sr, threshold = 0.012, padLead = 0.025, padTail = 0.05) {
  let start = 0;
  while (start < samples.length && Math.abs(samples[start]) < threshold) start++;
  let end = samples.length - 1;
  while (end > start && Math.abs(samples[end]) < threshold) end--;
  return samples.slice(Math.max(0, start - Math.floor(padLead * sr)), Math.min(samples.length, end + Math.floor(padTail * sr)));
}

// Foley & BGM generators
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
function addWhoosh(L, R, time, dur = 0.30, gain = 0.36, pan = 0) {
  let lp = 0, hp = 0, prev = 0;
  addMix(L, R, time, (t, u) => {
    const env = Math.sin(u * Math.PI) ** 1.5, n = Math.random() * 2 - 1;
    lp += (0.04 + 0.34 * Math.sin(u * Math.PI)) * (n - lp);
    hp = 0.92 * (hp + lp - prev); prev = lp;
    return (hp * 1.45 + Math.sin(2 * Math.PI * (160 + 360 * Math.sin(u * Math.PI)) * t) * 0.14) * env;
  }, dur, gain, pan);
}
function addSonarPing(L, R, time, gain = 0.30) {
  addMix(L, R, time, (t) => (Math.sin(2 * Math.PI * 1318 * t) * 0.78 + Math.sin(2 * Math.PI * 2636 * t) * 0.18 * Math.exp(-t * 9)) * Math.exp(-t * 3.8) * Math.min(1, t / 0.005), 0.95, gain, 0.15);
}
function addSodaFizzPop(L, R, time, gain = 0.35) {
  let prev = 0;
  addMix(L, R, time, (t) => {
    const click = t < 0.025 ? Math.sin(2 * Math.PI * (1850 - t * 25000) * t) * Math.exp(-t * 90) * 1.4 : 0;
    const n = Math.random() * 2 - 1, hp = n - prev * 0.88; prev = n;
    return click + (t > 0.02 ? hp * Math.exp(-(t - 0.02) * 5.2) * 0.65 : 0);
  }, 0.45, gain, -0.15);
}
function addBoom(L, R, time, dur = 0.60, gain = 0.48) {
  let phase = 0;
  addMix(L, R, time, (t) => {
    phase += (2 * Math.PI * (122 * Math.exp(-t * 6.5) + 38)) / SR;
    const env = Math.exp(-t * 5.0) * Math.min(1, t / 0.007);
    const punch = t < 0.028 ? (Math.random() * 2 - 1) * (1 - t / 0.028) * 0.45 : 0;
    return (Math.tanh(Math.sin(phase) * 1.8) * 0.85 + punch) * env;
  }, dur, gain, 0);
}
function addKaChing(L, R, time, gain = 0.32) {
  for (const [off, f1, f2, pan] of [[0.02, 1975, 2960, -0.25], [0.11, 2637, 3951, 0.25]]) {
    addMix(L, R, time + off, (t) => (Math.sin(2 * Math.PI * f1 * t) * 0.65 + Math.sin(2 * Math.PI * f2 * t) * 0.35) * Math.exp(-t * 6.0) * Math.min(1, t / 0.003), 0.5, gain, pan);
  }
}
function addPhoneRing(L, R, time, gain = 0.22) {
  addMix(L, R, time, (t) => (Math.sin(2 * Math.PI * 1050 * t) + Math.sin(2 * Math.PI * 1380 * t)) * 0.5 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 20 * t)) * Math.sin(Math.min(1, t / 0.52) * Math.PI), 0.52, gain, 0.2);
}
function addColdWarSpyGroove(L, R, totalSec) {
  const stepSec = 60 / 128 / 2;
  const bass = [98, 0, 116.54, 130.81, 146.83, 0, 130.81, 116.54, 98, 0, 146.83, 0, 155.56, 146.83, 130.81, 92.5];
  for (let s = 0; s < Math.floor(totalSec / stepSec); s++) {
    const t0 = s * stepSec, freq = bass[s % bass.length];
    if (freq > 0) addMix(L, R, t0, (t) => (Math.sin(2 * Math.PI * freq * t) * 0.72 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.24) * Math.exp(-t * 10.5) * Math.min(1, t / 0.005), 0.22, 0.088, 0);
    if (s % 4 === 2) {
      let prev = 0;
      addMix(L, R, t0, (t) => { const n = Math.random() * 2 - 1, hp = n - prev * 0.8; prev = n; return hp * Math.exp(-t * 36); }, 0.07, 0.038, s % 8 === 2 ? -0.2 : 0.2);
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

async function synthClip(voice, text, outWavFile) {
  const mp3File = outWavFile.replace(/\.wav$/i, '.mp3');
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(text, { rate: '+10%', pitch: '+3Hz' });
  const chunks = [];
  for await (const c of audioStream) chunks.push(c);
  fs.writeFileSync(mp3File, Buffer.concat(chunks));
  // Decode MP3 -> clean 44.1kHz mono 16-bit PCM WAV via ffmpeg-static
  execFileSync(ffmpegPath, ['-y', '-i', mp3File, '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_s16le', outWavFile], { stdio: 'ignore' });
  return fs.readFileSync(outWavFile);
}

async function main() {
  const voice = 'en-US-AndrewMultilingualNeural';
  console.log('Synthesizing expressive Neural English voiceover with:', voice);
  const prepared = [];
  let cursor = 0.25;

  for (const item of SCRIPT) {
    const outFile = path.join(TTS_DIR, `${item.id}.wav`);
    const buf = await synthClip(voice, item.text, outFile);
    const { mono, sampleRate } = readWavMonoFloat(buf);
    const trimmed = trimSilence(resampleLinear(mono, sampleRate, SR), SR);
    const dur = trimmed.length / SR;
    const start = cursor, end = start + dur;
    let pCursor = start;
    const cues = item.phrases.map((p) => {
      const pDur = dur * p.ratio;
      const cue = { text: p.text, highlight: p.highlight, start: Number(pCursor.toFixed(3)), end: Number((pCursor + pDur).toFixed(3)) };
      pCursor += pDur;
      return cue;
    });
    prepared.push({ id: item.id, text: item.text, start: Number(start.toFixed(3)), end: Number(end.toFixed(3)), duration: Number(dur.toFixed(3)), cues, samples: trimmed });
    console.log(`  ${item.id}: ${dur.toFixed(2)}s -> "${item.text}"`);
    cursor = end + 0.14;
  }

  const totalDuration = Number((cursor + 0.90).toFixed(3));
  const totalFrames = Math.ceil(totalDuration * SR);
  const L = new Float32Array(totalFrames);
  const R = new Float32Array(totalFrames);

  addColdWarSpyGroove(L, R, totalDuration - 0.35);

  // Mix bright, energetic neural voice upfront
  for (const b of prepared) {
    const startIdx = Math.floor(b.start * SR);
    for (let i = 0; i < b.samples.length; i++) {
      const idx = startIdx + i;
      if (idx < totalFrames) {
        L[idx] += b.samples[i] * 1.15;
        R[idx] += b.samples[i] * 1.15;
      }
    }
  }

  const b = Object.fromEntries(prepared.map((x) => [x.id, x]));
  addSonarPing(L, R, 0.08, 0.30);
  addSodaFizzPop(L, R, b.beat1.start + b.beat1.duration * 0.25, 0.34);
  addBoom(L, R, b.beat1.start + b.beat1.duration * 0.52, 0.55, 0.42);

  addWhoosh(L, R, b.beat2.start - 0.10, 0.28, 0.38, 0.35);
  addSodaFizzPop(L, R, b.beat2.start + 0.28, 0.30);

  addWhoosh(L, R, b.beat3.start - 0.10, 0.28, 0.38, -0.35);
  addBoom(L, R, b.beat3.start + b.beat3.duration * 0.62, 0.55, 0.48);
  addSonarPing(L, R, b.beat3.start + b.beat3.duration * 0.72, 0.26);

  addWhoosh(L, R, b.beat4.start - 0.10, 0.26, 0.38, 0.35);
  addKaChing(L, R, b.beat4.start + b.beat4.duration * 0.42, 0.34);

  addWhoosh(L, R, b.beat5.start - 0.10, 0.28, 0.34, -0.2);
  addPhoneRing(L, R, b.beat5.start + 0.15, 0.20);
  addKaChing(L, R, b.beat5.start + b.beat5.duration * 0.56, 0.28);

  addWhoosh(L, R, b.beat6.start - 0.10, 0.30, 0.42, 0);
  addBoom(L, R, b.beat6.start + b.beat6.duration * 0.58, 0.66, 0.48);
  addKaChing(L, R, b.beat6.start + b.beat6.duration * 0.66, 0.34);

  writeStereoWav(OUT_WAV, L, R, SR);

  const timeline = { fps: 30, width: 720, height: 1280, totalDuration, voice, beats: prepared.map(({ samples, ...rest }) => rest) };
  fs.writeFileSync(OUT_TIMELINE, JSON.stringify(timeline, null, 2), 'utf8');
  console.log('DONE! English Neural WAV:', OUT_WAV, 'Total duration:', totalDuration, 'sec');
}

main().catch((e) => { console.error(e); process.exit(1); });
