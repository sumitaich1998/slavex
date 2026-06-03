// =============================================================================
// scripts/e2e.mjs — headless end-to-end smoke + visual test for slavex.
// =============================================================================
// Launches Chromium with software WebGL (SwiftShader), loads the production
// server (http://localhost:8787), and:
//   1. collects console + pageerror; FAILS on uncaught errors
//   2. screenshots the default view
//   3. drives the pose pipeline directly (arm raise, finger pose)
//   4. switches body mannequin <-> human
//   5. does ONE real brain round-trip (window.runCommand)
// Produces screenshots/0*.png and prints a JSON summary. Exit code != 0 on fail.
// =============================================================================

import { chromium } from 'playwright';
import { mkdirSync, statSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SHOTS = path.join(ROOT, 'screenshots');
const URL_BASE = process.env.E2E_URL || 'http://localhost:8787';
mkdirSync(SHOTS, { recursive: true });

const fail = (msg) => {
  console.error(`\n[e2e] FAIL: ${msg}`);
  process.exitCode = 1;
};
const shot = (n) => path.join(SHOTS, n);
const sizeKB = (p) => Math.round(statSync(p).size / 1024);

// Crude "did anything render / change" check: compare two PNG byte buffers.
function bufDiffRatio(aPath, bPath) {
  const a = readFileSync(aPath);
  const b = readFileSync(bPath);
  const n = Math.min(a.length, b.length);
  let diff = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) diff++;
  return diff / Math.max(a.length, b.length);
}

const browser = await chromium.launch({
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--enable-webgl',
  ],
});

const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });

const consoleMsgs = [];
const pageErrors = [];
page.on('console', (m) => consoleMsgs.push({ type: m.type(), text: m.text() }));
page.on('pageerror', (e) => pageErrors.push({ message: e.message, stack: String(e.stack || '').split('\n').slice(0, 4).join(' | ') }));

const settle = async (ms = 350) => {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await page.waitForTimeout(ms);
};

// Drive N animation frames. PoseEngine clamps dt to 50ms/frame, and headless
// SwiftShader renders slowly, so wall-clock waits don't reliably finish a timed
// transition. Pumping frames guarantees the pose interpolation completes.
const pumpFrames = async (n = 40) =>
  page.evaluate(
    (count) =>
      new Promise((res) => {
        let i = 0;
        const f = () => (++i >= count ? res() : requestAnimationFrame(f));
        requestAnimationFrame(f);
      }),
    n
  );

const summary = { url: URL_BASE, steps: {}, webgl: null, brain: null, bodySwitch: null };

