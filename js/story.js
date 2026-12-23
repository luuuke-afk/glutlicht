'use strict';
// Story: Intro-Zwischensequenz G.story.intro(done) und Kapitelkarten G.story.card(level, done), G.state = 'story'.
// Haengt sich per Wrapper an G.menu.update/draw, G.input.onTap/draw, G.menu.toTitle, G.loadLevel (main.js bleibt unberuehrt).
// Konsole: G.story.intro(function(){G.menu.toTitle()})  |  G.story.card(5, function(){G.menu.toTitle()})
(function () {
  var H = G.hud, C = G.C, W = 256, HH = 144, PI = Math.PI;
  var mode = '', t = 0, age = 0, sc = 0, cb = null, cardN = 0, tapFlag = false, skipFlag = false, ox = 0, oy = 0;

  var CARDS = {
    1: ['KAPITEL 1', 'DIE ERSTE TIEFE', ['UNTER GLUTHEIM BEGINNT DIE NACHT.', 'IRGENDWO DORT UNTEN SUMMT ETWAS ...']],
    5: ['KAPITEL 2', 'DER ASCHENWALD', ['DIE MOTTENMUTTER FLOG DAVON.', 'SIE WAR NUR HUNGRIG NACH LICHT.', 'NUN ATMET DER WALD NUR NOCH ASCHE.']],
    9: ['KAPITEL 3', 'DIE WINDSCHMIEDE', ['DER SPORENKÖNIG SCHLÄFT NUN FRIEDLICH.', 'HIER SCHMIEDETEN DIE ALTEN LATERNEN.', 'DER AMBOSS SCHLÄGT NOCH IMMER ...']],
    13: ['KAPITEL 4', 'DIE KRISTALLGRUFT', ['DER GOLEM RUHT. SEIN KERN GLIMMT WARM.', 'KRISTALLE SPIEGELN JEDES LICHT.', 'EINE KÖNIGIN SAMMELT ES FÜR SICH.']],
    17: ['KAPITEL 5', 'DER GLUTKERN', ['DIE KÖNIGIN GAB DAS LICHT ZURÜCK.', 'DAS HERZ DER WELT POCHT GANZ LEISE.', 'DORT WARTET DER ERLÖSCHER.']],
    21: ['', 'DIE GLUTPRÜFUNGEN', ['DIE ALTEN LATERNENTRÄGER', 'PRÜFTEN HIER IHREN MUT.', 'NUN BIST DU AN DER REIHE.']]
  };

  // ---- Sprites ----
  var wega = [
    G.sprite(['..w.w.....', '...w.w....', '..wwwww..d', '.wkkkkkw.w', '.wwwkwww.w', '.wwwkwww.w', '.wkkkkkw.w',
      'wwkkdkkw.w', 'wkkkkkkw.w', 'wkkkkkkw.w', '.wkkkkw..w', '.ww.ww...w']),
    G.sprite(['..w.w.....', '...w.w....', '..wwwww..o', '.wkkkkkw.w', '.wkkkkkw.w', '.wwwkwww.w', '.wkkkkkw.w',
      'wwkkokkw.w', 'wkkkkkkw.w', 'wkkkkkkw.w', '.wkkkkw..w', '.ww.ww...w'])
  ];
  var bowl = G.sprite(['................', '................', '................', '................', '................', '................',
    '................', '................', '.wwwwwwwwwwwwww.', '..wddddddddddw..', '...wwwwwwwwww...', '....wddddddw....',
    '.....wwwwww.....', '......wddw......', '......wddw......', '....wwwwwwww....']);

  // ---- Helpers ----
  function R(ctx, col, x, y, w, h) { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function disc(ctx, cx, cy, r, col, dither) { // Scheibe, optional Schachbrett
    ctx.fillStyle = col;
    for (var dy = -r; dy <= r; dy++) {
      var hw = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5), y = cy + dy;
      if (!dither) { ctx.fillRect(cx - hw, y, hw * 2 + 1, 1); continue; }
      for (var x = cx - hw + ((cx - hw + y) & 1); x <= cx + hw; x += 2) ctx.fillRect(x, y, 1, 1);
    }
  }
  function light(ctx, cx, cy, r) { if (r < 3) return; disc(ctx, cx, cy, r, C.DARK, true); disc(ctx, cx, cy, Math.round(r * 0.55), C.GLUT, true); }
  function hillY(x) { return Math.round(98 + 5 * Math.sin(x / 31) - 14 * Math.max(0, 1 - Math.abs(x - 170) / 80)); }
  function gl(ctx, pose, cx, fy, flip, dy) { // GLIMM: Mitte x, Fuesse y
    var fr = pose[(G.time >> 4) & 1];
    G.drawSprite(ctx, fr, Math.round(cx) - (fr.w >> 1), Math.round(fy) - fr.h + (dy || 0), flip);
  }
  function cen(ctx, s, y, col, scl) { H.text(ctx, s, (W - H.width(s, scl)) >> 1, y, col, scl); }
  function lerp(a, b, p) { return a + (b - a) * p; }
  function sfx(n) { if (G.sfx) G.sfx(n); }

  function stars(ctx, t, out0, step) { // Sterne; Stern i erlischt bei out0 + i*step (out0 < 0 = alle an)
    for (var i = 0; i < 30; i++) {
      var x = (i * 97 + 13) % W, y = 12 + (i * 53) % 62, o = out0 < 0 ? -1 : t - (out0 + i * step), col = C.WHITE;
      if (o >= 0) { if (o > 14) continue; col = C.DARK; } else if ((G.time + i * 13) % 90 < 6) col = C.DARK;
      R(ctx, col, x, y, 1, 1);
      if (i % 7 === 0 && col === C.WHITE) { R(ctx, C.DARK, x - 1, y, 1, 1); R(ctx, C.DARK, x + 1, y, 1, 1); R(ctx, C.DARK, x, y - 1, 1, 1); R(ctx, C.DARK, x, y + 1, 1, 1); }
    }
  }
  function hill(ctx) {
    var py = hillY(0);
    for (var x = 0; x < W; x++) {
      var y = hillY(x); R(ctx, C.WHITE, x, Math.min(y, py), 1, Math.abs(y - py) + 1); py = y;
      if (x & 1) R(ctx, C.DARK, x, y + 2, 1, 1); else R(ctx, C.DARK, x, y + 4, 1, 1);
    }
  }
  function crack(ctx, xc) {
    for (var k = 0; k < 18; k++) {
      var y = hillY(xc) - 1 + k, o = [0, 1, 0, -1][k & 3];
      R(ctx, C.BG, xc - 2 + o, y, 5, 1); R(ctx, C.WHITE, xc - 3 + o, y, 1, 1); R(ctx, C.WHITE, xc + 3 + o, y, 1, 1);
    }
  }
  function wind(ctx, t, n) {
    for (var i = 0; i < n; i++) {
      var x = ((t * (3 + (i % 3)) + i * 83) % 320) - 32, y = 16 + (i * 37) % 70, len = 6 + (i % 3) * 4;
      R(ctx, C.WHITE, x, y, len, 1); R(ctx, C.DARK, x - 3, y, 3, 1);
    }
  }
  // Laterne auf dem Pfahl; Mitte x, Oberkante y. Liefert Innenraum-Fuss.
  function lantern(ctx, cx, top, lit, pose, dx) {
    var P = G.playerSprites.idle[0][0], lw = P.w + 6, lh = P.h + 7, lx = cx - (lw >> 1), i;
    R(ctx, C.WHITE, cx, hillY(cx) - 28, 1, 28); // Pfahl
    R(ctx, C.WHITE, cx - 3, top + lh + 1, 7, 1);
    if (lit) for (i = 0; i < lh - 4; i++) for (var j = 0; j < lw - 2; j++) if ((i + j) & 1) R(ctx, C.DARK, lx + 1 + j, top + 2 + i, 1, 1);
    R(ctx, C.WHITE, lx - 1, top, lw + 2, 2); R(ctx, C.WHITE, lx - 1, top + lh - 2, lw + 2, 2);
    R(ctx, C.WHITE, lx, top + 2, 1, lh - 4); R(ctx, C.WHITE, lx + lw - 1, top + 2, 1, lh - 4);
    R(ctx, C.WHITE, cx, top - 2, 1, 2); R(ctx, C.WHITE, cx - 1, top - 3, 3, 1);
    if (pose) gl(ctx, pose, cx + (dx || 0), top + lh - 2, false);
    return top + lh - 2;
  }
  function lanternTop() { var P = G.playerSprites.idle[0][0]; return hillY(170) - 28 - (P.h + 7); }
  function zzz(ctx, t, lx) {
    for (var k = 0; k < 3; k++) {
      var ph = (t + k * 40) % 120; if (ph > 100) continue;
      H.text(ctx, 'Z', lx + 12 + Math.round(Math.sin(ph / 14) * 3), lanternTop() - ph / 4, ph < 70 ? C.WHITE : C.DARK);
    }
  }
  // Funke 2x2 GLUT mit DARK-Schweif; pf(t) -> [x,y]
  function spark(ctx, x, y, trail) {
    for (var i = 0; i < trail.length; i++) R(ctx, C.DARK, trail[i][0], trail[i][1], i ? 1 : 2, i ? 1 : 2);
    R(ctx, C.GLUT, x, y, 2, 2);
    if ((G.time >> 2) & 1) R(ctx, C.WHITE, x, y, 1, 1);
  }

  // ---- Szenen ----
  var LX = 170;
  function sc1(ctx, t) {
    stars(ctx, t, -1, 0); hill(ctx);
    var top = lanternTop(), P = G.playerSprites, idle = P.idle[((t / 40) | 0) & 1];
    light(ctx, LX, top + 12, 18 + ((t / 30 | 0) & 1));
    lantern(ctx, LX, top, true, idle);
    zzz(ctx, t, LX);
  }
  function sc2(ctx, t) {
    stars(ctx, t, 20, 7); wind(ctx, t, 8); hill(ctx);
    var top = lanternTop(), P = G.playerSprites, lit = t < 130 || (t < 190 && ((t >> 2) & 1));
    if (lit) light(ctx, LX, top + 12, t < 130 ? 18 : 12 + ((t >> 2) & 1) * 4);
    var pose = P.idle[0], dx = 0;
    if (t < 200) pose = P.idle[((t / 40) | 0) & 1];
    else { pose = P.idle[(t >> 3) & 1]; dx = t < 290 ? ((t >> 1) & 1 ? 1 : -1) : ((t % 24) < 8 ? ((t >> 1) & 1 ? 1 : -1) : 0); }
    lantern(ctx, LX, top, lit, pose, dx);
    if (t < 200) zzz(ctx, t, LX);
  }
  var CX = 66;
  function fpos(t) { // Funke Szene 3
    var top = lanternTop(), cy = top + 12, fx = t < 10 ? LX : LX - (t - 10) * 0.5;
    var ground = hillY(fx) - 3 - 9 * Math.abs(Math.sin((t - 10) * 0.12)), drop = cy + (t - 10) * (t - 10) * 0.12;
    var y = t < 10 ? cy : Math.min(ground, drop);
    if (t > 218) { fx = Math.max(CX - 1, fx - (t - 218) * 0.3); y = hillY(CX) + (t - 218) * 1.2; }
    return [fx, y];
  }
  function sc3(ctx, t) {
    hill(ctx); crack(ctx, CX);
    var P = G.playerSprites, top = lanternTop(), feet0 = lantern(ctx, LX, top, false, t < 30 ? P.idle[0] : null);
    var gx, gy, pose = P.idle[0], flip = t >= 56, dy = 0, p;
    if (t < 30) gx = null;
    else if (t < 56) { p = (t - 30) / 26; gx = lerp(LX, 158, p); gy = lerp(feet0, hillY(158), p * p) - Math.sin(PI * p) * 10; pose = p < 0.5 ? P.jump : P.fall; flip = false; }
    else if (t < 214) {
      var ph = ((t - 62) % 38) / 38; gx = Math.max(82, 158 - (t - 62) * 0.5);
      if (t < 62) { ph = 0; gx = 158; }
      var h = 7 * Math.sin(PI * ph); gy = hillY(gx) - h;
      if (h > 0.4) pose = ph < 0.5 ? P.jump : P.fall; else if (ph < 0.08 || t < 62) dy = 1;
    } else if (t < 270) {
      gx = 82 + Math.round(Math.sin(t * 0.5) * Math.min(2, (t - 214) / 15)); gy = hillY(82); pose = P.idle[(t >> 3) & 1];
    } else {
      gx = Math.max(CX, 82 - (t - 270) * 0.3); gy = hillY(82) + (t - 270) * (t - 270) * 0.03; pose = P.fall; flip = ((t / 10) | 0) & 1;
    }
    if (gx !== null) gl(ctx, pose, gx, gy, flip, dy);
    if (t < 226) {
      var f = fpos(t), tr = [fpos(t - 4), fpos(t - 8)];
      spark(ctx, Math.round(f[0]), Math.round(f[1]), t < 4 ? [] : tr.map(function (q) { return [Math.round(q[0]), Math.round(q[1])]; }));
    }
  }
  function rockW(n) { return 12 + Math.round(Math.sin(n * 0.13) * 5 + Math.sin(n * 0.37) * 2); }
  function sc4(ctx, t) {
    var s = t * 3, y, i;
    for (y = 0; y < HH; y++) {
      var lw = rockW(y + s), rw = rockW(y + s + 977);
      for (var x = y & 1; x < lw; x += 2) R(ctx, C.DARK, x, y, 1, 1);
      R(ctx, C.WHITE, lw, y, 1, 1);
      for (x = W - rw + (y & 1); x < W; x += 2) R(ctx, C.DARK, x, y, 1, 1);
      R(ctx, C.WHITE, W - rw - 1, y, 1, 1);
    }
    for (i = 0; i < 12; i++) {
      var ly = ((((i * 53 - t * (4 + i % 3 * 2)) % 190) + 190) % 190) - 20, lx = 40 + i * 15 + (i % 3) * 4;
      R(ctx, i & 1 ? C.WHITE : C.DARK, lx, ly, 1, 6 + i % 4 * 2);
    }
    var gx = 128 + Math.sin(t * 0.05) * 22, gy = 70 + Math.sin(t * 0.08) * 7;
    gl(ctx, ((t / 30) | 0) & 1 ? G.playerSprites.jump : G.playerSprites.fall, gx, gy, ((t / 14) | 0) & 1);
    var fx = gx + 17 + Math.sin(t * 0.11) * 3, fy = gy - 8 + Math.sin(t * 0.13) * 4;
    R(ctx, C.DARK, fx, fy - 3, 1, 3); R(ctx, C.DARK, fx + 1, fy - 6, 1, 3); spark(ctx, Math.round(fx), Math.round(fy), []);
  }
  var FL5 = 100, GX5 = 206;
  function sc5(ctx, t) {
    var P = G.playerSprites, i, x, y;
    // Hoehle: Decke, Stalaktiten, Boden, Tueren
    var py = 0;
    for (x = 0; x < W; x++) {
      y = 8 + Math.round(4 * Math.sin(x / 9) + 2 * Math.sin(x / 3.7)); R(ctx, C.WHITE, x, Math.min(y, py || y), 1, Math.abs(y - (py || y)) + 1); py = y;
      for (var k = (x & 1); k < y; k += 2) R(ctx, C.DARK, x, k, 1, 1);
    }
    [44, 118, 176].forEach(function (sx) {
      for (var k = 0; k < 9; k++) { var hw = Math.max(0, 4 - (k >> 1)); R(ctx, C.DARK, sx - hw, 12 + k, hw * 2 + 1, 1); R(ctx, C.WHITE, sx - hw, 12 + k, 1, 1); R(ctx, C.WHITE, sx + hw, 12 + k, 1, 1); }
    });
    R(ctx, C.WHITE, 0, FL5, W, 1);
    for (x = 0; x < W; x += 2) R(ctx, C.DARK, x + ((x >> 1) & 1), FL5 + 2 + (x % 6 === 0 ? 2 : 0), 1, 1);
    [18, 52].forEach(function (dx, n) {
      R(ctx, C.DARK, dx, FL5 - 17, 14, 1); R(ctx, C.DARK, dx, FL5 - 17, 1, 17); R(ctx, C.DARK, dx + 13, FL5 - 17, 1, 17);
      R(ctx, C.DARK, dx + 2, FL5 - 19, 10, 1);
      if (((G.time >> 5) + n) & 1) R(ctx, C.GLUT, dx + 6, FL5 - 22, 2, 1);
    });
    // Grosse Glut (fast aus)
    G.drawSprite(ctx, bowl, GX5 - 8, FL5 - 16);
    R(ctx, ((G.time >> 4) & 1) ? C.GLUT : C.DARK, GX5 - 1, FL5 - 9, 2, 1);
    if (((G.time >> 5) & 3) === 0) R(ctx, C.GLUT, GX5, FL5 - 10, 1, 1);
    // GLIMM
    var gx = 150, gy = FL5, flip = true, pose = P.idle[0], dy = 0;
    if (t < 40) { gy = FL5 - (40 - t) * (40 - t) * 0.12; pose = P.fall; flip = ((t / 8) | 0) & 1; }
    else if (t < 215) {
      var q = t - 46, dm = Math.max(0, (215 - t) / 170);
      if (q < 0) dy = 1; else {
        gx = 150 + Math.round(Math.sin(q * 0.1) * 10 * dm); flip = Math.cos(q * 0.1) < 0;
        var ph = (q % 30) / 30, h = 4 * Math.sin(PI * ph); gy = FL5 - h; if (h > 0.4) pose = ph < 0.5 ? P.jump : P.fall; else if (ph < 0.1) dy = 1;
      }
    } else if (t < 300) { flip = false; pose = P.idle[(t >> 5) & 1]; }
    else pose = P.idle[(t >> 5) & 1];
    var lr = t > 570 ? Math.min(30, ((t - 570) / 2.5) | 0) : 0;
    if (lr) light(ctx, gx, FL5 - 8, lr);
    // WEGA
    if (t >= 120) {
      var wx = Math.min(120, -14 + (t - 120) * 0.9), mv = wx < 120;
      G.drawSprite(ctx, wega[mv ? (t >> 3) & 1 : (G.time >> 5) & 1], wx - 5, FL5 - 12 + (mv && ((t >> 2) & 1) ? 0 : 0));
    }
    // Freudensprung
    if (t >= 580 && t < 700) { var jp = ((t - 580) % 40) / 40, jh = 14 * Math.sin(PI * jp); gy = FL5 - jh; if (jh > 0.5) pose = jp < 0.5 ? P.jump : P.fall; else dy = 1; }
    gl(ctx, pose, gx, gy, flip, dy);
    if (t < 215 && t > 46) for (i = 0; i < 3; i++) { var a = t * 0.12 + i * 2.09; R(ctx, i & 1 ? C.GLUT : C.WHITE, gx + Math.cos(a) * 7, gy - P.idle[0][0].h - 1 + Math.sin(a) * 2.5, 1, 1); }
    if (t > 245 && t < 295) H.text(ctx, '!', gx - 1, gy - P.idle[0][0].h - 9, C.GLUT);
    // Funke
    var fx, fy;
    if (t < 570) {
      if (t < 48) { fx = 160 + (t >> 2); fy = FL5 - 3 - (48 - t) * (48 - t) * 0.12; }
      else if (t < 520) { fx = 172 + Math.sin(t * 0.03) * 8; fy = FL5 - 3 - 7 * Math.abs(Math.sin(t * 0.1)); }
      else { var fp = (t - 520) / 50, sx = 172 + Math.sin(520 * 0.03) * 8, tx = gx + (P.idle[0][0].w >> 1), ty = FL5 - 6; fp = fp * fp * (3 - 2 * fp); fx = lerp(sx, tx, fp); fy = lerp(FL5 - 3, ty, fp) - Math.sin(PI * fp) * 14; }
      spark(ctx, Math.round(fx), Math.round(fy), [[Math.round(fx + 3), Math.round(fy + 1)], [Math.round(fx + 6), Math.round(fy + 2)]]);
    } else if (t < 582) {
      var rr = (t - 570) * 1.2 + 2; for (i = 0; i < 8; i++) R(ctx, C.WHITE, gx + 6 + Math.cos(i * PI / 4) * rr, FL5 - 6 + Math.sin(i * PI / 4) * rr, 1, 1);
    }
  }
  function sc6(ctx, t) {
    var P = G.playerSprites, s = 'GLIMMS REISE BEGINNT', n = Math.max(0, Math.min(s.length, ((t - 20) / 3) | 0)), x0 = (W - H.width(s, 2)) >> 1;
    H.text(ctx, s.slice(0, n), x0, 51, C.DARK, 2); H.text(ctx, s.slice(0, n), x0, 50, C.GLUT, 2);
    var gx = (t * 1.5) % (W + 40) - 20;
    disc(ctx, Math.round(gx), 104, 14, C.DARK, true);
    R(ctx, C.DARK, 0, 113, W, 1);
    gl(ctx, P.run[(t >> 2) & 3], gx, 112, false);
  }

  var E = '', WG = 'WEGA: ';
  var SCENES = [
    { dur: 330, draw: sc1, pages: [{ t: 0, l: ['HOCH OBEN, WO DIE STERNE WOHNEN,', 'SCHLIEF EIN KLEINER RUSSGEIST: GLIMM.'] }] },
    { dur: 360, draw: sc2, snd: { 190: 'exit' }, pages: [{ t: 0, l: ['DOCH EINES NACHTS KAM EIN KALTER WIND', 'AUS DER TIEFE. DIE STERNE ERLOSCHEN.'] }] },
    { dur: 360, draw: sc3, snd: { 20: 'hop', 56: 'hop', 270: 'hurt' }, pages: [{ t: 0, l: ['NUR EIN FUNKE BLIEB. GLIMM LIEF IHM NACH.'] }, { t: 220, l: ['NUR EIN FUNKE BLIEB. GLIMM LIEF IHM NACH.', 'HUCH!'] }] },
    { dur: 270, draw: sc4, pages: [{ t: 0, l: ['TIEFER UND TIEFER ...'] }] },
    { dur: 820, draw: sc5, snd: { 40: 'hop', 570: 'lantern', 580: 'jump', 620: 'jump', 660: 'jump' }, pages: [
      { t: 270, l: [WG + 'EIN FUNKE VON OBEN? WIE SELTEN.', 'UNSERE GROSSE GLUT ERLISCHT.', 'TIEF UNTEN FRISST DER ERLÖSCHER DAS LICHT.'] },
      { t: 500, l: [] },
      { t: 640, l: [WG + 'DU TRÄGST EIGENES LICHT.', 'NUR DU KANNST HINAB, KLEINES GLIMM.'] }] },
    { dur: 300, draw: sc6, snd: { 20: 'relic' }, pages: [] }
  ];

  // ---- Zustandsmaschine ----
  function begin(m, fn) {
    mode = m; cb = fn; t = 0; age = 0; tapFlag = skipFlag = false;
    G.story.active = true; G.state = 'story'; G.cam.shake = 0; G.freeze = 0;
  }
  function finish() {
    var f = cb; cb = null; mode = ''; G.story.active = false; G.state = 'play';
    if (f) f();
  }
  function nextScene() { t = 0; sc++; if (sc >= SCENES.length) finish(); }
  function pageAt(S, tt) { var p = null; for (var i = 0; i < S.pages.length; i++) if (S.pages[i].t <= tt) p = S.pages[i]; return p; }
  function chars(p) { var n = 0; p.l.forEach(function (s) { n += s.length; }); return n; }
  function advance() {
    var S = SCENES[sc], p = pageAt(S, t);
    if (p && chars(p) && t - p.t < chars(p) * 2) { t = p.t + chars(p) * 2; return; } // erst Text fertig tippen
    for (var i = 0; i < S.pages.length; i++) if (S.pages[i].t > t) { t = S.pages[i].t; return; }
    nextScene();
  }

  G.story = {
    active: false,
    intro: function (done) { sc = 0; begin('intro', done); if (G.music) G.music.play('title'); },
    card: function (n, done) {
      if (!CARDS[n]) return done && done();
      cardN = n; begin('card', done);
    }
  };

  function drawText(ctx, p, tt) {
    if (!p || !p.l.length) return;
    var n = p.l.length, bh = n * 8 + 8, top = HH - bh, shown = ((tt - p.t) >> 1) + 1, i;
    R(ctx, C.BG, 0, top, W, bh); R(ctx, C.DARK, 0, top, W, 1);
    for (i = 0; i < n; i++) {
      var s = p.l[i], x = (W - H.width(s)) >> 1, y = top + 6 + i * 8, m = Math.min(s.length, Math.max(0, shown)), nm = s.indexOf(WG) === 0 ? 5 : 0;
      shown -= s.length;
      if (nm) { H.text(ctx, s.slice(0, Math.min(m, nm)), x, y, C.GLUT); if (m > nm) H.text(ctx, s.slice(nm, m), x + nm * 4, y, C.WHITE); }
      else H.text(ctx, s.slice(0, m), x, y, C.WHITE);
    }
  }
  function drawCard(ctx) {
    var c = CARDS[cardN], i, s2 = H.width(c[1], 2) <= 248 ? 2 : 1, y = 26;
    if (c[0]) { cen(ctx, c[0], y, C.WHITE, 1); y += 12; }
    cen(ctx, c[1], y + 1, C.DARK, s2); cen(ctx, c[1], y, C.GLUT, s2);
    y += 5 * s2 + 12;
    for (i = 0; i < c[2].length; i++) {
      var a = t - (60 + i * 60); if (a < 0) continue;
      cen(ctx, c[2][i], y + i * 11, a < 8 ? C.DARK : C.WHITE, 1);
    }
    var P = G.playerSprites; if (!P) return;
    R(ctx, C.DARK, 0, 129, W, 1);
    gl(ctx, P.run[(t >> 2) & 3], (t * 1.2) % (W + 40) - 20, 128, false);
  }

  // ---- Einhaengen ----
  var mu = G.menu.update, md = G.menu.draw, ot = G.input.onTap, od = G.input.draw, tt0 = G.menu.toTitle, ll;
  G.input.onTap = function (cx, cy) {
    if (G.state !== 'story') return ot.call(G.input, cx, cy);
    var v = G.view, gx = (cx - v.ox) * v.dpr / v.scale - ox, gy = (cy - v.oy) * v.dpr / v.scale - oy;
    if (mode === 'intro' && gx >= W - 60 && gy < 20) skipFlag = true; else tapFlag = true;
    return true;
  };
  G.input.draw = function (ctx) { if (G.state === 'story') return; return od.call(G.input, ctx); };
  G.menu.toTitle = function () { if (G.state === 'story' && G.story.active) return finish(); return tt0.apply(this, arguments); };

  G.menu.update = function () {
    if (G.state !== 'story') return mu.apply(this, arguments);
    var I = G.input; t++; age++;
    var hit = tapFlag || I.pressed('jump') || I.pressed('attack'), sk = skipFlag; tapFlag = skipFlag = false;
    if (age < 20) return;
    if (sk) return finish();
    if (mode === 'card') {
      if (hit || t > 150 + CARDS[cardN][2].length * 60) finish();
      return;
    }
    var S = SCENES[sc];
    if (S.snd && S.snd[t]) sfx(S.snd[t]);
    if (hit) advance(); else if (t >= S.dur) nextScene();
  };

  G.menu.draw = function (ctx) {
    if (G.state !== 'story') return md.apply(this, arguments);
    ctx.fillStyle = C.BG; ctx.fillRect(0, 0, G.W, G.H);
    ox = (G.W - W) >> 1; oy = (G.H - HH) >> 1;
    ctx.save(); ctx.translate(ox, oy); ctx.beginPath(); ctx.rect(0, 0, W, HH); ctx.clip();
    if (G.playerSprites) {
      if (mode === 'card') drawCard(ctx);
      else if (SCENES[sc]) { SCENES[sc].draw(ctx, t); drawText(ctx, pageAt(SCENES[sc], t), t); }
    }
    if (mode === 'intro') H.text(ctx, 'ÜBERSPRINGEN', W - 51, 6, C.WHITE);
    ctx.restore();
  };

  // Kapitelkarte beim ERSTEN Betreten aus dem Dorf (nicht im Testmodus, nicht bei geschafften Leveln)
  G.save.seen = G.save.seen || {};
  // erst nach main.js einhaengen (main.js definiert G.loadLevel nach diesem Script)
  addEventListener('load', function () {
    ll = G.loadLevel;
    G.loadLevel = function (i, quiet) {
      var args = arguments;
      if (!quiet && G.inHub && !G.testMode && G.state === 'play' && CARDS[i] && !G.save.seen[i] && G.save.done.indexOf(i) < 0) {
        G.save.seen[i] = 1;
        G.story.card(i, function () { ll.apply(G, args); });
        return;
      }
      return ll.apply(G, args);
    };
  });

})();
