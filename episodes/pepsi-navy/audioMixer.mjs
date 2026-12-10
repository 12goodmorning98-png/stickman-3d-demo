import fs from 'node:fs';
import path from 'node:path';

const DIR = 'C:\\Users\\11813\\.gemini\\antigravity\\scratch\\stickman-3d-demo\\episodes\\pepsi-navy';
const TTS_META = path.join(DIR, 'tts', 'beats.json');
const OUT_WAV = path.join(DIR, 'mixed.wav');
const OUT_TIMELINE = path.join(DIR, 'timeline.json');
const SR = 44100;

function readWavMonoFloat(filePath) {
  const buf = fs.readFileSync(filePath);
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
  const frames = Math.floor(dataSize / (bps * channels));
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
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    out[i] = (samples[idx] || 0) * (1 - frac) + (samples[Math.min(idx + 1, samples.length - 1)] || 0) * frac;
  }
  return out;
}

function trimSilence(samples, sr, threshold = 0.015, padLead = 0.03, padTail = 0.06) {
  let start = 0;
  while (start < samples.length && Math.abs(samples[start]) < threshold) start++;
  let end = samples.length - 1;
  while (end > start && Math.abs(samples[end]) < threshold) end--;
  return samples.slice(Math.max(0, start - Math.floor(padLead * sr)), Math.min(samples.length, end + Math.floor(padTail * sr)));
}

function addMix(L, R, startTime, genFn, durSec, gain = 1.0, pan = 0) {
  const startIdx = Math.floor(startTime * SR);
  const len = Math.floor(durSec * SR);
  const gL = gain * Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= L.length) continue;
    const s = genFn(i / SR, i / len);
    L[idx] += s * gL;
    R[idx] += s * gR;
  }
}

function addWhoosh(L, R, time, dur = 0.30, gain = 0.38, pan = 0) {
  let lp = 0, hp = 0, prev = 0;
  addMix(L, R, time, (t, u) => {
    const env = Math.sin(u * Math.PI) ** 1.5;
    const n = Math.random() * 2 - 1;
    lp += (0.04 + 0.34 * Math.sin(u * Math.PI)) * (n - lp);
    hp = 0.92 * (hp + lp - prev);
    prev = lp;
    return (hp * 1.45 + Math.sin(2 * Math.PI * (160 + 360 * Math.sin(u * Math.PI)) * t) * 0.14) * env;
  }, dur, gain, pan);
}

function addSonarPing(L, R, time, gain = 0.32) {
  addMix(L, R, time, (t) => {
    const env = Math.exp(-t * 3.8) * Math.min(1, t / 0.005);
    return (Math.sin(2 * Math.PI * 1318 * t) * 0.78 + Math.sin(2 * Math.PI * 2636 * t) * 0.18 * Math.exp(-t * 9)) * env;
  }, 0.95, gain, 0.15);
}

function addSodaFizzPop(L, R, time, gain = 0.38) {
  // Metallic pull-tab click + crisp carbonated fizz hiss!
  let prev = 0;
  addMix(L, R, time, (t, u) => {
    const click = t < 0.025 ? Math.sin(2 * Math.PI * (1850 - t * 25000) * t) * Math.exp(-t * 90) * 1.4 : 0;
    const n = Math.random() * 2 - 1;
    const hp = n - prev * 0.88;
    prev = n;
    const hiss = t > 0.02 ? hp * Math.exp(-(t - 0.02) * 5.2) * 0.65 : 0;
    return click + hiss;
  }, 0.45, gain, -0.15);
}

function addBoom(L, R, time, dur = 0.60, gain = 0.52) {
  let phase = 0;
  addMix(L, R, time, (t) => {
    const freq = 122 * Math.exp(-t * 6.5) + 38;
    phase += (2 * Math.PI * freq) / SR;
    const env = Math.exp(-t * 5.0) * Math.min(1, t / 0.007);
    const punch = t < 0.028 ? (Math.random() * 2 - 1) * (1 - t / 0.028) * 0.45 : 0;
    return (Math.tanh(Math.sin(phase) * 1.8) * 0.85 + punch) * env;
  }, dur, gain, 0);
}

