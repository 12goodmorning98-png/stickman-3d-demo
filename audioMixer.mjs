import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'C:\\Users\\11813\\.gemini\\antigravity\\scratch\\stickman-3d-demo';
const TTS_META = path.join(ROOT, 'audio', 'tts', 'beats.json');
const OUT_WAV = path.join(ROOT, 'audio', 'mixed.wav');
const OUT_TIMELINE = path.join(ROOT, 'timeline.json');

const SR = 44100;

function readWavMonoFloat(filePath) {
  const buf = fs.readFileSync(filePath);
  const channels = buf.readUInt16LE(22);
  const sampleRate = buf.readUInt32LE(24);
  const bitsPerSample = buf.readUInt16LE(34);
  let dataOffset = -1;
  let dataSize = 0;
  for (let i = 12; i < buf.length - 8; i++) {
    if (
      buf[i] === 0x64 &&
      buf[i + 1] === 0x61 &&
      buf[i + 2] === 0x74 &&
      buf[i + 3] === 0x61
    ) {
      dataSize = buf.readUInt32LE(i + 4);
      dataOffset = i + 8;
      break;
    }
  }
  if (dataOffset < 0) throw new Error('No data chunk in ' + filePath);
  const bytesPerSample = bitsPerSample / 8;
  const totalFrames = Math.floor(dataSize / (bytesPerSample * channels));
  const mono = new Float32Array(totalFrames);
  for (let i = 0; i < totalFrames; i++) {
    let sum = 0;
    for (let c = 0; c < channels; c++) {
      const off = dataOffset + (i * channels + c) * bytesPerSample;
      const val = bitsPerSample === 16 ? buf.readInt16LE(off) / 32768 : 0;
      sum += val;
    }
    mono[i] = sum / channels;
  }
  return { mono, sampleRate };
}

function resampleLinear(samples, fromSr, toSr) {
  if (fromSr === toSr) return samples;
  const ratio = fromSr / toSr;
  const outLen = Math.floor(samples.length / ratio);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = samples[idx] || 0;
    const b = samples[Math.min(idx + 1, samples.length - 1)] || 0;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

function trimSilence(samples, sr, threshold = 0.012, padLeadSec = 0.04, padTailSec = 0.08) {
  let start = 0;
  while (start < samples.length && Math.abs(samples[start]) < threshold) start++;
  let end = samples.length - 1;
  while (end > start && Math.abs(samples[end]) < threshold) end--;
  start = Math.max(0, start - Math.floor(padLeadSec * sr));
  end = Math.min(samples.length - 1, end + Math.floor(padTailSec * sr));
  return samples.slice(start, end + 1);
}

// Procedural SFX generators
function addMix(L, R, startTime, genFn, durSec, gain = 1.0, pan = 0) {
  const startIdx = Math.floor(startTime * SR);
  const len = Math.floor(durSec * SR);
  const gL = gain * Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx < 0 || idx >= L.length) continue;
    const t = i / SR;
    const u = i / len;
    const s = genFn(t, u);
    L[idx] += s * gL;
    R[idx] += s * gR;
  }
}

function addWhoosh(L, R, time, dur = 0.34, gain = 0.36, pan = 0) {
  let lp = 0;
  let hp = 0;
  let prev = 0;
  addMix(
    L,
    R,
    time,
    (t, u) => {
      const env = Math.sin(u * Math.PI) ** 1.6;
      const noise = Math.random() * 2 - 1;
      const cutoff = 0.04 + 0.34 * Math.sin(u * Math.PI);
      lp += cutoff * (noise - lp);
      hp = 0.92 * (hp + lp - prev);
      prev = lp;
      const tone = Math.sin(2 * Math.PI * (140 + 380 * Math.sin(u * Math.PI)) * t) * 0.14;
      return (hp * 1.4 + tone) * env;
    },
    dur,
    gain,
    pan
  );
}

function addBoom(L, R, time, dur = 0.62, gain = 0.52) {
  let phase = 0;
  addMix(
    L,
    R,
    time,
    (t, u) => {
      const freq = 118 * Math.exp(-t * 6.5) + 38;
      phase += (2 * Math.PI * freq) / SR;
      const env = Math.exp(-t * 5.2) * Math.min(1, t / 0.008);
      const click = t < 0.03 ? (Math.random() * 2 - 1) * (1 - t / 0.03) * 0.45 : 0;
      return (Math.tanh(Math.sin(phase) * 1.7) * 0.85 + click) * env;
    },
    dur,
    gain,
    0
  );
}

function addPaperSnap(L, R, time, gain = 0.34) {
  let prev = 0;
  addMix(
    L,
    R,
    time,
    (t, u) => {
      const n = Math.random() * 2 - 1;
      const hp = n - prev * 0.7;
      prev = n;
      const env = Math.exp(-t * 28) * Math.min(1, t / 0.004);
      const body = Math.sin(2 * Math.PI * (620 - 280 * u) * t) * Math.exp(-t * 36) * 0.35;
      return (hp * 0.8 + body) * env;
    },
    0.16,
    gain,
    0.15
  );
}

