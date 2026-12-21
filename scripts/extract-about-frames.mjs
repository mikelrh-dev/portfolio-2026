// Extract the About frame sequence from the source MP4 (spike 002, set C):
// 144 frames @18fps, 1600w, libwebp q70 -> public/assets/sequences/about/
// Plus the mobile poster (legacy filename kept: mobile branch references it).
// Requires ffmpeg in PATH. Usage: node scripts/extract-about-frames.mjs [source.mp4]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, rmSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2]
  ? resolve(process.argv[2])
  : join(root, 'assets/animAboutMe/Human_activating_AI_network_28d01321_1080p.mp4');
const outDir = join(root, 'public/assets/sequences/about');

if (!existsSync(src)) throw new Error(`Source MP4 not found: ${src}`);
try {
  execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
} catch {
  throw new Error('ffmpeg not found in PATH — install it to regenerate the About sequence.');
}

mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir)) {
  if (/^frame-\d+\.webp$/.test(f)) rmSync(join(outDir, f));
}

console.log(`Desktop sequence (18fps, 1600w, q70) from ${src}`);
execFileSync('ffmpeg', [
  '-y', '-i', src,
  '-vf', 'fps=18,scale=1600:-2',
  '-c:v', 'libwebp', '-q:v', '70',
  join(outDir, 'frame-%03d.webp'),
], { stdio: 'inherit' });

// Mobile poster: portrait crop centered on the face in the final frames.
console.log('Mobile poster (portrait crop @7.6s)');
execFileSync('ffmpeg', [
  '-y', '-ss', '7.6', '-i', src,
  '-vf', 'crop=608:1080:656:0,scale=720:1280',
  '-frames:v', '1', '-c:v', 'libwebp', '-q:v', '75',
  join(outDir, 'frame-143-mobile.webp'),
], { stdio: 'inherit' });

const frames = readdirSync(outDir).filter((f) => /^frame-\d+\.webp$/.test(f));
const totalMB = frames.reduce((s, f) => s + statSync(join(outDir, f)).size, 0) / 1024 / 1024;
console.log(`Done: ${frames.length} frames, ${totalMB.toFixed(2)} MB total in public/assets/sequences/about/`);
