// Input: mouse placement, hand-tool dragging, barrel clicks, and the full
// keyboard map. Translates raw events into game and builder actions.

import { TOOLS } from './config.js';
import { ghostPose, ghostValid, placePart, jointClick, pinClick } from './build.js';
import { setMode, cycleMaterial, eraseAt, detonate, emitHud } from './game.js';
import { bodyAtPoint } from './physics.js';

const { Constraint, Composite } = window.Matter;

export function attachInput(canvas, game, builder, hooks) {
  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toWorld(event);
    builder.mouse.x = p.x;
    builder.mouse.y = p.y;
    hooks.onAim();
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = toWorld(event);
    builder.mouse.x = p.x;
    builder.mouse.y = p.y;
    builder.mouse.down = true;
    if (game.audio) game.audio.unlock();
    handlePress(game, builder, hooks);
  });

  window.addEventListener('mouseup', () => {
    builder.mouse.down = false;
    if (builder.drag) {
      Composite.remove(game.phys.world, builder.drag);
      builder.drag = null;
    }
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    builder.angle += (event.deltaY > 0 ? 1 : -1) * (Math.PI / 36);
    hooks.onAim();
  }, { passive: false });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    game.keys[key] = true;
    if (key === ' ') {
      event.preventDefault();
      setMode(game, game.mode === 'run' ? 'build' : 'run');
      hooks.onMode();
    } else if (key === 'q') {
      builder.angle -= Math.PI / 36;
      hooks.onAim();
    } else if (key === 'e') {
      builder.angle += Math.PI / 36;
      hooks.onAim();
    } else if (key === 'r') {
      builder.angle = 0;
      hooks.onAim();
    } else if (key === 'm') {
      cycleMaterial(game);
      hooks.onAim();
    } else if (key === 'g') {
      builder.snap = !builder.snap;
      hooks.onAim();
    } else {
      const tool = TOOLS.find((t) => t.key.toLowerCase() === key);
      if (tool) {
        game.tool = tool.id;
        builder.pending = null;
        hooks.onTool();
      }
    }
  });

  window.addEventListener('keyup', (event) => {
    game.keys[event.key.toLowerCase()] = false;
  });
}

function handlePress(game, builder, hooks) {
  const { x, y } = builder.mouse;
  const tool = game.tool;

  if (tool === 'hand') {
    const body = bodyAtPoint(game.phys, x, y);
    if (body && body.plugin.timber.explosive && game.mode === 'run') {
      detonate(game, body);
      return;
    }
    if (body && !body.isStatic) {
      builder.drag = Constraint.create({
        pointA: { x, y },
        bodyB: body,
        pointB: { x: x - body.position.x, y: y - body.position.y },
        stiffness: 0.08,
        damping: 0.06,
      });
      Composite.add(game.phys.world, builder.drag);
    }
    return;
  }

  if (game.mode !== 'build') return;

  if (tool === 'erase') {
    eraseAt(game, x, y);
    return;
  }
  if (tool === 'bolt' || tool === 'rope') {
    const status = jointClick(game.phys, builder, tool);
    if ((status === 'bolted' || status === 'roped' || status === 'pinned') && game.audio) game.audio.bolt();
    emitHud(game);
    hooks.onAim();
    return;
  }
  if (tool === 'pin') {
    if (pinClick(game.phys, builder) && game.audio) game.audio.bolt();
    emitHud(game);
    return;
  }
  const pose = ghostPose(builder, tool);
  if (pose && ghostValid(game.phys, pose)) {
    placePart(game.phys, tool, game.material, pose);
    if (game.audio) game.audio.place();
    emitHud(game);
  }
}

// The hand drag follows the mouse each frame while held.
export function updateDrag(game, builder) {
  if (builder.drag) {
    builder.drag.pointA.x = builder.mouse.x;
    builder.drag.pointA.y = builder.mouse.y;
  }
}