function addPop(L, R, time, pitchStart = 320, pitchEnd = 820, gain = 0.34) {
  let phase = 0;
  addMix(
    L,
    R,
    time,
    (t, u) => {
      const freq = pitchStart + (pitchEnd - pitchStart) * (u ** 0.7);
      phase += (2 * Math.PI * freq) / SR;
      const env = Math.sin(u * Math.PI) * Math.exp(-t * 14);
      return Math.sin(phase) * env;
    },
    0.15,
    gain,
    0
  );
}

function addKaChing(L, R, time, gain = 0.36) {
  // Crisp mechanical click + twin bright cash-register bells
  addPaperSnap(L, R, time, 0.25);
  const bell = (offset, f1, f2, g) => {
    addMix(
      L,
      R,
      time + offset,
      (t) => {
        const env = Math.exp(-t * 5.8) * Math.min(1, t / 0.003);
        return (
          (Math.sin(2 * Math.PI * f1 * t) * 0.65 +
            Math.sin(2 * Math.PI * f2 * t) * 0.35 +
            Math.sin(2 * Math.PI * f1 * 2.756 * t) * 0.2 * Math.exp(-t * 12)) *
          env
        );
      },
      0.55,
      g,
      offset > 0 ? 0.25 : -0.25
    );
  };
  bell(0.05, 1975, 2960, gain);
  bell(0.14, 2637, 3951, gain * 1.15);
}

function addZipAway(L, R, time, gain = 0.32) {
  let phase = 0;
  addMix(
    L,
    R,
    time,
    (t, u) => {
      const freq = 260 + 1650 * (u ** 1.5);
      phase += (2 * Math.PI * freq) / SR;
      const env = Math.sin(u * Math.PI) ** 0.8;
      return (Math.sin(phase) * 0.65 + Math.sin(phase * 2) * 0.2) * env;
    },
    0.28,
    gain,
    -0.3
  );
}

function addSadDrop(L, R, time, gain = 0.26) {
  let phase = 0;
  addMix(
    L,
    R,
    time,
    (t, u) => {
      const freq = 280 * Math.pow(0.56, u);
      phase += (2 * Math.PI * freq) / SR;
      const env = Math.exp(-t * 2.8) * Math.min(1, t / 0.015);
      return (Math.sin(phase) * 0.7 + Math.sin(phase * 3) * 0.16) * env;
    },
    0.55,
    gain,
    0.1
  );
}

function addHeistGroove(L, R, totalSec) {
  // Upbeat cheeky Parisian heist bassline + soft shaker at 124 BPM, quietly ducked under voice
  const bpm = 124;
  const stepSec = 60 / bpm / 2; // 8th notes
  const bassNotes = [110, 0, 130.81, 0, 146.83, 130.81, 110, 98, 110, 0, 164.81, 0, 146.83, 0, 130.81, 98];
  const totalSteps = Math.floor(totalSec / stepSec);
  for (let s = 0; s < totalSteps; s++) {
    const t0 = s * stepSec;
    const freq = bassNotes[s % bassNotes.length];
    if (freq > 0) {
      addMix(
        L,
        R,
        t0,
        (t) => {
          const env = Math.exp(-t * 11) * Math.min(1, t / 0.006);
          return (
            (Math.sin(2 * Math.PI * freq * t) * 0.75 +
              Math.sin(2 * Math.PI * freq * 2 * t) * 0.22 +
              Math.sin(2 * Math.PI * freq * 3 * t) * 0.08) *
            env
          );
        },
        0.22,
        0.095,
        0
      );
    }
    // Light jazz brush/shaker on offbeats
    if (s % 2 === 1) {
      let prev = 0;
      addMix(
        L,
        R,
        t0,
        (t) => {
          const n = Math.random() * 2 - 1;
          const hp = n - prev * 0.85;
          prev = n;
          return hp * Math.exp(-t * 45);
        },
        0.055,
        0.032,
        s % 4 === 1 ? -0.25 : 0.25
      );
    }
  }
}

function writeStereoWav(filePath, L, R, sr) {
  const numSamples = L.length;
  const dataSize = numSamples * 4; // 2 channels * 16-bit
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // Stereo
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  let off = 44;
  for (let i = 0; i < numSamples; i++) {
    const sL = Math.max(-0.98, Math.min(0.98, Math.tanh(L[i])));
    const sR = Math.max(-0.98, Math.min(0.98, Math.tanh(R[i])));
    buf.writeInt16LE(Math.round(sL * 32767), off);
    buf.writeInt16LE(Math.round(sR * 32767), off + 2);
    off += 4;
  }
  fs.writeFileSync(filePath, buf);
}

