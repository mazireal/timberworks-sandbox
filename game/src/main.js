// Timberworks boot: builds the toolbar, wires the HUD, runs the fixed-step
// loop, and stages deterministic screenshots when ?shot= is present.

import { TOOLS, MATERIALS, STEP_MS } from './config.js';
import { createGame, loadScene, resetScene, clearBuild, setMode, cycleMaterial, updateGame, partsUsed, progressText, scoreNow, SCENES } from './game.js';
import { createBuilder, ghostPose, ghostValid } from './build.js';
import { attachInput, updateDrag } from './input.js';
import { renderFrame } from './render.js';
import { shakeOffset } from './effects.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { SCENE_ORDER } from './scenes.js';

const TOOL_ICONS = {
  beam: '<svg width="34" height="14"><rect x="1" y="4" width="32" height="7" rx="2" fill="#b07a3f"/></svg>',
  strut: '<svg width="26" height="16"><rect x="1" y="6" width="24" height="5" rx="2" fill="#cf9a5c" transform="rotate(-18 13 8)"/></svg>',
  block: '<svg width="20" height="20"><rect x="2" y="2" width="16" height="16" rx="2" fill="#8d97a3"/></svg>',
  wheel: '<svg width="22" height="22"><circle cx="11" cy="11" r="9" fill="#33414f"/><circle cx="11" cy="11" r="3" fill="#ffd479"/></svg>',
  crate: '<svg width="20" height="20"><rect x="2" y="2" width="16" height="16" fill="#c99a5b"/><path d="M2 2 L18 18 M18 2 L2 18" stroke="#8a5f2e" stroke-width="2"/></svg>',
  barrel: '<svg width="16" height="22"><rect x="2" y="1" width="12" height="20" rx="3" fill="#b03a30"/><rect x="2" y="6" width="12" height="3" fill="#7e241c"/></svg>',
  ball: '<svg width="20" height="20"><circle cx="10" cy="10" r="8" fill="#d9534f"/><circle cx="10" cy="10" r="4.5" fill="none" stroke="#fff" stroke-width="2"/></svg>',
  bolt: '<svg width="22" height="22"><circle cx="11" cy="11" r="5" fill="#33414f"/><circle cx="11" cy="11" r="2" fill="#ffd479"/><path d="M11 1 V6 M11 16 V21 M1 11 H6 M16 11 H21" stroke="#9db4c6" stroke-width="2"/></svg>',
  rope: '<svg width="30" height="16"><path d="M2 3 Q15 15 28 3" stroke="#c9a86a" stroke-width="3" fill="none"/></svg>',
  pin: '<svg width="20" height="22"><circle cx="10" cy="6" r="4" fill="#ffd479"/><path d="M10 10 V21" stroke="#eef3f7" stroke-width="3"/></svg>',
  erase: '<svg width="22" height="22"><path d="M5 17 L15 5 L19 9 L12 17 Z" fill="#e8a3b8"/><path d="M4 20 H20" stroke="#9db4c6" stroke-width="2"/></svg>',
  hand: '<svg width="22" height="22"><path d="M7 21 V9 a2 2 0 0 1 4 0 V6 a2 2 0 0 1 4 0 v3 a2 2 0 0 1 4 0 v6 a6 6 0 0 1 -6 6 Z" fill="#f2c894"/></svg>',
};

function buildToolbar(game, onTool) {
  const row = document.getElementById('tool-row');
  row.innerHTML = '';
  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool-btn' + (game.tool === tool.id ? ' active' : '');
    btn.dataset.tool = tool.id;
    btn.title = tool.hint;
    btn.innerHTML = '<span class="tool-icon">' + TOOL_ICONS[tool.id] + '</span>' +
      '<span>' + tool.label + '</span><span class="tool-key">' + tool.key + '</span>';
    btn.addEventListener('click', () => {
      game.tool = tool.id;
      onTool();
    });
    row.appendChild(btn);
  }
}

function refreshToolbar(game) {
  document.querySelectorAll('.tool-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === game.tool);
  });
  const tool = TOOLS.find((t) => t.id === game.tool);
  document.getElementById('tool-hint').textContent = tool ? tool.hint : '';
}