try {
  console.log(`[e2e] loading ${URL_BASE}`);
  await page.goto(URL_BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });

  // Wait for the app to wire up + the render loop to be live.
  await page.waitForFunction(() => window.slavex && window.slavex.poseEngine && window.runCommand, null, { timeout: 30000 });
  await settle(700);

  // Confirm WebGL is genuinely running (renderer string + context).
  summary.webgl = await page.evaluate(() => {
    const r = window.slavex.scene.renderer;
    const gl = r.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      isWebGL2: !!r.capabilities.isWebGL2,
      vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : 'n/a',
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'n/a',
      drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    };
  });
  console.log('[e2e] webgl:', JSON.stringify(summary.webgl));

  // ---- 1. default view --------------------------------------------------------
  await page.screenshot({ path: shot('01-default.png') });
  summary.steps.default = { file: '01-default.png', kb: sizeKB(shot('01-default.png')) };

  // ---- 2. arm raised (drive pose pipeline directly) --------------------------
  await page.evaluate(() => {
    window.slavex.poseEngine.apply({ durationMs: 1, pose: { RightUpperArm: [0, 0, 90] } });
  });
  await settle(500);
  await page.screenshot({ path: shot('02-arm-raised.png') });
  summary.steps.armRaised = { file: '02-arm-raised.png', kb: sizeKB(shot('02-arm-raised.png')) };

  // ---- 3. finger pose (point_down_left_index) + raise the hand to show it -----
  await page.evaluate(() => {
    const P = window.slavex.rig.CALIBRATION_POSES.point_down_left_index;
    // Reset right arm to rest, and bring the LEFT hand up & forward so the
    // articulated fingers are clearly visible to the camera.
    window.slavex.poseEngine.apply({
      durationMs: 1,
      pose: {
        RightUpperArm: [0, 0, -90],
        LeftUpperArm: [90, 0, -10],
        LeftForearm: [0, 0, -75],
        ...P,
      },
    });
  });
  await settle(500);
  await page.screenshot({ path: shot('03-finger.png') });
  summary.steps.finger = { file: '03-finger.png', kb: sizeKB(shot('03-finger.png')) };

  // reset to rest before switching bodies
  await page.evaluate(() => {
    window.slavex.poseEngine.apply({ durationMs: 1, pose: window.slavex.rig.REST_POSE });
  });
  await settle(400);

  // ---- 4. switch body to human ----------------------------------------------
  summary.bodySwitch = await page.evaluate(async () => {
    await window.slavex.characterManager.ready;
    const available = window.slavex.characterManager.availableBodies();
    const made = window.slavex.characterManager.setActive('human');
    window.slavex.hud.setBodyOptions(available, made); // reflect in the HUD toggle
    return { available, activeAfterRequest: made, getActive: window.slavex.characterManager.getActive() };
  });
  console.log('[e2e] bodySwitch:', JSON.stringify(summary.bodySwitch));
  await settle(700);
  await page.screenshot({ path: shot('04-human.png') });
  summary.steps.human = { file: '04-human.png', kb: sizeKB(shot('04-human.png')) };

  // switch back to mannequin for the brain command
  await page.evaluate(() => {
    window.slavex.characterManager.setActive('mannequin');
    window.slavex.hud.setBodyOptions(window.slavex.characterManager.availableBodies(), 'mannequin');
  });
  await settle(400);

  // ---- 5. ONE real brain round-trip -----------------------------------------
  console.log('[e2e] running real brain command (this can take ~15-90s)…');
  summary.brain = await page.evaluate(async () => {
    // Capture the Action the pipeline applies.
    window.__lastAction = null;
    const pe = window.slavex.poseEngine;
    const orig = pe.apply.bind(pe);
    pe.apply = (a) => { window.__lastAction = a; return orig(a); };
    const t0 = performance.now();
    await window.runCommand('raise both arms above your head');
    const ms = Math.round(performance.now() - t0);
    return { ms, action: window.__lastAction };
  });
  console.log(`[e2e] brain returned in ${summary.brain.ms}ms`);
  console.log('[e2e] brain action:', JSON.stringify(summary.brain.action));
  await pumpFrames(50); // let the timed pose interpolate fully to its target
  await settle(400);
  await page.screenshot({ path: shot('05-brain-command.png') });
  summary.steps.brain = { file: '05-brain-command.png', kb: sizeKB(shot('05-brain-command.png')) };

  // ---- 6. WALK must TRANSLATE the body across the floor (the locomotion bug) --
  // Reset to a known spot, snapshot, drive a real moveTo, then snapshot again and
  // confirm the character actually ended up somewhere else (not flapping in place).
  await page.evaluate(() => {
    window.slavex.poseEngine.apply({ durationMs: 1, pose: window.slavex.rig.REST_POSE, root: { x: 0, y: 0, z: 0, faceDeg: 0 } });
  });
  await pumpFrames(12);
  await settle(200);
  await page.screenshot({ path: shot('06-walk-start.png') });
  const walkStart = await page.evaluate(() => {
    const p = window.slavex.characterManager.object3D.position;
    return { x: p.x, z: p.z };
  });

  await page.evaluate(() => {
    window.slavex.poseEngine.apply({ durationMs: 2500, moveTo: { target: 'kitchen' }, say: 'Walking to the kitchen.' });
  });
  await pumpFrames(220); // dt is clamped to 50ms/frame, so this is plenty to arrive
  await settle(300);
  await page.screenshot({ path: shot('07-walk-end.png') });
  const walkEnd = await page.evaluate(() => {
    const p = window.slavex.characterManager.object3D.position;
    return { x: p.x, z: p.z };
  });

  const r2 = (n) => Number(n.toFixed(2));
  const walkDist = Math.hypot(walkEnd.x - walkStart.x, walkEnd.z - walkStart.z);
  summary.walk = { start: { x: r2(walkStart.x), z: r2(walkStart.z) }, end: { x: r2(walkEnd.x), z: r2(walkEnd.z) }, distance: r2(walkDist) };
  console.log('[e2e] walk:', JSON.stringify(summary.walk));
  summary.steps.walkStart = { file: '06-walk-start.png', kb: sizeKB(shot('06-walk-start.png')) };
  summary.steps.walkEnd = { file: '07-walk-end.png', kb: sizeKB(shot('07-walk-end.png')) };

  // ---- assertions ------------------------------------------------------------
  if (pageErrors.length) fail(`${pageErrors.length} uncaught page error(s)`);

  const consoleErrors = consoleMsgs.filter((m) => m.type === 'error');
  summary.consoleErrorCount = consoleErrors.length;
  summary.consoleWarnCount = consoleMsgs.filter((m) => m.type === 'warning').length;

  // Non-blank gate: each shot should be a non-trivial PNG.
  for (const [k, v] of Object.entries(summary.steps)) {
    if (v.kb < 12) fail(`screenshot ${v.file} is suspiciously small (${v.kb}KB) — possible blank canvas`);
  }
  // The arm-raise must visibly change pixels vs default.
  summary.armRaiseDiff = Number(bufDiffRatio(shot('01-default.png'), shot('02-arm-raised.png')).toFixed(4));
  if (summary.armRaiseDiff < 0.01) fail(`arm-raise produced almost no pixel change (${summary.armRaiseDiff}) — pose may not be applying`);

  // The walk must translate the body well off its start spot (locomotion bug gate).
  if (!summary.walk || summary.walk.distance < 1.0) fail(`walk did not translate the body (moved ${summary.walk?.distance}m) — locomotion broken`);
  summary.walkDiff = Number(bufDiffRatio(shot('06-walk-start.png'), shot('07-walk-end.png')).toFixed(4));
  if (summary.walkDiff < 0.01) fail(`walk produced almost no pixel change (${summary.walkDiff}) — body may not be moving on screen`);

  if (summary.webgl.drawingBuffer[0] < 10) fail('WebGL drawing buffer has no size');
} catch (err) {
  fail(`exception: ${err && err.message}`);
  summary.exception = String(err && err.stack || err);
} finally {
  // Surface console errors/warnings in the report.
  summary.consoleSample = consoleMsgs.slice(0, 40);
  summary.pageErrors = pageErrors;
  console.log('\n===== E2E SUMMARY =====');
  console.log(JSON.stringify(summary, null, 2));
  await browser.close();
}

if (process.exitCode) console.error('\n[e2e] completed WITH FAILURES');
else console.log('\n[e2e] all checks passed');