// Sub-caption phrase breakdown for punchy B6 semantic cuts
const PHRASE_MAP = {
  beat1: [
    { text: '1925年，有个狠人', highlight: '狠人', ratio: 0.44 },
    { text: '居然把埃菲尔铁塔卖了！', highlight: '埃菲尔铁塔', ratio: 0.56 }
  ],
  beat2: [
    { text: '他伪造政府红头文件', highlight: '红头文件', ratio: 0.48 },
    { text: '约来巴黎最大废铁老板', highlight: '废铁老板', ratio: 0.52 }
  ],
  beat3: [
    { text: '铁塔年久失修', highlight: '年久失修', ratio: 0.34 },
    { text: '政府决定秘密拆掉', highlight: '秘密拆掉', ratio: 0.34 },
    { text: '按斤卖废铁！', highlight: '按斤卖废铁', ratio: 0.32 }
  ],
  beat4: [
    { text: '老板一听：七千吨顶级钢铁？', highlight: '七千吨', ratio: 0.50 },
    { text: '当场掏出巨款现金抢购！', highlight: '巨款现金', ratio: 0.50 }
  ],
  beat5: [
    { text: '骗子卷钱光速跑路', highlight: '光速跑路', ratio: 0.44 },
    { text: '老板太丢人，根本不敢报警！', highlight: '不敢报警', ratio: 0.56 }
  ],
  beat6: [
    { text: '最离谱的是，一个月后他又回来', highlight: '又回来', ratio: 0.52 },
    { text: '把铁塔再卖了一次！', highlight: '再卖了一次', ratio: 0.48 }
  ]
};

const rawBeats = JSON.parse(fs.readFileSync(TTS_META, 'utf8').replace(/^\uFEFF/, ''));
const prepared = [];
let cursor = 0.25; // slight snappy opening beat for hook whoosh

for (const b of rawBeats) {
  const { mono, sampleRate } = readWavMonoFloat(b.file);
  const resampled = resampleLinear(mono, sampleRate, SR);
  const trimmed = trimSilence(resampled, SR, 0.015, 0.03, 0.06);
  const dur = trimmed.length / SR;
  const start = cursor;
  const end = start + dur;
  const phrases = PHRASE_MAP[b.id];
  let pCursor = start;
  const cues = phrases.map((p) => {
    const pDur = dur * p.ratio;
    const cue = {
      text: p.text,
      highlight: p.highlight,
      start: Number(pCursor.toFixed(3)),
      end: Number((pCursor + pDur).toFixed(3))
    };
    pCursor += pDur;
    return cue;
  });
  prepared.push({
    id: b.id,
    text: b.text,
    start: Number(start.toFixed(3)),
    end: Number(end.toFixed(3)),
    duration: Number(dur.toFixed(3)),
    cues,
    samples: trimmed
  });
  cursor = end + 0.16; // crisp short beat transition
}

const totalDuration = Number((cursor + 0.95).toFixed(3)); // hold punchline stamp cleanly
const totalFrames = Math.ceil(totalDuration * SR);
const L = new Float32Array(totalFrames);
const R = new Float32Array(totalFrames);

// 1. Subtle heist groove background
addHeistGroove(L, R, totalDuration - 0.35);

// 2. Place TTS narration (bright & clear front-center)
for (const b of prepared) {
  const startIdx = Math.floor(b.start * SR);
  for (let i = 0; i < b.samples.length; i++) {
    const idx = startIdx + i;
    if (idx < totalFrames) {
      const v = b.samples[i] * 1.18;
      L[idx] += v;
      R[idx] += v;
    }
  }
}

// 3. Synchronized Foley SFX on exact narrative & camera beats
const b = Object.fromEntries(prepared.map((x) => [x.id, x]));
addWhoosh(L, R, 0.05, 0.38, 0.38, 0);
addBoom(L, R, b.beat1.start + b.beat1.duration * 0.45, 0.55, 0.44);

addWhoosh(L, R, b.beat2.start - 0.12, 0.32, 0.40, 0.4);
addPaperSnap(L, R, b.beat2.start + 0.42, 0.38);

addWhoosh(L, R, b.beat3.start - 0.10, 0.30, 0.38, -0.35);
addPop(L, R, b.beat3.start + b.beat3.duration * 0.66, 360, 920, 0.32);

addWhoosh(L, R, b.beat4.start - 0.10, 0.28, 0.40, 0.35);
addBoom(L, R, b.beat4.start + b.beat4.duration * 0.48, 0.48, 0.48); // briefcase desk slam!
addKaChing(L, R, b.beat4.start + b.beat4.duration * 0.54, 0.38);

addZipAway(L, R, b.beat5.start + 0.32, 0.36);
addSadDrop(L, R, b.beat5.start + b.beat5.duration * 0.56, 0.30);

addWhoosh(L, R, b.beat6.start - 0.12, 0.34, 0.44, -0.2);
addBoom(L, R, b.beat6.start + b.beat6.duration * 0.62, 0.68, 0.54); // punchline stamp slam!
addKaChing(L, R, b.beat6.start + b.beat6.duration * 0.72, 0.34);

writeStereoWav(OUT_WAV, L, R, SR);

const timeline = {
  fps: 30,
  width: 720,
  height: 1280,
  totalDuration,
  beats: prepared.map(({ samples, ...rest }) => rest)
};
fs.writeFileSync(OUT_TIMELINE, JSON.stringify(timeline, null, 2), 'utf8');
console.log('Mixed WAV written:', OUT_WAV, 'Duration:', totalDuration, 'sec');
console.log('Beats:', timeline.beats.map((x) => `${x.id}[${x.start}-${x.end}]`).join(', '));
