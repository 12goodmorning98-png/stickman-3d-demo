import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import ffmpegPath from 'ffmpeg-static';
import { evaluateStoryState, renderSceneFrame } from './engine3d.mjs';

const ROOT = 'C:\\Users\\11813\\.gemini\\antigravity\\scratch\\stickman-3d-demo';
const TIMELINE_PATH = path.join(ROOT, 'timeline.json');
const AUDIO_PATH = path.join(ROOT, 'audio', 'mixed.wav');
const OUT_DIR = path.join(ROOT, 'output');
const KEYFRAME_DIR = path.join(OUT_DIR, 'keyframes');
const OUT_MP4 = path.join(OUT_DIR, 'stickman-3d-eiffel.mp4');

fs.mkdirSync(KEYFRAME_DIR, { recursive: true });

// Register crisp bold Chinese + Archivo Black fonts
const msyhBold = 'C:\\Windows\\Fonts\\msyhbd.ttc';
const simhei = 'C:\\Windows\\Fonts\\simhei.ttf';
const archivo = 'C:\\Users\\11813\\.gemini\\antigravity\\scratch\\stickman-video-director\\skills\\directing-stickman-videos\\assets\\fonts\\ArchivoBlack.ttf';

if (fs.existsSync(msyhBold)) GlobalFonts.registerFromPath(msyhBold, 'YaHeiBold');
if (fs.existsSync(simhei)) GlobalFonts.registerFromPath(simhei, 'SimHeiBold');
if (fs.existsSync(archivo)) GlobalFonts.registerFromPath(archivo, 'ArchivoBlack');

const timeline = JSON.parse(fs.readFileSync(TIMELINE_PATH, 'utf8'));
const { width, height, fps, totalDuration, beats } = timeline;
const totalFrames = Math.ceil(totalDuration * fps);

// Pick 1 peak keyframe per beat for visual verification
const keyframeTargets = new Map();
const peakRatios = [0.62, 0.58, 0.55, 0.62, 0.42, 0.78];
beats.forEach((b, i) => {
  const f = Math.round((b.start + b.duration * peakRatios[i]) * fps);
  keyframeTargets.set(f, `beat${i + 1}_peak.png`);
});

console.log(`Rendering ${totalFrames} frames (${width}x${height} @ ${fps}fps, ${totalDuration}s) -> ${OUT_MP4}`);

const canvas = createCanvas(width, height);
const ctx = canvas.getContext('2d');

const ff = spawn(
  ffmpegPath,
  [
    '-y',
    '-f', 'rawvideo',
    '-pixel_format', 'rgba',
    '-video_size', `${width}x${height}`,
    '-framerate', String(fps),
    '-i', 'pipe:0',
    '-i', AUDIO_PATH,
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '18',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-shortest',
    '-movflags', '+faststart',
    OUT_MP4
  ],
  { stdio: ['pipe', 'ignore', 'pipe'] }
);

let ffErr = '';
ff.stderr.on('data', (d) => {
  ffErr += d.toString();
});

const startTime = Date.now();

async function run() {
  for (let frame = 0; frame < totalFrames; frame++) {
    const t = frame / fps;
    const state = evaluateStoryState(t, timeline);
    ctx.clearRect(0, 0, width, height);
    renderSceneFrame(ctx, width, height, state, t, {
      mode: '3d',
      fontFamily: '"YaHeiBold", "SimHeiBold", "ArchivoBlack", sans-serif',
      showCaptions: true
    });

    if (keyframeTargets.has(frame)) {
      const pngBuf = canvas.toBuffer('image/png');
      fs.writeFileSync(path.join(KEYFRAME_DIR, keyframeTargets.get(frame)), pngBuf);
    }

    const raw = ctx.getImageData(0, 0, width, height).data;
    const ok = ff.stdin.write(Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength));
    if (!ok) {
      await new Promise((resolve) => ff.stdin.once('drain', resolve));
    }

    if (frame % 150 === 0 || frame === totalFrames - 1) {
      const pct = Math.round(((frame + 1) / totalFrames) * 100);
      console.log(`Progress: ${pct}% (${frame + 1}/${totalFrames})`);
    }
  }

  ff.stdin.end();
  const code = await new Promise((resolve) => ff.on('close', resolve));
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  if (code !== 0) {
    console.error('FFmpeg failed with code', code);
    console.error(ffErr.slice(-1500));
    process.exit(1);
  }
  const sizeMB = (fs.statSync(OUT_MP4).size / (1024 * 1024)).toFixed(2);
  console.log(`DONE in ${elapsed}s! Output: ${OUT_MP4} (${sizeMB} MB)`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
