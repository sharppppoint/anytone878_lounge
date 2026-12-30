/*
 * AnyTone 878 Kitchen spectrum / waterfall preview.
 *
 * The real scope mod scans one of the radio's three calibrated receive bands,
 * keeps a 32-row history and uses the knob and P1/P2 keys as its controls.
 * This file is deliberately DOM-free so the same module can be used by the
 * browser preview and by a small headless rendering test.
 */
(function (root) {
  'use strict';

  var WIDTH = 160;
  var WF_TOP = 48;
  var WF_ROWS = 32;
  var SPEEDS = [1, 2, 4, 8];
  var MINT = '#55edce';
  var WHITE = '#f5fbff';
  var GRAY = '#a1bdce';
  var DIM = '#7495aa';
  var BG = '#071118';
  var PANEL = '#0e1e29';
  var EDGE = '#25404c';

  function clamp(value, low, high) {
    return value < low ? low : value > high ? high : value;
  }

  function bandFor(frequency) {
    if (frequency < 200) return { lo: 131, hi: 178, label: 'VHF' };
    if (frequency < 300) return { lo: 200, hi: 286, label: '220' };
    return { lo: 393, hi: 572, label: 'UHF' };
  }

  function makeScope(frequencyMHz, initialSpeed) {
    var band = bandFor(Number(frequencyMHz) || 438.5);
    var freq = clamp(Number(frequencyMHz) || 438.5, band.lo, band.hi);
    var speed = SPEEDS.indexOf(Number(initialSpeed));
    if (speed < 0) speed = 1; // The firmware opens at x2.
    var level = 0;
    var cursor = clamp(Math.floor((freq - band.lo)*WIDTH/(band.hi-band.lo)),0,WIDTH-1);
    var history = [];
    var lastTick = -1;
    var lastKnobAt = -Infinity;
    var lastKnobDir = 0;
    var model = {
      speed: SPEEDS[speed],
      freq: freq,
      level: level,
      finest: false
    };

    function fullSpan() { return band.hi - band.lo; }
    function viewSpan() { return fullSpan() / Math.pow(8, level); }
    function centreFrequency() {
      var span = viewSpan();
      var start = clamp(freq - span / 2, band.lo, band.hi - span);
      return start + span * (cursor + 0.5) / WIDTH;
    }
    function viewStart() {
      var span = viewSpan();
      return clamp(freq - span / 2, band.lo, band.hi - span);
    }
    function setViewFromCentre(centre) {
      var span = viewSpan();
      freq = clamp(centre, band.lo, band.hi);
      var start = clamp(centre - span / 2, band.lo, band.hi - span);
      cursor = clamp(Math.floor((centre - start) * WIDTH / span), 0, WIDTH - 1); history.length=0; lastTick=-1; model.level=level; model.finest=span<=4;
      model.freq = centreFrequency();
    }
    function signal(column, row, now) {
      // Deterministic peaks make the initial frame useful, while the phase
      // drift gives subsequent rows the feel of a live receiver.
      var t = now * 0.00034 + row * 0.37;
      var norm = (viewStart() + (column+0.5)*viewSpan()/WIDTH - band.lo)/fullSpan();
      var orig = ((Number(frequencyMHz)||438.5)-band.lo)/fullSpan();
      var base = 0.10 + 0.035 * Math.sin(column * 0.31 + t * 1.2);
      var peaks = [
        [0.12, 0.72], [0.43, 0.66], [0.70, 0.82], [0.86, 0.53], [orig,0.99], [0.297,0.4], [0.631,0.37]
      ];
      for (var i = 0; i < peaks.length; i++) {
        var p = (peaks[i][0]-norm)*fullSpan()/viewSpan()*WIDTH;
        var distance = (p+Math.sin(t*(i+1)*0.22)*0.4)/(0.95+i%3*0.4+level*0.55);
        base += peaks[i][1] * Math.exp(-distance * distance) * (0.75 + 0.2 * Math.sin(t + i));
      }
      return clamp(base + 0.07 * Math.sin(column * 1.83 + row * 0.8) + .09*Math.sin(t*1.1+column*column+row*18.8) + (level>0?.28*Math.pow(Math.cos(norm*214+level),40):0), 0, 1);
    }
    function addRow(now, rowNumber) {
      var row = new Array(WIDTH);
      for (var c = 0; c < WIDTH; c++) row[c] = signal(c - c % model.speed, rowNumber, now);
      history.unshift(row);
      if (history.length > WF_ROWS) history.length = WF_ROWS;
    }
    function fillHistory(now) {
      history.length = 0;
      for (var r = WF_ROWS - 1; r >= 0; r--) addRow(now - r * 850, r);
    }

    // A scope opened on the real radio has a visible waterfall while the
    // first sweep is running. Pre-populate it so the mockup has the same feel.
    fillHistory(0);

    function update(now) {
      now = Number(now);
      if (!isFinite(now)) now = 0;
      // The real scope takes about 1.4 s for a full-resolution row at x1,
      // then halves that time at x2, x4 and x8.
      var tick = Math.floor(now / (1400 / model.speed));
      if (lastTick < 0) lastTick = tick;
      var count = clamp(tick - lastTick, 0, 5);
      for (var i = 0; i < count; i++) addRow(now, tick - i);
      lastTick = tick;
    }

    function drawText(ctx, text, x, y, color, size, align) {
      ctx.fillStyle = color;
      ctx.font = (size || 10) + 'px Bahnschrift, Arial, sans-serif';
      ctx.textAlign = align || 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y);
    }
    function frequencyText(value, decimals) {
      return value.toFixed(decimals == null ? 3 : decimals);
    }
    function colorFor(value) {
      var v = clamp(value, 0, 1);
      // Keep the familiar green/teal waterfall, adding blue in the noise floor
      // and a warm highlight at the strongest peaks.
      var r = Math.round(5 + 250 * Math.max(0, v - 0.78) / 0.22);
      var g = Math.round(25 + 220 * v);
      var b = Math.round(40 + 185 * Math.min(v*1.8,1) - 100 * Math.max(0,v-.72)/.28);
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    }

    model.draw = function (ctx, nowMs) {
      if (!ctx) return;
      update(nowMs);
      var start = viewStart();
      var span = viewSpan();
      model.freq = centreFrequency();
      model.level = level;
      model.speed = SPEEDS[speed];
      // Firmware FINAL_SPAN is 400000 ten-Hz units, which is 4 MHz.
      model.finest = span <= 4;

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, WIDTH, 128);
      ctx.fillStyle = PANEL;
      ctx.fillRect(0, 0, WIDTH, 16);
      ctx.fillStyle = EDGE;
      ctx.fillRect(0, 16, WIDTH, 1);
      ctx.fillStyle = '#010609';
      ctx.fillRect(0, 112, WIDTH, 16);
      ctx.fillStyle = EDGE;
      ctx.fillRect(0, 111, WIDTH, 1);

      drawText(ctx, band.label, 153, 8, MINT, 10, 'right');
      drawText(ctx, model.finest ? frequencyText(centreFrequency(), 4) + ' MHz'
        : frequencyText(start, 3) + ' – ' + frequencyText(start + span, 3) + ' MHz',
        5, 8, WHITE, 11, 'left');

      // Latest sweep. The peak line is intentionally brighter than the
      // waterfall so the cursor and the current signals remain readable.
      for (var c = 0; c < WIDTH; c++) {
        var value = signal(c, 0, Number(nowMs) || 0);
        var h = 2 + Math.round(value * 24);
        ctx.fillStyle = colorFor(value);
        ctx.fillRect(c, 43 - h, 1, h);
      }
      ctx.fillStyle = EDGE;
      ctx.fillRect(0, 45, WIDTH, 1);

      for (var r = 0; r < WF_ROWS; r++) {
        var row = history[r] || null;
        for (var x = 0; x < WIDTH; x++) {
          ctx.fillStyle = colorFor(row ? row[x] : 0);
          ctx.fillRect(x, WF_TOP + r * 2, 1, 2);
        }
      }
      // Grid marks are sparse to retain the LCD's clean look.
      ctx.fillStyle = 'rgba(145,190,204,0.22)';
      for (var mark = 0; mark <= 4; mark++) {
        var mx = Math.round(mark * 40);
        ctx.fillRect(mx, 47, 1, 64);
      }
      // Cursor and zoom bracket.
      ctx.fillStyle = MINT;
      ctx.fillRect(cursor, 16, 1, 96); if(!model.finest)ctx.fillRect(Math.max(0,cursor-10),44,20,1);
      ctx.beginPath();
      ctx.moveTo(cursor - 3, 46); ctx.lineTo(cursor, 42); ctx.lineTo(cursor + 3, 46);
      ctx.strokeStyle = MINT; ctx.lineWidth = 1; ctx.stroke();
      var cursorFreq = start + span * (cursor + 0.5) / WIDTH;
      drawText(ctx, frequencyText(cursorFreq, model.finest ? 4 : 3), 4, 120, WHITE, 11, 'left');
      drawText(ctx, '-' + Math.round(118-66*signal(cursor,0,nowMs))+' dBm', 99, 120, GRAY, 10, 'center');
      drawText(ctx, 'x' + model.speed, 155, 120, MINT, 11, 'right');
      ctx.restore();
    };

    model.key = function (action, nowMs) {
      var now = Number(nowMs);
      if (!isFinite(now)) now = 0;
      var step = 1;
      if (action === 'cw' || action === 'ccw') {
        var direction = action === 'cw' ? 1 : 2;
        var delta = now - lastKnobAt;
        if (direction === lastKnobDir && delta < 30) step = 8;
        else if (direction === lastKnobDir && delta < 60) step = 4;
        else if (direction === lastKnobDir && delta < 120) step = 2;
        lastKnobAt = now; lastKnobDir = direction;
        cursor = clamp(cursor + (action === 'cw' ? step : -step), 0, WIDTH - 1);
        return null;
      }
      if (action === 'up' || action === 'down') {
        // Firmware Up is faster (wider/coarser), Down is slower.
        if (action === 'up') speed = clamp(speed + 1, 0, SPEEDS.length - 1);
        else speed = clamp(speed - 1, 0, SPEEDS.length - 1);
        model.speed = SPEEDS[speed]; lastTick=-1;
        return null;
      }
      if (action === 'p1') {
        if (level === 0) return { exit: true };
        var wideCentre = centreFrequency();
        level--;
        setViewFromCentre(wideCentre);
        return null;
      }
      if (action === 'p2') {
        model.finest = viewSpan() <= 4;
        if (model.finest) {
          var tuned = Math.round(centreFrequency() / 0.0125) * 0.0125;
          tuned = clamp(tuned, band.lo, band.hi);
          freq = tuned;
          model.freq = tuned;
          return { exit: true, tune: tuned };
        }
        var centre = centreFrequency();
        level++;
        setViewFromCentre(centre);
        return null;
      }
      return null;
    };
    model.freq=centreFrequency();return model;
  }

  root.makeScope = makeScope;
}(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this)));
