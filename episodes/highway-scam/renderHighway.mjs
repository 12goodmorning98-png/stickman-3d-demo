import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import ffmpegPath from 'ffmpeg-static';

const ROOT = 'C:\\Users\\11813\\.gemini\\antigravity\\scratch\\stickman-3d-demo';
const EP_DIR = path.join(ROOT, 'episodes', 'highway-scam');
const TIMELINE_PATH = path.join(EP_DIR, 'timeline.json');
const AUDIO_PATH = path.join(EP_DIR, 'mixed.wav');
const OUT_DIR = path.join(ROOT, 'output');
const KEYFRAME_DIR = path.join(OUT_DIR, 'highway-keyframes');
const OUT_MP4 = path.join(OUT_DIR, 'stickman-3d-highway-scam.mp4');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ARCHIVO_DIR = 'C:\\Users\\11813\\.gemini\\antigravity\\scratch\\stickman-video-director\\skills\\directing-stickman-videos\\assets\\fonts';
const SYS_FONTS = 'C:\\Windows\\Fonts';

fs.mkdirSync(KEYFRAME_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ttf': 'font/ttf',
  '.ttc': 'font/collection',
  '.json': 'application/json'
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = null;
      if (urlPath === '/' || urlPath === '/scene.html') filePath = path.join(EP_DIR, 'scene.html');
      else if (urlPath.startsWith('/models/')) filePath = path.join(EP_DIR, urlPath.slice(1));
      else if (urlPath.startsWith('/node_modules/')) filePath = path.join(ROOT, urlPath.slice(1));
      else if (urlPath.startsWith('/fonts/')) filePath = path.join(ARCHIVO_DIR, urlPath.slice('/fonts/'.length));
      else if (urlPath.startsWith('/sysfonts/')) filePath = path.join(SYS_FONTS, urlPath.slice('/sysfonts/'.length));
      else if (urlPath === '/favicon.ico') { res.writeHead(204); res.end(); return; }

      if (!filePath || !fs.existsSync(filePath)) {
        res.writeHead(404); res.end('Not found: ' + urlPath); return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function main() {
  const timeline = JSON.parse(fs.readFileSync(TIMELINE_PATH, 'utf8'));
  const { width, height, fps, totalDuration, scenes } = timeline;
  const totalFrames = Math.ceil(totalDuration * fps);

  // Pick 1 peak keyframe per scene for visual inspection
  const keyframeMap = new Map();
  const ratios = [0.52, 0.55, 0.58, 0.52, 0.62, 0.72];
  scenes.forEach((s, i) => {
    keyframeMap.set(Math.round((s.start + s.duration * ratios[i]) * fps), `scene${i + 1}_peak.png`);
  });

  const { server, port } = await startStaticServer();
  console.log(`Local asset server on http://127.0.0.1:${port}`);

  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--no-sandbox'
    ]
  });

  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('pageerror', (err) => console.error('[PAGE ERROR]', err));
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error('[CONSOLE ERR]', msg.text());
  });

  await page.goto(`http://127.0.0.1:${port}/scene.html`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__READY__ === true, { timeout: 20000 });
  await page.evaluate(async (tl) => {
    await document.fonts.ready;
    window.setTimeline(tl);
    // Warm up WebGL shaders & Bloom pass
    window.renderFrameAt(0);
  }, timeline);

  console.log(`Rendering ${totalFrames} WebGL+Bloom frames (${width}x${height} @ ${fps}fps, ${totalDuration}s) -> ${OUT_MP4}`);

  const ff = spawn(
    ffmpegPath,
    [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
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
  const t0 = Date.now();

  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps;
    await page.evaluate((sec) => window.renderFrameAt(sec), t);

    if (keyframeMap.has(f)) {
      const png = await page.screenshot({ type: 'png' });
      fs.writeFileSync(path.join(KEYFRAME_DIR, keyframeMap.get(f)), png);
    }

    const jpg = await page.screenshot({ type: 'jpeg', quality: 94 });
    const ok = ff.stdin.write(jpg);
    if (!ok) await new Promise((r) => ff.stdin.once('drain', r));

    if (f % 120 === 0 || f === totalFrames - 1) {
      console.log(`Progress: ${Math.round(((f + 1) / totalFrames) * 100)}% (${f + 1}/${totalFrames})`);
    }
  }

  ff.stdin.end();
  const code = await new Promise((r) => ff.on('close', r));
  await browser.close();
  server.close();

  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  if (code !== 0) {
    console.error('FFmpeg failed:', code, ffErr.slice(-1500));
    process.exit(1);
  }
  const mb = (fs.statSync(OUT_MP4).size / (1024 * 1024)).toFixed(2);
  console.log(`DONE in ${elapsed}s! Output: ${OUT_MP4} (${mb} MB)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
