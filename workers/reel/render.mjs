#!/usr/bin/env node
// Turns a storyboard into a 9:16 MP4. Runs the same way on a laptop and as a
// Cloud Run job. It holds no keys: every input and output is a short-lived
// link (or, locally, a path), so the worst a leaked spec can do is expire.

import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile, copyFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The photo is prepared at this much larger than the frame, so the tightest
// framing still samples real pixels rather than enlarging them.
const ZOOM = 0.1;
const CAPTION = { delay: 0.25, rise: 0.45, lift: 44 };
const FETCH_WAIT_MS = 60_000;
// Cloud Run shows ffmpeg every core on the host, not the ones it may use, and
// x264 sizes its threads, and the frames they hold, to what it sees.
const CPUS = Number(process.env.WORKER_CPUS) || 2;

const isUrl = (where) => /^https?:\/\//.test(where);

async function fetchBytes(where) {
  if (!isUrl(where)) return readFile(where);
  const response = await fetch(where, { signal: AbortSignal.timeout(FETCH_WAIT_MS) });
  if (!response.ok) throw new Error(`could not read an input: ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

async function store(where, bytes, type) {
  if (!isUrl(where)) return writeFile(where, bytes);
  const response = await fetch(where, { method: "PUT", body: bytes, headers: { "Content-Type": type }, signal: AbortSignal.timeout(FETCH_WAIT_MS) });
  if (!response.ok) throw new Error(`could not write the result: ${response.status}`);
}

async function readSpec() {
  const where = process.argv[2] ?? process.env.SPEC_URL;
  if (!where) throw new Error("Give a spec path, or set SPEC_URL");
  return JSON.parse((await fetchBytes(where)).toString("utf8"));
}

// Smoothstep, so each move eases in and out instead of starting with a jolt.
function eased(frames) {
  const p = `(in/${Math.max(frames - 1, 1)})`;
  return `(${p}*${p}*(3-2*${p}))`;
}

// Samples a moving window of the photo with sub-pixel accuracy. zoompan snaps
// to whole pixels, which shows as a judder on slow pans.
function move(motion, frames) {
  const e = eased(frames);
  const tight = (1 / (1 + ZOOM)).toFixed(6);
  const loose = (1 - tight).toFixed(6);
  const centre = (span) => (fraction) => `(${span}-${span}*${fraction})/2`;
  const plans = {
    in: [`(1-${loose}*${e})`, centre("W"), centre("H")],
    out: [`(${tight}+${loose}*${e})`, centre("W"), centre("H")],
    left: [tight, (f) => `(W-W*${f})*(1-${e})`, centre("H")],
    right: [tight, (f) => `(W-W*${f})*${e}`, centre("H")],
  };
  const [f, xOf, yOf] = plans[motion] ?? plans.in;
  const x = xOf(f);
  const y = yOf(f);
  const right = `${x}+W*${f}`;
  const bottom = `${y}+H*${f}`;
  return `perspective=x0='${x}':y0='${y}':x1='${right}':y1='${y}':x2='${x}':y2='${bottom}':x3='${right}':y3='${bottom}':interpolation=linear:eval=frame`;
}

// Each image is read once and repeated inside the graph. Looping at the input
// instead makes ffmpeg queue every later scene's frames up front: 2 GB for one reel.
function hold(frames, fps) {
  return `loop=loop=${frames - 1}:size=1:start=0,setpts=N/${fps}/TB,fps=${fps}`;
}

export function buildArgs(spec, files, outPath) {
  const { width, height, fps, crossfade: fade } = spec;
  const inputs = [];
  const chains = [];
  const clipLengths = [];
  let inputCount = 0;
  const addInput = (...parts) => {
    inputs.push(...parts);
    return inputCount++;
  };

  spec.scenes.forEach((scene, index) => {
    const length = scene.seconds + fade;
    clipLengths.push(length);
    const frames = Math.round(length * fps);
    const photo = addInput("-framerate", String(fps), "-i", files.photos[index]);
    const motion = `[${photo}:v]${hold(frames, fps)},${move(scene.motion, frames)},scale=${width}:${height},setsar=1,format=yuv420p,settb=AVTB`;
    if (!files.overlays[index]) {
      chains.push(`${motion}[s${index}]`);
      return;
    }
    const overlay = addInput("-framerate", String(fps), "-i", files.overlays[index]);
    const { delay, rise, lift } = CAPTION;
    const y = `if(lt(t,${delay}),${lift},if(lt(t,${delay + rise}),${lift}*(1-(t-${delay})/${rise}),0))`;
    chains.push(`${motion}[m${index}]`);
    chains.push(`[${overlay}:v]${hold(frames, fps)},format=rgba,fade=t=in:st=${delay}:d=${rise}:alpha=1[o${index}]`);
    chains.push(`[m${index}][o${index}]overlay=x=0:y='${y}':shortest=1,format=yuv420p,settb=AVTB[s${index}]`);
  });

  const end = addInput("-framerate", String(fps), "-i", files.end);
  chains.push(`[${end}:v]scale=${width}:${height},setsar=1,format=yuv420p,${hold(Math.round(spec.end.seconds * fps), fps)},settb=AVTB[s${spec.scenes.length}]`);
  clipLengths.push(spec.end.seconds);

  let last = "s0";
  let elapsed = clipLengths[0];
  for (let index = 1; index < clipLengths.length; index += 1) {
    const label = index === clipLengths.length - 1 ? "video" : `x${index}`;
    chains.push(`[${last}][s${index}]xfade=transition=fade:duration=${fade}:offset=${(elapsed - fade).toFixed(3)}[${label}]`);
    elapsed += clipLengths[index] - fade;
    last = label;
  }

  const total = elapsed;
  return {
    total,
    args: [
      "-hide_banner", "-loglevel", "error", "-y",
      ...inputs,
      "-f", "lavfi", "-t", total.toFixed(3), "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
      "-filter_complex_threads", String(CPUS),
      "-filter_complex", chains.join(";"),
      "-map", "[video]", "-map", `${inputCount}:a`,
      "-threads", String(CPUS + 1), "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-maxrate", "6M", "-bufsize", "12M",
      "-pix_fmt", "yuv420p", "-profile:v", "high", "-r", String(fps),
      "-c:a", "aac", "-b:a", "64k", "-shortest", "-movflags", "+faststart",
      outPath,
    ],
  };
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
    let errors = "";
    child.stderr.on("data", (chunk) => (errors = (errors + chunk).slice(-2000)));
    child.on("error", reject);
    child.on("close", (code, signal) => {
      if (code === 0) return resolve();
      const why = signal === "SIGKILL" ? "ffmpeg was killed, usually for running out of memory" : `ffmpeg exited ${code ?? signal}`;
      reject(new Error(`${why}: ${errors.trim()}`));
    });
  });
}

// Each photo is cut to the reel's shape once, rather than on every frame.
async function preparePhoto(path, width, height) {
  const w = Math.round((width * (1 + ZOOM)) / 2) * 2;
  const h = Math.round((height * (1 + ZOOM)) / 2) * 2;
  const prepared = `${path}-prepared.jpg`;
  await runFfmpeg(["-hide_banner", "-loglevel", "error", "-y", "-i", path, "-vf", `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`, "-frames:v", "1", "-q:v", "2", prepared]);
  return prepared;
}

async function fetchInto(dir, name, where) {
  const path = join(dir, name);
  if (isUrl(where)) await writeFile(path, await fetchBytes(where));
  else await copyFile(where, path);
  return path;
}

async function main() {
  const started = Date.now();
  const spec = await readSpec();
  const dir = await mkdtemp(join(tmpdir(), "reel-"));
  try {
    const files = {
      photos: await Promise.all(spec.scenes.map(async (scene, index) => preparePhoto(await fetchInto(dir, `photo-${index}`, scene.photo), spec.width, spec.height))),
      overlays: await Promise.all(spec.scenes.map((scene, index) => (scene.overlay ? fetchInto(dir, `overlay-${index}.png`, scene.overlay) : null))),
      end: await fetchInto(dir, "end.png", spec.end.image),
    };
    const outPath = join(dir, "reel.mp4");
    const { args, total } = buildArgs(spec, files, outPath);
    const encodeStarted = Date.now();
    await runFfmpeg(args);
    const encodeSeconds = (Date.now() - encodeStarted) / 1000;
    const bytes = await readFile(outPath);
    await store(spec.output, bytes, "video/mp4");
    const report = { state: "done", seconds: total, bytes: (await stat(outPath)).size, encodeSeconds, totalSeconds: (Date.now() - started) / 1000 };
    if (spec.status) await store(spec.status, Buffer.from(JSON.stringify(report)), "application/json");
    console.log(JSON.stringify(report));
  } catch (error) {
    const report = { state: "failed", reason: String(error.message ?? error).slice(0, 500) };
    if (spec.status) await store(spec.status, Buffer.from(JSON.stringify(report)), "application/json").catch(() => undefined);
    console.error(JSON.stringify(report));
    process.exitCode = 1;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();
