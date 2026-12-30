/*
 * AnyTone 878 Kitchen preview - snake easter egg.
 *
 * The radio's snake lives on a 20 x 14 field (8 pixels per cell) beginning
 * below a small status line.  This file deliberately has no DOM or timer
 * dependency.  The host owns the animation loop and calls draw(ctx, nowMs).
 */
(function (root) {
  'use strict';

  var COLS = 20;
  var ROWS = 14;
  var CELL = 8;
  var TOP = 16;
  var STEP_MS = 180;
  var GAME_OVER_MS = 30000;

  var COLORS = {
    bg: '#071118',
    panel: '#0e1e29',
    grid: '#16303b',
    edge: '#294653',
    mint: '#55edce',
    mintDim: '#1b9d8b',
    white: '#f5fbff',
    gray: '#9bb4c3',
    coral: '#ff8d78',
    coralDark: '#9e493e'
  };

  function finiteTime(value) {
    return typeof value === 'number' && isFinite(value) ? value : 0;
  }

  function makeSnake() {
    var snake;
    var food;
    var direction;
    var queuedDirection; var pending = [];
    var score;
    var over;
    var overAt;
    var expired;
    var lastMove;
    var randomState;

    function reset(nowMs) {
      var t = finiteTime(nowMs);
      // Head first.  The initial shape points right, matching the firmware
      // preview and leaving enough room for the first two turns.
      snake = [
        { x: 10, y: 7 },
        { x: 9, y: 7 },
        { x: 8, y: 7 }
      ];
      food = { x: 15, y: 5 };
      direction = 1; // 0 up, 1 right, 2 down, 3 left
      queuedDirection = direction;pending = [];
      score = 0;
      over = false;
      expired = false;
      overAt = 0;
      lastMove = t;
      randomState = 0x5a17;
      // Move the first food off the opening path if a caller modifies the
      // initial state in a debugger.  This also documents the invariant.
      placeFood();
    }

    function nextRandom() {
      // Small deterministic LCG keeps screenshots stable and needs no global
      // random source, while still making each eaten item feel fresh.
      randomState = (randomState * 1103515245 + 12345) & 0x7fffffff;
      return randomState / 0x80000000;
    }

    function occupied(x, y) {
      for (var i = 0; i < snake.length; i += 1) {
        if (snake[i].x === x && snake[i].y === y) return true;
      }
      return false;
    }

    function placeFood() {
      var free = [];
      for (var y = 0; y < ROWS; y += 1) {
        for (var x = 0; x < COLS; x += 1) {
          if (!occupied(x, y)) free.push({ x: x, y: y });
        }
      }
      if (!free.length) {
        // A filled field is a win.  Keep the food harmlessly under the head;
        // the next draw will show the completion state as game over.
        food = { x: snake[0].x, y: snake[0].y };
        finish(lastMove);
        return;
      }
      food = free[Math.floor(nextRandom() * free.length)];
    }

    function finish(nowMs) {
      if (!over) {
        over = true;
        overAt = finiteTime(nowMs);
      }
    }

    function turnBy(delta) {
      if (over) return;
      if(pending.length<2){queuedDirection = ((pending.at(-1) ?? direction) + delta + 4) % 4;pending.push(queuedDirection)}
    }

    function key(action, nowMs) {
      var t = finiteTime(nowMs);
      var a = String(action || '').toLowerCase();

      if (a === 'menu') {
        if (over) {
          reset(t);
          return { restart: true };
        }
        return { handled: true };
      }
      if (expired) return { exit: true, expired: true };
      if (over) return { handled: true, over: true };

      if (a === 'cw' || a === 'clockwise' || a === 'right' || a === 'down') {
        turnBy(1);
        return { handled: true, direction: queuedDirection };
      }
      if (a === 'ccw' || a === 'counterclockwise' || a === 'left' || a === 'up') {
        turnBy(-1);
        return { handled: true, direction: queuedDirection };
      }
      return { handled: false };
    }

    function step(nowMs) {
      var t = finiteTime(nowMs);
      if (over) {
        expired = t - overAt >= GAME_OVER_MS;
        return;
      }
      STEP_MS = Math.max(70,180-5*Math.floor(snake.length/4));
      if (t - lastMove < STEP_MS) return;
      // Avoid a huge jump after a backgrounded tab.  The host can continue
      // drawing normally and the radio-like game remains responsive.
      lastMove = t - ((t - lastMove) % STEP_MS);
      if(pending.length) direction=pending.shift();

      var head = snake[0];
      var dx = direction === 1 ? 1 : direction === 3 ? -1 : 0;
      var dy = direction === 2 ? 1 : direction === 0 ? -1 : 0;
      var next = { x: head.x + dx, y: head.y + dy };
      var eating = next.x === food.x && next.y === food.y;

      if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS) {
        finish(t);
        return;
      }

      // The tail moves away on a non-eating step, so it is legal to enter
      // that last cell.  Every other body segment is a collision.
      var checkLength = eating ? snake.length : snake.length - 1;
      for (var i = 0; i < checkLength; i += 1) {
        if (snake[i].x === next.x && snake[i].y === next.y) {
          finish(t);
          return;
        }
      }

      snake.unshift(next);
      if (eating) {
        score += 1;
        placeFood();
      } else {
        snake.pop();
      }
    }

    function text(ctx, value, x, y, font, color, align) {
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = align || 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(value, x, y);
    }

    function drawGrid(ctx) {
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, 160, 128);
      ctx.fillStyle = COLORS.panel;
      ctx.fillRect(0, 0, 160, TOP);
      ctx.strokeStyle = COLORS.edge;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, TOP - 0.5);
      ctx.lineTo(160, TOP - 0.5);
      ctx.stroke();
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      for (var x = 0; x <= COLS; x += 1) {
        ctx.moveTo(x * CELL + 0.5, TOP);
        ctx.lineTo(x * CELL + 0.5, TOP + ROWS * CELL);
      }
      for (var y = 0; y <= ROWS; y += 1) {
        ctx.moveTo(0, TOP + y * CELL + 0.5);
        ctx.lineTo(COLS * CELL, TOP + y * CELL + 0.5);
      }
      ctx.stroke();
    }

    function drawFood(ctx, nowMs) {
      var pulse = 1 + 0.16 * Math.sin(finiteTime(nowMs) / 170);
      var cx = food.x * CELL + CELL / 2;
      var cy = TOP + food.y * CELL + CELL / 2;
      var size = 2.2 * pulse;
      ctx.fillStyle = COLORS.coral;
      ctx.beginPath();
      ctx.arc(cx, cy, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd2c8';
      ctx.fillRect(cx - 1, cy - 1, 1, 1);
    }

    function drawSnakeBody(ctx) {
      for (var i = snake.length - 1; i >= 0; i -= 1) {
        var part = snake[i];
        var isHead = i === 0;
        ctx.fillStyle = isHead ? COLORS.mint : COLORS.mintDim;
        ctx.fillRect(part.x * CELL + 1, TOP + part.y * CELL + 1, CELL - 2, CELL - 2);
        if (isHead) {
          ctx.fillStyle = COLORS.bg;
          var eyeX = direction === 3 ? 2 : direction === 1 ? 5 : 3;
          var eyeY = direction === 0 ? 2 : direction === 2 ? 5 : 2;
          ctx.fillRect(part.x * CELL + eyeX, TOP + part.y * CELL + eyeY, 1, 1);
          if (direction === 0 || direction === 2) {
            ctx.fillRect(part.x * CELL + 5, TOP + part.y * CELL + eyeY, 1, 1);
          } else {
            ctx.fillRect(part.x * CELL + eyeX, TOP + part.y * CELL + 5, 1, 1);
          }
        }
      }
    }

    function drawOverlay(ctx) {
      ctx.fillStyle = 'rgba(2, 9, 13, 0.82)';
      ctx.fillRect(0, TOP, 160, 112);
      ctx.strokeStyle = COLORS.coralDark;
      ctx.strokeRect(19.5, 48.5, 121, 37);
      text(ctx, snake.length===COLS*ROWS?'通关':'游戏结束', 80, 59, 'bold 14px Bahnschrift, "HarmonyOS Sans SC", sans-serif', COLORS.white, 'center');
      text(ctx, 'MENU 重新开始', 80, 75, '11px Bahnschrift, "HarmonyOS Sans SC", sans-serif', COLORS.coral, 'center');
    }

    function draw(ctx, nowMs) {
      var t = finiteTime(nowMs);
      step(t);
      drawGrid(ctx);
      drawFood(ctx, t);
      drawSnakeBody(ctx);

      text(ctx, '贪吃蛇', 7, 8, 'bold 12px "HarmonyOS Sans SC", Bahnschrift, sans-serif', COLORS.white, 'left');
      text(ctx, 'SCORE ' + String(score).padStart(3, '0'), 153, 8, 'bold 10px Bahnschrift, sans-serif', COLORS.mint, 'right');
      if (!over) {
        // Keep the full playfield visible.
      } else {
        text(ctx, '得分 ' + score, 80, 123, '10px "HarmonyOS Sans SC", Bahnschrift, sans-serif', COLORS.gray, 'center');
        drawOverlay(ctx);
      }
    }

    reset(0);
    return {
      draw: draw,
      key: key,
      reset: reset,
      get over() { return over; },
      get score() { return score; },
      get expired() { return expired; },
      get snake() { return snake.slice(); },
      get food() { return { x: food.x, y: food.y }; },
      get direction() { return direction; }
    };
  }

  root.makeSnake = makeSnake;
  if (typeof module !== 'undefined' && module.exports) module.exports = makeSnake;
}(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this)));
