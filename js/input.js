'use strict';
// Eingabe: Tastatur + Multi-Touch (4 Buttons). Namen: left, right, jump, attack.
(function () {
  var N = ['left', 'right', 'jump', 'attack'];
  var key = {}, touch = {}, hit = {}, down = {}, pr = {};
  var KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    Space: 'jump', Enter: 'jump', KeyW: 'jump', ArrowUp: 'jump', KeyX: 'attack', KeyJ: 'attack' };
  var I = G.input = {
    touch: ('ontouchstart' in window) || navigator.maxTouchPoints > 0,
    held: function (n) { return !!down[n]; },
    pressed: function (n) { return !!pr[n]; },
    // einmal pro Fixed-Step (von main) aufgerufen
    poll: function () {
      for (var i = 0; i < 4; i++) { var n = N[i]; pr[n] = !!hit[n]; hit[n] = false; down[n] = !!(key[n] || touch[n]); }
    },
    btn: {}
  };

  addEventListener('keydown', function (e) {
    var n = KEYS[e.code]; if (!n) return;
    e.preventDefault();
    if (!e.repeat && !key[n]) hit[n] = true;
    key[n] = true;
  });
  addEventListener('keyup', function (e) { var n = KEYS[e.code]; if (n) key[n] = false; });
  addEventListener('blur', function () { key = {}; touch = {}; });

  // ---- Pixel-Art-Buttons: Layout in Spielpixeln (G.W/G.H dynamisch) ----
  var S = 22, SYM = {
    left: ['.....x', '....xx', '...xxx', '..xxxx', '.xxxxx', 'xxxxxx', '.xxxxx', '..xxxx', '...xxx', '....xx', '.....x'],
    right: ['x.....', 'xx....', 'xxx...', 'xxxx..', 'xxxxx.', 'xxxxxx', 'xxxxx.', 'xxxx..', 'xxx...', 'xx....', 'x.....'],
    jump: ['.....x.....', '....xxx....', '...xxxxx...', '..xxxxxxx..', '.xxxxxxxxx.', '....xxx....', '....xxx....',
      '....xxx....', '....xxx....', '....xxx....'],
    attack: ['........xxx', '.......xxx.', '......xxx..', '.....xxx...', '.x..xxx....', '..xxxx.....', '...xx......',
      '..x.x......', '.x...x.....', 'x..........'],
    pause: ['xx.xx', 'xx.xx', 'xx.xx', 'xx.xx', 'xx.xx']
  };
  var cache = {};
  // Plakette (rund, weisse 1px-Kontur, Schachbrett-Fuellung) + Symbol, vorgerendert
  function sprite(name, size, on) {
    var k = name + size + on; if (cache[k]) return cache[k];
    var c = document.createElement('canvas'); c.width = c.height = size;
    var x = c.getContext('2d'), r = size / 2, px, py, ins = function (a, b) {
      var dx = a + 0.5 - r, dy = b + 0.5 - r; return dx * dx + dy * dy <= r * r;
    };
    var col = on ? G.C.GLUT : G.C.WHITE;
    for (py = 0; py < size; py++) for (px = 0; px < size; px++) {
      if (!ins(px, py)) continue;
      if (!ins(px - 1, py) || !ins(px + 1, py) || !ins(px, py - 1) || !ins(px, py + 1)) x.fillStyle = col;
      else if ((px + py) & 1) x.fillStyle = G.C.BG; else continue;
      x.fillRect(px, py, 1, 1);
    }
    var s = SYM[name], w = s[0].length, ox = (size - w) >> 1, oy = (size - s.length) >> 1;
    x.fillStyle = col;
    for (py = 0; py < s.length; py++) for (px = 0; px < w; px++) if (s[py][px] === 'x') x.fillRect(ox + px, oy + py, 1, 1);
    return cache[k] = c;
  }
  function layout() {
    var m = 7, g = 4, y = G.H - m - S;
    I.btn = {
      left: { x: m, y: y, s: S }, right: { x: m + S + g, y: y, s: S },
      jump: { x: G.W - m - S, y: y, s: S }, attack: { x: G.W - m - S * 2 - g, y: y, s: S }
    };
  }
  G.onResize.push(layout); layout();

  // Grosszuegige Zonen: linke Haelfte = Richtung (geteilt zwischen den Buttons), rechte = naechster Button
  function pick(cx, cy) {
    var v = G.view, x = (cx - v.ox) * v.dpr / v.scale, y = (cy - v.oy) * v.dpr / v.scale, b = I.btn, h = S / 2;
    if (x < G.W / 2) return x < (b.left.x + b.right.x + S) / 2 ? 'left' : 'right';
    var dj = Math.hypot(x - b.jump.x - h, y - b.jump.y - h), da = Math.hypot(x - b.attack.x - h, y - b.attack.y - h);
    return dj <= da ? 'jump' : 'attack';
  }
  function onTouch(e) {
    e.preventDefault(); I.touch = true;
    var now = {};
    for (var i = 0; i < e.touches.length; i++) now[pick(e.touches[i].clientX, e.touches[i].clientY)] = true;
    for (var k = 0; k < 4; k++) { var n = N[k]; if (now[n] && !touch[n]) hit[n] = true; touch[n] = !!now[n]; }
    if (e.type === 'touchstart' && I.onTap) {
      var t = e.changedTouches[0];
      if (I.onTap(t.clientX, t.clientY)) hit = {};
    }
  }
  addEventListener('mousedown', function (e) { if (I.onTap && !I.touch) I.onTap(e.clientX, e.clientY); });
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (t) {
    addEventListener(t, onTouch, { passive: false });
  });
  addEventListener('gesturestart', function (e) { e.preventDefault(); });
  addEventListener('contextmenu', function (e) { e.preventDefault(); });


  // Buttons in den Spiel-Puffer zeichnen (nur Touch, nur im Spiel)
  I.draw = function (ctx) {
    if (!I.touch || G.state !== 'play') return;
    for (var n in I.btn) { var b = I.btn[n], on = !!down[n]; ctx.drawImage(sprite(n, S, on), b.x, b.y + (on ? 1 : 0)); }
  };
  // Pause-Knopf oben rechts (Hitbox: G.input.pauseHit)
  I.drawPause = function (ctx) {
    var z = 14, x = G.W - 7 - z;
    ctx.drawImage(sprite('pause', z, false), x, 7);
  };
  I.pauseHit = function (gx, gy) { return gx >= G.W - 32 && gy <= 30; };
})();