function refreshHud(game, builder) {
  const def = SCENES[game.sceneId];
  document.getElementById('objective-text').textContent = def.objective;
  document.getElementById('objective-progress').textContent = progressText(game);
  document.getElementById('hud-parts').textContent =
    'Parts ' + partsUsed(game) + (def.par ? ' / par ' + def.par : ' (free)');
  document.getElementById('hud-score').textContent = 'Score ' + scoreNow(game);
  document.getElementById('hud-mode').textContent =
    game.mode === 'run' ? 'RUN — physics live · A/D drives' : 'BUILD — physics paused';
  document.getElementById('btn-build').classList.toggle('active', game.mode === 'build');
  document.getElementById('btn-run').classList.toggle('active', game.mode === 'run');
  document.getElementById('btn-material').textContent = 'Material: ' + MATERIALS[game.material].label;
  document.getElementById('btn-grid').textContent = 'Grid: ' + (builder.snap ? 'On' : 'Off');
  document.getElementById('angle-readout').textContent =
    'Angle ' + Math.round(((builder.angle * 180) / Math.PI) % 360) + '°';
  document.querySelectorAll('.scene-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.scene === game.sceneId);
  });
  refreshToolbar(game);
  const overlay = document.getElementById('result-overlay');
  if (game.result) {
    overlay.hidden = false;
    document.getElementById('result-stars').textContent =
      '★ '.repeat(game.result.stars) + '☆ '.repeat(3 - game.result.stars);
    document.getElementById('result-lines').innerHTML = game.result.lines
      .map(([label, value]) => '<li><span>' + label + '</span><b>' + value + '</b></li>')
      .join('');
    document.getElementById('result-total').textContent = 'Total ' + game.result.total;
  } else {
    overlay.hidden = true;
  }
}

function boot() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 1);
  const shot = params.get('shot');
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const game = createGame(seed);
  game.audio = createAudio();
  const builder = createBuilder();
  game.onHud = () => refreshHud(game, builder);

  buildToolbar(game, () => { builder.pending = null; refreshHud(game, builder); });

  document.querySelectorAll('.scene-tab').forEach((tab) => {
    tab.addEventListener('click', () => loadScene(game, tab.dataset.scene));
  });
  document.getElementById('btn-build').addEventListener('click', () => setMode(game, 'build'));
  document.getElementById('btn-run').addEventListener('click', () => setMode(game, 'run'));
  document.getElementById('btn-reset').addEventListener('click', () => resetScene(game));
  document.getElementById('btn-clear').addEventListener('click', () => clearBuild(game));
  document.getElementById('btn-material').addEventListener('click', () => cycleMaterial(game));
  document.getElementById('btn-grid').addEventListener('click', () => {
    builder.snap = !builder.snap;
    refreshHud(game, builder);
  });
  document.getElementById('btn-help').addEventListener('click', () => {
    document.getElementById('help-overlay').hidden = false;
  });
  document.getElementById('btn-close-help').addEventListener('click', () => {
    document.getElementById('help-overlay').hidden = true;
  });
  document.getElementById('btn-again').addEventListener('click', () => resetScene(game));
  document.getElementById('btn-next').addEventListener('click', () => {
    const i = SCENE_ORDER.indexOf(game.sceneId);
    loadScene(game, SCENE_ORDER[(i + 1) % SCENE_ORDER.length]);
  });

  attachInput(canvas, game, builder, {
    onAim: () => refreshHud(game, builder),
    onTool: () => refreshHud(game, builder),
    onMode: () => refreshHud(game, builder),
  });

  function draw() {
    const pose = ghostPose(builder, game.tool);
    renderFrame(ctx, game.phys, game.scene, game.fx, {
      mode: game.mode,
      snap: builder.snap,
      pose,
      poseValid: ghostValid(game.phys, pose),
      material: game.material,
      pending: builder.pending,
      mouse: builder.mouse,
      trail: game.trail,
      shake: shakeOffset(game.fx),
    });
  }

  refreshHud(game, builder);

  if (shot) {
    stageShot(game, builder, shot);
    refreshHud(game, builder);
    draw();
    window.__shotReady = true;
    return;
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const slow = game.keys['shift'] ? 0.35 : 1;
    acc += Math.min(100, now - last) * slow;
    last = now;
    while (acc >= STEP_MS) {
      updateDrag(game, builder);
      updateGame(game, STEP_MS);
      acc -= STEP_MS;
    }
    refreshHud(game, builder);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