function addKaChing(L, R, time, gain = 0.34) {
  for (const [off, f1, f2, pan] of [[0.02, 1975, 2960, -0.25], [0.11, 2637, 3951, 0.25]]) {
    addMix(L, R, time + off, (t) => {
      const env = Math.exp(-t * 6.0) * Math.min(1, t / 0.003);
      return (Math.sin(2 * Math.PI * f1 * t) * 0.65 + Math.sin(2 * Math.PI * f2 * t) * 0.35) * env;
    }, 0.5, gain, pan);
  }
}

function addPhoneRing(L, R, time, gain = 0.24) {
  addMix(L, R, time, (t) => {
    const mod = 0.5 + 0.5 * Math.sin(2 * Math.PI * 20 * t);
    const env = Math.sin(Math.min(1, t / 0.52) * Math.PI);
    return (Math.sin(2 * Math.PI * 1050 * t) + Math.sin(2 * Math.PI * 1380 * t)) * 0.5 * mod * env;
  }, 0.52, gain, 0.2);
}

function addColdWarSpyGroove(L, R, totalSec) {
  // Punchy minor-key Cold War spy-march pizzicato bass + crisp snare ticks at 128 BPM
  const bpm = 128;
  const stepSec = 60 / bpm / 2;
  const bass = [98, 0, 116.54, 130.81, 146.83, 0, 130.81, 116.54, 98, 0, 146.83, 0, 155.56, 146.83, 130.81, 92.5];
  const steps = Math.floor(totalSec / stepSec);
  for (let s = 0; s < steps; s++) {
    const t0 = s * stepSec;
    const freq = bass[s % bass.length];
    if (freq > 0) {
      addMix(L, R, t0, (t) => {
        const env = Math.exp(-t * 10.5) * Math.min(1, t / 0.005);
        return (Math.sin(2 * Math.PI * freq * t) * 0.72 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.24) * env;
      }, 0.22, 0.092, 0);
    }
    if (s % 4 === 2) {
      let prev = 0;
      addMix(L, R, t0, (t) => {
        const n = Math.random() * 2 - 1;
        const hp = n - prev * 0.8;
        prev = n;
        return hp * Math.exp(-t * 36);
      }, 0.07, 0.042, s % 8 === 2 ? -0.2 : 0.2);
    }
  }
}

