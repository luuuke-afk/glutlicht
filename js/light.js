'use strict';
// Laternenlicht: Dither-Dunkelheit mit klarem Lichtkreis um den Spieler (kein Alpha-Blur).
(function () {
  var cv = document.createElement('canvas'); cv.width = G.W; cv.height = G.H;
  var o = cv.getContext('2d');
  G.onResize.push(function () { cv.width = G.W; cv.height = G.H; });

  function makePat(px) { // 2x2-Muster, px = Liste schwarzer Pixel
    var c = document.createElement('canvas'); c.width = c.height = 2;
    var x = c.getContext('2d'); x.fillStyle = G.C.BG;
    for (var i = 0; i < px.length; i++) x.fillRect(px[i][0], px[i][1], 1, 1);
    return o.createPattern(c, 'repeat');
  }
  var p75 = makePat([[0, 0], [1, 0], [0, 1]]);
  var p50 = makePat([[0, 0], [1, 1]]);

  var cur = 56, flick = 0, jolt = 0, lastInv = 0, fT = 0;

  // Pixelharte Scheibe aus Zeilen-Spans; fill = Muster oder null (= loeschen)
  function disc(cx, cy, r, fill) {
    if (fill) o.fillStyle = fill;
    for (var dy = -r; dy <= r; dy++) {
      var hw = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5), y = cy + dy;
      if (y < 0 || y >= G.H) continue;
      o.clearRect(cx - hw, y, hw * 2 + 1, 1);
      if (fill) o.fillRect(cx - hw, y, hw * 2 + 1, 1);
    }
  }

  G.light = {
    dim: 0,
    draw: function (ctx, camX, camY) {
      var P = G.player, i, e, L = [];
      camX = Math.round(camX || 0); camY = Math.round(camY || 0);
      // Radius: glut 4->56 ... 1->26 (linear), lerp + Flackern + Treffer-Zucken
      var g = G.clamp(P.glut, 0, P.maxGlut || 4), tgt = (16 + 10 * g) * (1 - 0.6 * (G.light.dim || 0)) * (G.world && G.world.dark ? 0.55 : 1);
      if (P.inv > lastInv) jolt = -8; lastInv = P.inv;
      jolt *= 0.85;
      if (++fT % 6 === 0) flick = G.rnd(-1, 1) | 0;
      cur += (tgt - cur) * 0.12;
      var R = Math.max(6, Math.round(cur + flick + jolt));
      L.push([Math.round(P.x + P.w / 2 - camX), Math.round(P.y + P.h / 2 - camY), R, 10]);
      var list = G.entities.list;
      for (i = 0; i < list.length; i++) {
        e = list[i];
        if (!e.light) continue;
        var r = e.light + (((G.time >> 3) & 1) && e.light > 14 ? 1 : 0),
            sx = Math.round(e.x + e.w / 2 - camX), sy = Math.round(e.y + e.h / 2 - camY);
        if (sx < -r - 6 || sx > G.W + r + 6 || sy < -r - 6 || sy > G.H + r + 6) continue;
        L.push([sx, sy, r, 5]);
      }
      var lv = G.lava; // Glutstrom leuchtet entlang der Oberflaeche
      if (lv && lv.t > 0) {
        var ly = Math.round(lv.y - camY);
        if (ly > -30 && ly < G.H + 30) for (var lx = -(camX % 24); lx < G.W + 24; lx += 24) L.push([lx, ly, 12, 6]);
      }
      // weltverankerte Muster (2x2-Parity der Kamera)
      var m = new DOMMatrix().translate(camX & 1, camY & 1);
      p75.setTransform(m); p50.setTransform(m);
      o.clearRect(0, 0, G.W, G.H);
      o.fillStyle = p75; o.fillRect(0, 0, G.W, G.H);
      for (i = 0; i < L.length; i++) disc(L[i][0], L[i][1], L[i][2] + L[i][3], p50);
      for (i = 0; i < L.length; i++) disc(L[i][0], L[i][1], L[i][2], null);
      ctx.drawImage(cv, 0, 0);
    }
  };
})();
