'use strict';
// Titelbild, Pausenmenue, Spielzustand G.state = 'title' | 'play' | 'pause'.
(function () {
  var H = G.hud, sel = 0, ask = false, lock = 0, items = [], rects = [], sparks = [], hit = {};
  G.state = 'play';

  var lamp = [0, 1].map(function (f) {
    return G.sprite(['...dd...', '..d..d..', '.dddddd.', '.dooood.', f ? '.doowod.' : '.dowwod.',
      f ? '.dowwod.' : '.doowod.', '.dooood.', '.dddddd.', '..dddd..']);
  });
  // Lichtkreis (gedithert), 2 Radien fuers Flackern
  var glow = [22, 25].map(function (r) {
    var c = document.createElement('canvas'); c.width = c.height = r * 2 + 1;
    var x = c.getContext('2d'); x.fillStyle = G.C.DARK;
    for (var py = 0; py <= r * 2; py++) for (var px = 0; px <= r * 2; px++) {
      var d = Math.hypot(px - r, py - r) / r;
      if (d < 0.3 || (d < 0.65 && ((px + py) & 1) === 0) || (d <= 1 && !(px & 1) && !(py & 1))) x.fillRect(px, py, 1, 1);
    }
    return c;
  });
  // Schachbrett fuer abgedunkelte Pause
  var checker = document.createElement('canvas');
  function mkChecker() {
    checker.width = G.W; checker.height = G.H;
    var x = checker.getContext('2d'); x.fillStyle = G.C.BG;
    for (var py = 0; py < G.H; py++) for (var px = py & 1; px < G.W; px += 2) x.fillRect(px, py, 1, 1);
  }
  mkChecker(); G.onResize.push(mkChecker);
  // Menue liegt in einem zentrierten 256x144-Bereich
  function mx() { return (G.W - 256) >> 1; }
  function my() { return (G.H - 144) >> 1; }
  function cen(ctx, s, y, col, sc) { H.text(ctx, s, (256 - H.width(s, sc)) >> 1, y, col, sc); }

  function reset() { sel = 0; ask = false; lock = 12; }
  function build() {
    items = [];
    if (G.state === 'title') {
      if (G.save.has()) items.push({ t: 'WEITER', a: cont });
      items.push({ t: 'NEUES SPIEL', a: newGame });
      if (G.story && G.save.has()) items.push({ t: 'GESCHICHTE', a: function () { G.story.intro(toTitle); } });
    } else {
      items = [{ t: 'WEITER', a: resume }];
      if (G.hub && G.hub.map && !G.inHub) items.push({ t: 'ZUM DORF', a: function () { resume(); G.loadHub(G.levelIndex); } });
      items.push({ t: 'ZUM TITEL', a: toTitle });
    }
    items.push({ t: 'TON: ' + (G.sound ? 'AN' : 'AUS'), a: function () { G.toggleSound(); build(); } });
    if (G.toggleVib) items.push({ t: 'VIBRATION: ' + (G.vib ? 'AN' : 'AUS'), a: function () { G.toggleVib(); build(); } });
  }
  function startNew() {
    G.save.clear();
    for (var k in G.player.abilities) delete G.player.abilities[k];
    H.win = false; reset();
    var go = function () {
      G.state = 'play';
      if (G.hub && G.hub.map) G.loadHub(null); else G.loadLevel(G.firstLevel || 0);
    };
    if (G.story) G.story.intro(go); else go();
  }
  function newGame() { if (G.save.has()) ask = true; else startNew(); }
  function cont() {
    var d = G.save.load(), P = G.player;
    var hubOk = G.hub && G.hub.map;
    if (!d || (d.hub ? !hubOk : !(G.levels[d.level] && G.levels[d.level].map))) return startNew();
    for (var k in P.abilities) delete P.abilities[k];
    for (k in d.abilities) P.abilities[k] = true;
    // Spielstaende von vor Stampfer/Glutwurf: Faehigkeit nachreichen, wenn das Relikt-Level schon geschafft ist
    var od = Array.isArray(d.done) ? d.done : [], neu = [];
    [[7, 'slam', 'STAMPFER: IN DER LUFT HIEB HALTEN'], [11, 'wurf', 'GLUTWURF: HIEB HALTEN UND LOSLASSEN']].forEach(function (n) {
      if (od.indexOf(n[0]) >= 0 && !P.abilities[n[1]]) { P.abilities[n[1]] = true; neu.push('NEUE KRAFT!', n[2]); }
    });
    H.win = false; reset(); G.state = 'play';
    if (neu.length) { H.show(neu.shift()); H.queue = neu; }
    G.save.done = Array.isArray(d.done) ? d.done.slice() : []; G.save.chap = d.chap | 0;
    if (d.hub) { G.levelIndex = d.level; G.loadHub(d.level, true); if (G.music) G.music.play('title'); return; }
    G.loadLevel(d.level, true);
    // Rastpunkt nur, wenn dort noch eine Laterne steht (Karte kann sich per Update geaendert haben)
    if (d.rest && G.world.spawns.some(function (q) { return q.ch === 'L' && q.x === d.rest.x && q.y === d.rest.y; })) { P.setRespawn(d.rest.x, d.rest.y); P.revive(); G.world.camera(P, true); }
  }
  function toTitle() { H.win = false; G.state = 'title'; reset(); build(); }
  function pause() { G.state = 'pause'; reset(); build(); }
  function resume() { G.state = 'play'; lock = 12; }

  // Items horizontal anordnen
  function layout(y, sc) {
    var gap = 20, tot, i, x, sum = function () { var t = -gap; for (var j = 0; j < items.length; j++) t += H.width(items[j].t, sc) + gap; return t; };
    tot = sum(); if (tot > 256 - 28) { gap = 12; tot = sum(); }
    x = (256 - tot) >> 1; rects = [];
    for (i = 0; i < items.length; i++) {
      var w = H.width(items[i].t, sc); rects.push({ x: x - 8, y: y - 6, w: w + 16, h: 5 * sc + 12, tx: x, ty: y, tw: w });
      x += w + gap;
    }
  }

  G.input.onTap = function (cx, cy) {
    var v = G.view, gx = (cx - v.ox) * v.dpr / v.scale, gy = (cy - v.oy) * v.dpr / v.scale, i;
    if (G.state === 'play') {
      if (!H.win && G.input.pauseHit(gx, gy)) { pause(); return true; }
      return false;
    }
    if (lock > 0) return true;
    gx -= mx(); gy -= my();
    if (ask) { if (gy >= 84 && gy < 106) startNew(); else if (gy >= 106) ask = false; return true; }
    for (i = 0; i < rects.length; i++) {
      var r = rects[i];
      if (gx >= r.x && gx < r.x + r.w && gy >= r.y && gy < r.y + r.h) { sel = i; G.sfx('confirm'); items[i].a(); break; }
    }
    return true;
  };
  addEventListener('keydown', function (e) {
    if ((e.code !== 'Escape' && e.code !== 'KeyP') || e.repeat) return;
    if (G.state === 'play' && !H.win) pause(); else if (G.state === 'pause') resume();
  });

  G.menu = {
    toTitle: toTitle, pause: pause, resume: resume,
    update: function () {
      if (lock > 0) lock--;
      if (G.state === 'title' && (G.time % 5) === 0 && sparks.length < 24)
        sparks.push({ x: 128 + G.rnd(-3, 3), y: 47, vx: G.rnd(-0.3, 0.3), vy: -G.rnd(0.3, 0.8), l: 40 + G.rnd(0, 40) });
      for (var i = sparks.length - 1; i >= 0; i--) {
        var s = sparks[i]; s.x += s.vx; s.y += s.vy; s.vx += G.rnd(-0.05, 0.05);
        if (--s.l < 0) sparks.splice(i, 1);
      }
      if (lock > 0 || G.state === 'play') return;
      var I = G.input;
      if (ask) { if (I.pressed('jump')) startNew(); else if (I.pressed('attack')) ask = false; return; }
      if (I.pressed('left')) { sel = Math.max(0, sel - 1); G.sfx('select'); }
      if (I.pressed('right')) { sel = Math.min(items.length - 1, sel + 1); G.sfx('select'); }
      if (I.pressed('jump') && items[sel]) { G.sfx('confirm'); items[sel].a(); }
      else if (I.pressed('attack') && G.state === 'pause') resume();
    },
    draw: function (ctx) {
      var i, st = G.state, W = 256;
      if (st === 'play') {
        if (!H.win) G.input.drawPause(ctx);
        return;
      }
      if (!items.length) build();
      var sc = 2, y, wsum = 12 * (items.length - 1);
      for (i = 0; i < items.length; i++) wsum += H.width(items[i].t, 2);
      if (wsum > W - 28) sc = 1;
      if (st === 'title') {
        ctx.fillStyle = G.C.BG; ctx.fillRect(-mx(), -my(), G.W, G.H);
        var tx = (W - H.width('GLUTLICHT', 4)) >> 1;
        H.text(ctx, 'GLUTLICHT', tx + 2, 14, G.C.DARK, 4);
        H.text(ctx, 'GLUTLICHT', tx, 12, G.C.WHITE, 4);
        var g = glow[((G.time >> 3) ^ (G.time >> 5)) & 1];
        ctx.drawImage(g, 128 - (g.width >> 1), 55 - (g.height >> 1));
        ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(120, 46); ctx.scale(2, 2);
        G.drawSprite(ctx, lamp[(G.time >> 3) & 1], 0, 0); ctx.restore();
        for (i = 0; i < sparks.length; i++)
          { ctx.fillStyle = sparks[i].l > 50 ? G.C.WHITE : G.C.GLUT; ctx.fillRect(Math.floor(sparks[i].x), Math.floor(sparks[i].y), 1, 1); }
        y = 94;
        if (G.save.won && G.save.stats) { // nach dem Finale: Spielzeit und Tode
          var st = G.save.stats, sec = Math.floor(st.time / 60), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
          cen(ctx, 'ENDE ERREICHT  ZEIT ' + p2(Math.floor(sec / 3600)) + ':' + p2(Math.floor(sec / 60) % 60) + ':' + p2(sec % 60) + '  TODE ' + st.deaths, 124, G.C.GLUT);
        }
        cen(ctx, '< > WÄHLEN   SPRUNG = OK', 134, G.C.DARK);
      } else {
        ctx.drawImage(checker, -mx(), -my());
        ctx.fillStyle = G.C.BG; ctx.fillRect(8, 38, 240, 64);
        ctx.fillStyle = G.C.DARK; ctx.fillRect(8, 38, 240, 1); ctx.fillRect(8, 101, 240, 1);
        ctx.fillRect(8, 38, 1, 64); ctx.fillRect(247, 38, 1, 64);
        cen(ctx, 'PAUSE', 46, G.C.WHITE, 3);
        y = 76;
      }
      if (ask) {
        cen(ctx, 'SICHER? SPRUNG = JA', 88, G.C.GLUT, 2);
        cen(ctx, 'ANGRIFF = ZURÜCK', 112, G.C.WHITE);
        rects = [];
        return;
      }
      layout(y, sc);
      for (i = 0; i < items.length; i++) {
        var r = rects[i], on = i === sel;
        H.text(ctx, items[i].t, r.tx, y, on ? G.C.GLUT : G.C.WHITE, sc);
        if (on) ctx.fillRect(r.tx, y + 13, r.tw, 2);
      }
    }
  };
  var d0 = G.menu.draw;
  G.menu.draw = function (ctx) {
    if (G.state === 'play') return d0(ctx);
    ctx.save(); ctx.translate(mx(), my()); d0(ctx); ctx.restore();
  };
  build();
})();
