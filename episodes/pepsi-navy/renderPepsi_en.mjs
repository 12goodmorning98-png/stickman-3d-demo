import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import ffmpegPath from 'ffmpeg-static';
import { evaluatePepsiState, renderPepsiFrame } from './engine3d_pepsi.mjs';

const ROOT = 'C:\\Users\\11813\\.gemini\\antigravity\\scratch\\stickman-3d-demo';
const EP_DIR = path.join(ROOT, 'episodes', 'pepsi-navy');
const TIMELINE_PATH = path.join(EP_DIR, 'timeline_en.json');
const AUDIO_PATH = path.join(EP_DIR, 'mixed_en.wav');
const OUT_DIR = path.join(ROOT, 'output');
const KEYFRAME_DIR = path.join(OUT_DIR, 'pepsi-en-keyframes');
const OUT_MP4 = path.join(OUT_DIR, 'stickman-3d-pepsi-navy-en.mp4');

fs.mkdirSync(KEYFRAME_DIR, { recursive: true });

// Exact B6 Sample-1 approved English caption font (Archivo Black) + bold Chinese subtitle font
const archivo = 'C:\\Users\\11813\\.gemini\\antigravity\\scratch\\stickman-video-director\\skills\\directing-stickman-videos\\assets\\fonts\\ArchivoBlack.ttf';
const msyhBold = 'C:\\Windows\\Fonts\\msyhbd.ttc';
const simhei = 'C:\\Windows\\Fonts\\simhei.ttf';
if (fs.existsSync(archivo)) GlobalFonts.registerFromPath(archivo, 'ArchivoBlack');
if (fs.existsSync(msyhBold)) GlobalFonts.registerFromPath(msyhBold, 'YaHeiBold');
if (fs.existsSync(simhei)) GlobalFonts.registerFromPath(simhei, 'SimHeiBold');

const timeline = JSON.parse(fs.readFileSync(TIMELINE_PATH, 'utf8'));
const { width, height, fps, totalDuration, beats } = timeline;
const totalFrames = Math.ceil(totalDuration * fps);

const keyframeTargets = new Map();
const peakRatios = [0.64, 0.72, 0.74, 0.62, 0.72, 0.78];
beats.forEach((b, i) => {
  const f = Math.round((b.start + b.duration * peakRatios[i]) * fps);
  keyframeTargets.set(f, `beat${i + 1}_en.png`);
});

console.log(`Rendering English Pepsi Navy: ${totalFrames} frames (${width}x${height} @ ${fps}fps, ${totalDuration}s) -> ${OUT_MP4}`);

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
ff.stderr.on('data', (d) => { ffErr += d.toString(); });
const startTime = Date.now();

async function run() {
  for (let frame = 0; frame < totalFrames; frame++) {
    const t = frame / fps;
    const state = evaluatePepsiState(t, timeline);
    ctx.clearRect(0, 0, width, height);
    renderPepsiFrame(
      ctx,
      width,
      height,
      state,
      t,
      '"ArchivoBlack", "Arial Black", sans-serif',
      'SODA FOR SUBS!',
      '"YaHeiBold", "SimHeiBold", sans-serif'
    );

    if (keyframeTargets.has(frame)) {
      fs.writeFileSync(path.join(KEYFRAME_DIR, keyframeTargets.get(frame)), canvas.toBuffer('image/png'));
    }

    const raw = ctx.getImageData(0, 0, width, height).data;
    const ok = ff.stdin.write(Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength));
    if (!ok) await new Promise((resolve) => ff.stdin.once('drain', resolve));

    if (frame % 200 === 0 || frame === totalFrames - 1) {
      console.log(`Progress: ${Math.round(((frame + 1) / totalFrames) * 100)}% (${frame + 1}/${totalFrames})`);
    }
  }

  ff.stdin.end();
  const code = await new Promise((resolve) => ff.on('close', resolve));
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  if (code !== 0) {
    console.error('FFmpeg failed:', code, ffErr.slice(-1500));
    process.exit(1);
  }
  const sizeMB = (fs.statSync(OUT_MP4).size / (1024 * 1024)).toFixed(2);
  console.log(`DONE in ${elapsed}s! Output: ${OUT_MP4} (${sizeMB} MB)`);
}

run().catch((err) => { console.error(err); process.exit(1); });
