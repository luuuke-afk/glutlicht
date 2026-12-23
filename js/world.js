'use strict';
// Welt: Level laden, Kachel-Kollision, Stacheln, Kamera. Kachel-IDs: 0 leer, 1 Wand, 2 Stacheln.
(function () {
  var T = G.T, fl = Math.floor;
  var W = G.world = { w: 0, h: 0, grid: null, spawns: [], start: { x: 0, y: 0 }, canvas: null, look: 0, lookY: 0 };

  W.load = function (level) {
    var m = level.map;
    W.h = m.length; W.w = 0;
    for (var r = 0; r < m.length; r++) W.w = Math.max(W.w, m[r].length);
    W.grid = new Uint8Array(W.w * W.h); W.spawns = []; W.crumbles = []; W.sw = []; W.beat = []; G.switchOn = false; G.beatT = 0; G.beatOn = true;
    for (var y = 0; y < W.h; y++) for (var x = 0; x < W.w; x++) {
      var ch = m[y][x] || '.';
      if (ch === '#') W.grid[y * W.w + x] = 1;
      else if (ch === '=') { W.grid[y * W.w + x] = 3; W.crumbles.push({ tx: x, ty: y, c: 0, on: false, g: 0 }); }
      else if (ch === '^') W.grid[y * W.w + x] = 2;
      else if (ch === 'A' || ch === 'C') { var st = ch === 'A' ? 4 : 5; W.grid[y * W.w + x] = st; W.sw.push({ tx: x, ty: y, t: st }); } // Schalterbloecke
      else if (ch === '[' || ch === ']') { var bt = ch === '[' ? 7 : 8; W.grid[y * W.w + x] = bt; W.beat.push({ tx: x, ty: y, t: bt }); } // Taktbloecke
      else if (ch === 'k') W.grid[y * W.w + x] = 6; // Kristallwand
      else if (ch === '\u2500') W.grid[y * W.w + x] = 11; // Steg: nur von oben fest (player.js)
      else if (ch === '_') W.grid[y * W.w + x] = 9; // morscher Boden (nur Glutstampfer)
      else if (ch === '/') W.grid[y * W.w + x] = 10; // Gluttor (oeffnet per Glutschloss)
      else if (ch === 'P') W.start = { x: x * T, y: y * T };
      else if (ch !== '.') W.spawns.push({ ch: ch, x: x * T, y: y * T });
    }
    W.theme = level.theme || ''; W.dark = !!level.dark; G.lava = null; render(); W.dirty = false; G.cam.lock = false; if (G.light) G.light.dim = 0;
    G.entities.clear(); G.fx.clear();
    W.spawns.forEach(function (s) {
      var f = G.entityTypes[s.ch];
      if (f) { var e = f(s.x, s.y); if (e) G.entities.add(e); }
    });
    if (level.lava && G.makeLava) G.entities.add(G.makeLava(level.lava));
  };

  // Ausserhalb links/rechts = Wand, oben/unten = leer
  W.tile = function (tx, ty) {
    if (tx < 0 || tx >= W.w) return 1;
    if (ty < 0 || ty >= W.h) return 0;
    return W.grid[ty * W.w + tx];
  };
  W.solid = function (tx, ty) { var t = W.tile(tx, ty); return t === 1 || t === 3 || t === 6 || t === 9 || t === 10 || (t === 4 && G.switchOn) || (t === 5 && !G.switchOn) || (t === 7 && G.beatOn) || (t === 8 && !G.beatOn); };
  // Schalter umlegen; Spieler in neu festem Block wird bis 2 Kacheln nach oben geschoben, sonst Abbruch (false)
  W.toggleSwitch = function () {
    var p = G.player; G.switchOn = !G.switchOn;
    if (p && !p.dead && !W.free(p)) {
      var y0 = p.y, ok = false;
      for (var d = 1; d <= 2 * T && !ok; d++) { p.y = y0 - d; ok = W.free(p); }
      if (!ok) { p.y = y0; G.switchOn = !G.switchOn; return false; }
      p.vy = Math.min(p.vy, 0);
    }
    return true;
  };
  // Kristallwand k (Kachel 6) in Dash-Richtung zerbrechen; Box b, Richtung dir, Reichweite r px. Rueckgabe: Anzahl
  W.breakAt = function (b, dir, r) {
    var n = 0, x0 = dir > 0 ? b.x + b.w : b.x - r, x1 = dir > 0 ? b.x + b.w + r : b.x;
    for (var ty = fl(b.y / T); ty <= fl((b.y + b.h - 0.001) / T); ty++)
      for (var tx = fl(x0 / T); tx <= fl((x1 - 0.001) / T); tx++)
        if (W.tile(tx, ty) === 6) {
          W.setTile(tx, ty, 0); n++; G.fx.burst(tx * T + 4, ty * T + 4, G.C.WHITE, 8, 1.6); G.fx.burst(tx * T + 4, ty * T + 4, G.C.GLUT, 3, 1);
        }
    if (n) { G.sfx('crumble'); G.cam.shake = Math.max(G.cam.shake || 0, 6); }
    return n;
  };
  // Morschen Boden (9) unter Box b zerschlagen, ganze zusammenhaengende Flaeche. Rueckgabe: Anzahl
  W.smash = function (b) {
    var n = 0, st = [], y = fl((b.y + b.h + 1) / T);
    for (var tx = fl(b.x / T); tx <= fl((b.x + b.w - 0.001) / T); tx++) st.push([tx, y]);
    while (st.length) {
      var c = st.pop(); if (W.tile(c[0], c[1]) !== 9) continue;
      W.setTile(c[0], c[1], 0); n++;
      G.fx.burst(c[0] * T + 4, c[1] * T + 4, G.C.WHITE, 5, 1.6); G.fx.burst(c[0] * T + 4, c[1] * T + 4, G.C.DARK, 4, 1);
      st.push([c[0] + 1, c[1]], [c[0] - 1, c[1]], [c[0], c[1] + 1], [c[0], c[1] - 1]);
    }
    if (n) { G.sfx('crumble'); G.cam.shake = Math.max(G.cam.shake || 0, 8); }
    return n;
  };
  // Steg (11) unter der Box: Oberkante, wenn die Fuesse sie zwischen pf und nf von oben kreuzen, sonst -1
  W.plank = function (x, w, pf, nf) {
    for (var ty = fl(pf / T); ty <= fl(nf / T); ty++) if (pf <= ty * T + 0.01 && nf >= ty * T)
      for (var tx = fl(x / T); tx <= fl((x + w - 0.001) / T); tx++) if (W.tile(tx, ty) === 11) return ty * T;
    return -1;
  };
  // Gluttor (10) oeffnen: die zusammenhaengende Flaeche, die der Kachel (tx,ty) am naechsten liegt
  W.openGate = function (tx, ty) {
    var best = 1e9, st = [], i, x, y, d;
    for (i = 0; i < W.grid.length; i++) if (W.grid[i] === 10) {
      x = i % W.w; y = (i / W.w) | 0; d = Math.abs(x - tx) + Math.abs(y - ty);
      if (d < best) { best = d; st = [[x, y]]; }
    }
    while (st.length) {
      var c = st.pop(); if (W.tile(c[0], c[1]) !== 10) continue;
      W.setTile(c[0], c[1], 0); G.fx.burst(c[0] * T + 4, c[1] * T + 4, G.C.GLUT, 5, 1.2);
      st.push([c[0] + 1, c[1]], [c[0] - 1, c[1]], [c[0], c[1] + 1], [c[0], c[1] - 1]);
    }
    G.cam.shake = Math.max(G.cam.shake || 0, 6);
  };
  // Takt: alle 90 Frames Phasenwechsel (7 fest bei AN, 8 bei AUS); blockiert Spieler -> hochschieben, sonst 1 Frame spaeter erneut
  W.beatUpdate = function (p) {
    if (!W.beat || !W.beat.length) return;
    if (++G.beatT < 90) return;
    G.beatOn = !G.beatOn;
    if (p && !p.dead && !W.free(p)) {
      var y0 = p.y, ok = false;
      for (var d = 1; d <= 2 * T && !ok; d++) { p.y = y0 - d; ok = W.free(p); }
      if (!ok) { p.y = y0; G.beatOn = !G.beatOn; return; }
      p.vy = Math.min(p.vy, 0);
    }
    G.beatT = 0;
    var c = G.cam;
    for (var i = 0; i < W.beat.length; i++) {
      var b = W.beat[i], px = b.tx * T, py = b.ty * T;
      if (px + T >= c.x && px <= c.x + G.W && py + T >= c.y && py <= c.y + G.H) { G.sfx('select'); break; }
    }
  };
  // Broeckel-Plattformen (Kachel 3): 24 Steps nach erstem Kontakt weg, nach 180 Steps zurueck
  W.crumbleUpdate = function (p) {
    W.beatUpdate(p);
    var cr = W.crumbles || [];
    for (var i = 0; i < cr.length; i++) {
      var s = cr[i], px = s.tx * T, py = s.ty * T;
      if (W.grid[s.ty * W.w + s.tx] === 3) {
        if (!s.on && !p.dead && p.ground && Math.abs(p.y + p.h - py) < 0.5 && p.x + p.w > px && p.x < px + T) s.on = true;
        if (!s.on) continue;
        s.c++;
        if (s.c > 8 && s.c % 3 === 0) G.fx.burst(px + 4, py + 7, G.C.WHITE, 1, 0.3);
        if (s.c >= 24) {
          W.setTile(s.tx, s.ty, 0); s.on = false; s.c = 0; s.g = 180;
          G.fx.burst(px + 4, py + 4, G.C.WHITE, 8, 1); G.fx.burst(px + 4, py + 4, G.C.DARK, 6, 0.8); G.sfx('crumble');
        }
      } else if (s.g > 0 && --s.g === 0) {
        if (!p.dead && G.overlap(p, { x: px, y: py, w: T, h: T })) s.g = 1; else W.setTile(s.tx, s.ty, 3);
      }
    }
  };
  W.solidAt = function (px, py) { return W.solid(fl(px / T), fl(py / T)); };
  // true, wenn Box keine Wandkachel ueberlappt
  W.free = function (b) {
    for (var ty = fl(b.y / T); ty <= fl((b.y + b.h - 0.001) / T); ty++)
      for (var tx = fl(b.x / T); tx <= fl((b.x + b.w - 0.001) / T); tx++) if (W.solid(tx, ty)) return false;
    return true;
  };
  // true, wenn Box die (etwas kleinere) Stachel-Hitbox einer ^-Kachel beruehrt
  W.spikeIn = function (b) {
    for (var ty = fl(b.y / T); ty <= fl((b.y + b.h - 0.001) / T); ty++)
      for (var tx = fl(b.x / T); tx <= fl((b.x + b.w - 0.001) / T); tx++)
        if (W.tile(tx, ty) === 2 && G.overlap(b, { x: tx * T + 1, y: ty * T + 3, w: 6, h: 5 })) return true;
    return false;
  };
  // Box {x,y,w,h} bewegen und an Waenden aufloesen (|d| < 8). Rueckgabe: true bei Kollision.
  W.moveX = function (b, dx) {
    if (!dx) return false;
    b.x += dx;
    var y0 = fl(b.y / T), y1 = fl((b.y + b.h - 0.001) / T);
    var tx = dx > 0 ? fl((b.x + b.w - 0.001) / T) : fl(b.x / T);
    for (var ty = y0; ty <= y1; ty++) if (W.solid(tx, ty)) { b.x = dx > 0 ? tx * T - b.w : (tx + 1) * T; return true; }
    return false;
  };
  W.moveY = function (b, dy) {
    if (!dy) return false;
    b.y += dy;
    var x0 = fl(b.x / T), x1 = fl((b.x + b.w - 0.001) / T);
    var ty = dy > 0 ? fl((b.y + b.h - 0.001) / T) : fl(b.y / T);
    for (var tx = x0; tx <= x1; tx++) if (W.solid(tx, ty)) { b.y = dy > 0 ? ty * T - b.h : (ty + 1) * T; return true; }
    return false;
  };

  // Kachel setzen (0 leer, 1 Wand); Grafik wird beim naechsten Zeichnen neu gerendert
  W.setTile = function (tx, ty, v) { if (tx >= 0 && tx < W.w && ty >= 0 && ty < W.h) { W.grid[ty * W.w + tx] = v; W.dirty = true; } };

  // Kamera folgt Ziel (Spieler) mit Vorlauf in Blick-/Fallrichtung, an Levelgrenzen geklemmt
  // PAD: Kamera darf 16 px unter den Kartenrand schauen, damit Boden/Stacheln ueber den Touch-Knoepfen liegen
  var PAD = 16;
  W.camera = function (p, snap) {
    var c = G.cam, k = snap ? 1 : 0.06;
    if (c.lock) { // fixe Kamera (Boss-Arena): c.lockX, Unterkante
      c.x += (c.lockX - (G.W - 256) / 2 - c.x) * (snap ? 1 : 0.12); c.y += ((W.h * T - G.H < 0 ? (W.h * T - G.H) / 2 : W.h * T - G.H + PAD) - c.y) * (snap ? 1 : 0.12); return;
    }
    W.look += ((p.face || 1) * 24 - W.look) * k;
    W.lookY += ((p.vy > 2.5 ? 28 : -8) - W.lookY) * (snap ? 1 : 0.05);
    var tx = p.x + p.w / 2 + W.look - G.W / 2, ty = p.y + p.h / 2 + W.lookY - G.H / 2;
    c.x += (tx - c.x) * (snap ? 1 : 0.18);
    c.y += (ty - c.y) * (snap ? 1 : p.vy > 3 ? 0.3 : 0.14);
    var mx = W.w * T - G.W, my = W.h * T - G.H;
    c.x = mx < 0 ? mx / 2 : G.clamp(c.x, 0, mx);
    c.y = my < 0 ? my / 2 : G.clamp(c.y, 0, my + PAD);
  };

  // Kachel-Grafik: Randkacheln = Ziegel, innere Kacheln = dunkler Stein mit Punkten
  W.tileSprites = {
    brick: G.sprite(['wwwwwwww', 'www.wwww', 'www.wwww', '........', 'wwwwwww.', 'wwwwwww.', 'wwwwwww.', '........']),
    inner: G.sprite(['........', '.w......', '........', '.....w..', '........', '...w....', '........', '......w.']),
    top: G.sprite(['wwwwwwww', 'wwwwwwww', 'www.wwww', '........', 'wwwwwww.', 'wwwwwww.', 'wwwwwww.', '........']),
    crumble: G.sprite(['wwww.www', 'wdwwdwww', 'ww.dd.ww', '.wwd.www', 'www.dwww', 'wdwwd.ww', 'ww.wwdww', '.www.www']),
    spike: G.sprite(['........', '........', '..o...o.', '..w...w.', '.www.www', '.www.www', 'wwwwwwww', 'wwwwwwww'])
  };
  // Aschenwald (theme 'wald'): Wurzel-/Pilzkacheln, Glut-Pilze, Dornen
  var WS = W.woodSprites = {
    root: G.sprite(['w.wwwwww', 'wwww.www', 'ww.ww.ww', 'w.www.ww', 'wwww.www', 'ww.wwww.', 'www.ww.w', 'w.wwwwww']),
    top: G.sprite(['.ww..www', 'wwwwwwww', 'wwww.www', 'w.www.ww', 'wwww.www', 'ww.wwwww', 'www.ww.w', 'w.wwwwww']),
    inner: G.sprite(['........', '.w..w...', '..ww....', '........', '...w..w.', '..ww....', '.w......', '....w...']),
    thorn: G.sprite(['........', '...o....', '...w..o.', '.o.w..w.', '.w.ww.w.', '.wwww.ww', 'wwwwwwww', 'wwwwwwww']),
    shroom: [G.sprite(['........', '........', '........', '..oo....', '.oooo...', '..ww....', '..ww....', '..ww....']),
             G.sprite(['........', '........', '........', '.....oo.', '....oooo', '.....ww.', '.....ww.', '.....ww.']),
             G.sprite(['........', '........', '........', '........', '..dd....', '.dood...', '..ww....', '..ww....'])]
  };
  // Windschmiede (theme 'schmiede'): Steinbloecke mit glimmenden Fugen/Nieten, Metallkante, Eisenspitzen
  var FS = W.forgeSprites = {
    block: G.sprite(['wwwwwwwd', 'wowwwwwd', 'wwwwwwwd', 'dddddddd', 'wwwdwwww', 'wwwdwwow', 'wwwdwwww', 'dddddddd']),
    top: G.sprite(['wwwwwwww', 'wwwwwwww', 'dddddddd', 'wwwdwwww', 'wwwdwwow', 'wwwdwwww', 'dddddddd', 'wwwwwwwd']),
    inner: G.sprite(['.......d', '.o.....d', '.......d', 'dddddddd', '...d....', '...d..o.', '...d....', 'dddddddd']),
    spike: G.sprite(['...o....', '...w..o.', '..ww..w.', '..ww.ww.', '.wwwwwww', '.wwwwwww', 'wwwwwwww', 'wwwwwwww'])
  };
  // Kristallgruft (theme 'kristall'): dunkler Fels, weisse Facetten, seltene Glut-Kerne, Kristallspitzen
  var KS = W.crystalSprites = {
    block: G.sprite(['wwwwwwww', 'w..w...d', 'w.w.w..d', 'ww...w.d', 'w...ww.d', 'w.ww...d', 'ww...w.d', 'dddddddd']),
    top: G.sprite(['..w..w..', '.www.ww.', 'wwwwwwww', 'w.w..w.w', 'ww.ww..w', 'w..w.ww.', 'w.w..w.d', 'dddddddd']),
    inner: G.sprite(['.......d', '..w....d', '.w.w...d', '..w..w.d', '.....ww.', '.w......', 'w.w.....', '.w.....d']),
    core: G.sprite(['.......d', '..w....d', '.w.w...d', '..wow..d', '...oo.w.', '.w..w...', 'w.w.....', '.w.....d']),
    spike: G.sprite(['...w....', '...w..w.', '..ww..w.', '..ww.ww.', '.wwwwwww', '.wwowwww', 'wwwwwwww', 'wwwwwwww'])
  };
  // Schalterbloecke A (fest bei AN, Glut-Farbe) / C (fest bei AUS, weiss): aktiv voll, inaktiv gepunktete Umrisse
  var swRows = {
    on: ['bbbbbbbb', 'bccccccb', 'bc.cc.cb', 'bcc..ccb', 'bcc..ccb', 'bc.cc.cb', 'bccccccb', 'bbbbbbbb'],
    off: ['b.b.b.b.', '.......b', 'b.......', '.......b', 'b.......', '.......b', 'b.......', '.b.b.b.b']
  };
  function swSpr(rows, b, c) { return G.sprite(rows.map(function (r) { return r.replace(/b/g, b).replace(/c/g, c); })); }
  var SW = W.switchSprites = {
    4: [swSpr(swRows.off, 'o', 'd'), swSpr(swRows.on, 'o', 'd')],
    5: [swSpr(swRows.off, 'w', 'd'), swSpr(swRows.on, 'w', 'd')]
  };
  // Glutkern (theme 'kern'): Obsidian mit seltenen Glut-Adern, gluehender Oberkante, Glutzacken
  var NS = W.coreSprites = {
    block: G.sprite(['kkkkkkkd', 'kwkkkkkd', 'kkkkkkkd', 'dddddddd', 'kkkdkkkk', 'kkkdkkwk', 'kkkdkkkk', 'dddddddd']),
    top: G.sprite(['oooooooo', 'dddddddd', 'kkkkkkkd', 'kkwkkkkd', 'dddddddd', 'kkkdkkkk', 'kkkdkkkk', 'dddddddd']),
    inner: G.sprite(['kkkkkkkd', 'kkkkkkkd', 'kkkkkkkd', 'dddddddd', 'kkkdkkkk', 'kkkdkkkk', 'kkkdkkkk', 'dddddddd']),
    vein: G.sprite(['kkkkkkkd', 'kkokkkkd', 'kkkokkkd', 'dddddddd', 'kkkdkkkk', 'kkkdkokk', 'kkkdkkok', 'dddddddd']),
    spike: G.sprite(['...o....', '...o..o.', '..oo..o.', '..oo.oo.', '.ooooooo', '.ooooooo', 'dddddddd', 'dddddddd'])
  };
  // Taktbloecke: fest = weiss mit Glut-Kern, inaktiv = DARK-Punktumriss (Warnung: GLUT)
  var BS = W.beatSprites = {
    solid: G.sprite(['wwwwwwww', 'wddddddw', 'wd....dw', 'wd.oo.dw', 'wd.oo.dw', 'wd....dw', 'wddddddw', 'wwwwwwww']),
    off: swSpr(swRows.off, 'd', 'd'),
    warn: swSpr(swRows.off, 'o', 'd')
  };
  var KWALL = G.sprite(['.wwwww.d', 'w.ow.ww.', 'ww.wwo.w', 'w.www.ww', '.ww.w.ww', 'wo.ww.w.', 'w.ww.www', '.dddddd.']);
  var ROT = G.sprite(['ww.wwdww', 'w.wwd.ww', '.www.www', 'ww.dwwd.', 'www.dwww', 'w.ww.d.w', '.wwd.www', 'd..d..d.']);
  var GATE = G.sprite(['.wo..ow.', '.wo..ow.', '.wo..ow.', 'wwwwwwww', '.wo..ow.', '.wo..ow.', '.wo..ow.', 'dddddddd']);
  var PLANK = G.sprite(['wwwwwwww', 'wdwwwdww', '.dddddd.', '........', '........', '........', '........', '........']);
  function render() {
    var c = W.canvas = document.createElement('canvas'); c.width = W.w * T; c.height = W.h * T;
    var x = c.getContext('2d'), S = W.tileSprites;
    for (var ty = 0; ty < W.h; ty++) for (var tx = 0; tx < W.w; tx++) {
      var t = W.tile(tx, ty), s = null;
      if (t === 3) s = S.crumble;
      else if (t === 11) s = PLANK;
      else if (t === 9) s = ROT;
      else if (t === 10) s = GATE;
      else if (t === 6) s = KWALL; // Kristallwand (nur per Kristallbrecher-Dash)
      else if (W.theme === 'kern' && t === 2) s = NS.spike;
      else if (W.theme === 'kern' && t === 1) {
        var inN = W.solid(tx - 1, ty) && W.solid(tx + 1, ty) && (ty === 0 || W.solid(tx, ty - 1)) && (ty === W.h - 1 || W.solid(tx, ty + 1));
        var hn = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
        s = ty > 0 && !W.solid(tx, ty - 1) ? NS.top : hn % 13 === 0 ? NS.vein : inN ? NS.inner : NS.block;
      }
      else if (W.theme === 'kristall' && t === 2) s = KS.spike;
      else if (W.theme === 'kristall' && t === 1) {
        var inK = W.solid(tx - 1, ty) && W.solid(tx + 1, ty) && (ty === 0 || W.solid(tx, ty - 1)) && (ty === W.h - 1 || W.solid(tx, ty + 1));
        var hk = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
        s = inK ? (hk % 23 === 0 ? KS.core : KS.inner) : ty > 0 && !W.solid(tx, ty - 1) ? KS.top : KS.block;
      }
      else if (W.theme === 'schmiede' && t === 2) s = FS.spike;
      else if (W.theme === 'schmiede' && t === 1) {
        var inF = W.solid(tx - 1, ty) && W.solid(tx + 1, ty) && (ty === 0 || W.solid(tx, ty - 1)) && (ty === W.h - 1 || W.solid(tx, ty + 1));
        s = inF ? FS.inner : ty > 0 && !W.solid(tx, ty - 1) ? FS.top : FS.block;
      }
      else if (W.theme === 'wald' && t === 2) s = WS.thorn;
      else if (W.theme === 'wald' && t === 1) {
        var inW = W.solid(tx - 1, ty) && W.solid(tx + 1, ty) && (ty === 0 || W.solid(tx, ty - 1)) && (ty === W.h - 1 || W.solid(tx, ty + 1));
        var topW = ty > 0 && !W.solid(tx, ty - 1);
        s = inW ? WS.inner : topW ? WS.top : WS.root;
        var hsh = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
        if (topW && W.tile(tx, ty - 1) === 0 && hsh % 5 === 0) x.drawImage(WS.shroom[(hsh >>> 3) % 3].r, tx * T, (ty - 1) * T);
      }
      else if (t === 2) s = S.spike;
      else if (t === 1) {
        var inner = W.solid(tx - 1, ty) && W.solid(tx + 1, ty) && (ty === 0 || W.solid(tx, ty - 1)) && (ty === W.h - 1 || W.solid(tx, ty + 1));
        s = inner ? S.inner : ty > 0 && !W.solid(tx, ty - 1) ? S.top : S.brick;
      }
      if (s) x.drawImage(s.r, tx * T, ty * T);
    }
  }
  // Sichtbaren Ausschnitt zeichnen (ctx ist bereits um -cam verschoben)
  W.draw = function (ctx, cx, cy) {
    if (W.dirty) { render(); W.dirty = false; }
    if (!W.canvas) return;
    var sx = Math.max(0, cx), sy = Math.max(0, cy);
    var sw = Math.min(G.W, W.canvas.width - sx), sh = Math.min(G.H, W.canvas.height - sy);
    if (sw > 0 && sh > 0) ctx.drawImage(W.canvas, sx, sy, sw, sh, sx, sy, sw, sh);
    for (var i = 0; W.sw && i < W.sw.length; i++) {
      var b = W.sw[i], px = b.tx * T, py = b.ty * T;
      if (px + T < cx || px > cx + G.W || py + T < cy || py > cy + G.H) continue;
      ctx.drawImage(SW[b.t][(b.t === 4) === !!G.switchOn ? 1 : 0].r, px, py);
    }
    for (i = 0; W.beat && i < W.beat.length; i++) {
      b = W.beat[i]; px = b.tx * T; py = b.ty * T;
      if (px + T < cx || px > cx + G.W || py + T < cy || py > cy + G.H) continue;
      var act = (b.t === 7) === !!G.beatOn, warn = G.beatT >= 66, spr;
      if (act) spr = warn && ((G.beatT / 6) | 0) % 2 === 1 ? BS.off : BS.solid;
      else spr = warn ? BS.warn : BS.off;
      ctx.drawImage(spr.r, px, py);
    }
  };
})();
