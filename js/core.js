'use strict';
// GLUTLICHT – Kern: globaler Namespace, Palette, Helfer, Pixel-Sprites.
var G = window.G = {
  W: 256, H: 144, T: 8, onResize: [],                     // interne Aufloesung, Kachelgroesse
  C: { BG: '#000000', WHITE: '#ffffff', GLUT: '#ff7a1a', DARK: '#7a2e00' },
  levels: [],        // Level-Dateien: G.levels.push({name, map:[...]})
  entityTypes: {},   // G.entityTypes[ch] = function(x, y) { return entity; }
  freeze: 0,         // Hitstop: so viele Steps keine Updates
  time: 0,           // Steps seit Start
  cam: { x: 0, y: 0, shake: 0 }
};
// Farb-Map fuer Sprites: '.' = transparent
G.PAL = { w: G.C.WHITE, o: G.C.GLUT, d: G.C.DARK, k: G.C.BG };

G.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
G.overlap = function (a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; };
G.rnd = function (a, b) { return a + Math.random() * (b - a); };
G.approach = function (v, t, d) { return v < t ? Math.min(v + d, t) : Math.max(v - d, t); };

// Sprite aus Strings bauen -> { w, h, r: Canvas (nach rechts), l: Canvas (gespiegelt) }
G.sprite = function (rows, map) {
  map = map || G.PAL;
  var h = rows.length, w = rows[0].length;
  var mk = function (flip) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d');
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var col = map[rows[j][i]];
      if (col) { x.fillStyle = col; x.fillRect(flip ? w - 1 - i : i, j, 1, 1); }
    }
    return c;
  };
  return { w: w, h: h, r: mk(false), l: mk(true) };
};
G.drawSprite = function (ctx, s, x, y, flip) {
  ctx.drawImage(flip ? s.l : s.r, Math.round(x), Math.round(y));
};
// Zeilen-Array 90 Grad im Uhrzeigersinn drehen (z.B. Hieb nach vorne -> nach unten)
G.rot = function (rows) {
  var h = rows.length, w = rows[0].length, out = [];
  for (var i = 0; i < w; i++) { var s = ''; for (var j = h - 1; j >= 0; j--) s += rows[j][i]; out.push(s); }
  return out;
};