function writeStereoWav(filePath, L, R, sr) {
  const numSamples = L.length;
  const dataSize = numSamples * 4;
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

const PHRASE_MAP = {
  beat1: [
    { text: '1989年，一家卖汽水的公司', highlight: '卖汽水', ratio: 0.48 },
    { text: '竟然拥有世界第六大海军！', highlight: '第六大海军', ratio: 0.52 }
  ],
  beat2: [
    { text: '苏联人狂爱喝百事可乐', highlight: '百事可乐', ratio: 0.46 },
    { text: '但手里根本没美元付账！', highlight: '没美元', ratio: 0.54 }
  ],
  beat3: [
    { text: '百事老板正发愁', highlight: '正发愁', ratio: 0.34 },
    { text: '苏联大佬大手一挥：', highlight: '苏联大佬', ratio: 0.30 },
    { text: '没钱，用军舰抵债！', highlight: '军舰抵债', ratio: 0.36 }
  ],
  beat4: [
    { text: '17艘潜艇 + 巡洋舰 + 驱逐舰', highlight: '17艘潜艇', ratio: 0.52 },
    { text: '打包全换成了可乐糖浆！', highlight: '可乐糖浆', ratio: 0.48 }
  ],
  beat5: [
    { text: '消息一出白宫直接傻眼', highlight: '白宫傻眼', ratio: 0.42 },
    { text: '百事笑称：我们裁军比你们快！', highlight: '裁军比你们快', ratio: 0.58 }
  ],
  beat6: [
    { text: '可惜汽水舰队没打过一仗', highlight: '汽水舰队', ratio: 0.48 },
    { text: '最后全被当废铁卖了换钱！', highlight: '当废铁卖了', ratio: 0.52 }
  ]
};

const rawBeats = JSON.parse(fs.readFileSync(TTS_META, 'utf8').replace(/^\uFEFF/, ''));
const prepared = [];
let cursor = 0.25;

for (const b of rawBeats) {
  const { mono, sampleRate } = readWavMonoFloat(b.file);
  const trimmed = trimSilence(resampleLinear(mono, sampleRate, SR), SR);
  const dur = trimmed.length / SR;
  const start = cursor;
  const end = start + dur;
  let pCursor = start;
  const cues = PHRASE_MAP[b.id].map((p) => {
    const pDur = dur * p.ratio;
    const cue = { text: p.text, highlight: p.highlight, start: Number(pCursor.toFixed(3)), end: Number((pCursor + pDur).toFixed(3)) };
    pCursor += pDur;
    return cue;
  });
  prepared.push({ id: b.id, text: b.text, start: Number(start.toFixed(3)), end: Number(end.toFixed(3)), duration: Number(dur.toFixed(3)), cues, samples: trimmed });
  cursor = end + 0.16;
}

const totalDuration = Number((cursor + 0.95).toFixed(3));
const totalFrames = Math.ceil(totalDuration * SR);
const L = new Float32Array(totalFrames);
const R = new Float32Array(totalFrames);

addColdWarSpyGroove(L, R, totalDuration - 0.35);

for (const b of prepared) {
  const startIdx = Math.floor(b.start * SR);
  for (let i = 0; i < b.samples.length; i++) {
    const idx = startIdx + i;
    if (idx < totalFrames) {
      L[idx] += b.samples[i] * 1.18;
      R[idx] += b.samples[i] * 1.18;
    }
  }
}

const b = Object.fromEntries(prepared.map((x) => [x.id, x]));
// Beat 1: Submarine Sonar Ping + Soda Pop + Hook Boom!
addSonarPing(L, R, 0.08, 0.34);
addSodaFizzPop(L, R, b.beat1.start + b.beat1.duration * 0.25, 0.36);
addBoom(L, R, b.beat1.start + b.beat1.duration * 0.50, 0.55, 0.44);

// Beat 2: Whip pan + Soda fizz + Empty wallet puff
addWhoosh(L, R, b.beat2.start - 0.12, 0.30, 0.40, 0.35);
addSodaFizzPop(L, R, b.beat2.start + 0.30, 0.32);

// Beat 3: Whip push-in + Heavy Submarine Model Desk Slam!
addWhoosh(L, R, b.beat3.start - 0.10, 0.30, 0.40, -0.35);
addBoom(L, R, b.beat3.start + b.beat3.duration * 0.62, 0.55, 0.50);
addSonarPing(L, R, b.beat3.start + b.beat3.duration * 0.72, 0.28);

// Beat 4: Reaction whip + Ka-ching soda-for-subs burst!
addWhoosh(L, R, b.beat4.start - 0.10, 0.28, 0.40, 0.35);
addKaChing(L, R, b.beat4.start + b.beat4.duration * 0.42, 0.38);

// Beat 5: Red Hotline Phone Ring + Sunglasses Cool Ding!
addWhoosh(L, R, b.beat5.start - 0.10, 0.30, 0.36, -0.2);
addPhoneRing(L, R, b.beat5.start + 0.18, 0.24);
addKaChing(L, R, b.beat5.start + b.beat5.duration * 0.56, 0.30);

// Beat 6: Twist Stamp Slam + Final Sonar + Ka-ching!
addWhoosh(L, R, b.beat6.start - 0.12, 0.32, 0.44, 0);
addBoom(L, R, b.beat6.start + b.beat6.duration * 0.58, 0.66, 0.52);
addKaChing(L, R, b.beat6.start + b.beat6.duration * 0.66, 0.36);

writeStereoWav(OUT_WAV, L, R, SR);

const timeline = { fps: 30, width: 720, height: 1280, totalDuration, beats: prepared.map(({ samples, ...rest }) => rest) };
fs.writeFileSync(OUT_TIMELINE, JSON.stringify(timeline, null, 2), 'utf8');
console.log('Pepsi Navy mixed WAV:', OUT_WAV, 'Duration:', totalDuration, 'sec');
console.log('Beats:', timeline.beats.map((x) => `${x.id}[${x.start}-${x.end}]`).join(', '));
