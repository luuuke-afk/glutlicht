'use strict';
// Abspann: G.ending.start() -> G.state = 'ending'. Haengt sich per Wrapper an G.menu.update/draw, G.input.onTap/draw (main.js bleibt unberuehrt).
(function () {
  var H = G.hud, t = 0, pos = 0, endT = 0, tapFast = false, lines = [], fast = false;
  var body = [
    G.sprite(['..kkkkk..', '.kkkkkkk.', 'kkwkkkwkk', 'kkwkkkwkk', 'kkkkkkkkk', 'kkkkkkkkk', 'kkkkkkkkk', '.k.kkk.k.']),
    G.sprite(['..kkkkk..', '.kkkkkkk.', 'kkwkkkwkk', 'kkwkkkwkk', 'kkkkkkkkk', 'kkkkkkkkk', 'kkkkkkkkk', 'k.kkkkk.k'])
  ];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(fr) { var s = Math.floor(fr / 60); return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); }

  // Pixelharte Scheibe (Zeilen-Spans); dither = Schachbrett
  function disc(ctx, cx, cy, r, col, dither) {
    ctx.fillStyle = col;
    for (var dy = -r; dy <= r; dy++) {
      var hw = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5), y = cy + dy;
      if (y < 0 || y >= G.H) continue;
      if (!dither) { ctx.fillRect(cx - hw, y, hw * 2 + 1, 1); continue; }
      for (var x = cx - hw + ((cx - hw + y) & 1); x <= cx + hw; x += 2) ctx.fillRect(x, y, 1, 1);
    }
  }

  function build() {
    var s = G.save.stats || { time: 0, deaths: 0, sparks: 0 }, C = G.C;
    lines = [
      ['DER ERLÖSCHER IST VERGANGEN.', 1, C.BG], ['DIE GROSSE GLUT ERWACHT.', 1, C.BG], ['GLUTHEIM LEUCHTET WIEDER.', 1, C.BG], ['UND OBEN FUNKELN DIE STERNE.', 1, C.BG], ['GLIMM HAT EIN ZUHAUSE GEFUNDEN.', 1, C.BG],
      ['', 1], ['', 1], ['GLUTLICHT', 3, C.WHITE], ['', 1], ['DANKE FÜRS SPIELEN', 1, C.BG], ['', 1],
      ['ZEIT: ' + fmt(s.time), 1, C.BG], ['TODE: ' + s.deaths, 1, C.BG], ['GLUTFUNKEN: ' + s.sparks, 1, C.BG], ['', 1], ['', 1], ['ENDE', 2, C.WHITE]
    ];
    var y = 0;
    lines.forEach(function (l) { l.y = y; y += l[1] * 5 + (l[1] > 1 ? 9 : 7); });
    lines.total = y;
  }

  function finish() {
    G.ending.active = false;
    G.save.won = true;
    if (G.hub && G.hub.map) G.loadHub(null, true); // naechstes WEITER startet im Dorf
    G.save.write();
    if (G.hud) G.hud.win = false;
    G.menu.toTitle();
  }

  G.ending = {
    active: false,
    start: function () {
      build(); t = pos = endT = 0; tapFast = false; this.active = true;
      G.state = 'ending'; G.cam.lock = false; G.cam.shake = 0; G.freeze = 0;
      G.save.won = true; // sofort sichern (auch bei Abbruch)
      var n = G.levelIndex; if (n && G.save.done.indexOf(n) < 0) G.save.done.push(n); // Finale als geschafft (Dorf-Dialog 20)
      G.save.write();
      if (G.music) G.music.play('title');
    }
  };

  var mu = G.menu.update, md = G.menu.draw, ot = G.input.onTap, od = G.input.draw;
  G.input.onTap = function (cx, cy) { if (G.state === 'ending') { tapFast = true; return true; } return ot.call(G.input, cx, cy); };
  G.input.draw = function (ctx) { if (G.state === 'ending') return; return od.call(G.input, ctx); };

  var tt = G.menu.toTitle; // Android-Zurueck im Abspann: normal beenden (Dorf laden, sonst WEITER = Endboss)
  G.menu.toTitle = function () {
    if (G.state === 'ending' && G.ending.active) return finish();
    return tt.apply(this, arguments);
  };

  G.menu.update = function () {
    if (G.state !== 'ending') return mu.apply(this, arguments);
    var I = G.input; t++;
    fast = t > 180 && (I.held('attack') || I.held('jump') || tapFast); // nach 3 s: halten/tippen = schneller
    if (t > 120) {
      var max = lines.total - ((G.H - 24) >> 1) + 8, step = fast ? 1.6 : 0.4;
      if (pos < max) pos = Math.min(max, pos + step); else if (++endT > 240 || (endT > 30 && (I.pressed('jump') || I.pressed('attack') || tapFast))) finish();
    }
    tapFast = false;
  };

  G.menu.draw = function (ctx) {
    if (G.state !== 'ending') return md.apply(this, arguments);
    var W = G.W, Hh = G.H, C = G.C, cx = W >> 1, cy = Hh >> 1, maxR = Math.ceil(Math.hypot(cx, cy)) + 8, i;
    var r = Math.min(maxR, Math.round(t * maxR / 100));
    if (r < maxR) { disc(ctx, cx, cy, r + 6, C.DARK, true); disc(ctx, cx, cy, r, C.GLUT, false); disc(ctx, cx, cy, Math.max(0, r - 10), C.WHITE, true); }
    else { ctx.fillStyle = C.GLUT; ctx.fillRect(0, 0, W, Hh); }
    if (t < 20) { ctx.fillStyle = (t & 2) ? C.WHITE : C.GLUT; ctx.fillRect(0, 0, W, Hh); }
    if (t < 100) return;
    // Text
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, Hh - 22); ctx.clip();
    for (i = 0; i < lines.length; i++) {
      var l = lines[i], y = Math.round(Hh - 24 - pos + l.y), s = l[0];
      if (!s || y < -20 || y > Hh) continue;
      if (l[1] >= 2) H.center(ctx, s, y + 1, C.BG, l[1]); // Schatten
      H.center(ctx, s, y - (l[1] >= 2 ? 1 : 0), l[2], l[1]);
    }
    ctx.restore();
    // Boden + Glimm mit Laterne
    ctx.fillStyle = C.BG; ctx.fillRect(0, Hh - 12, W, 12);
    ctx.fillStyle = C.DARK; ctx.fillRect(0, Hh - 12, W, 1);
    var gx = Math.floor(t * (fast ? 1 : 0.5)) % (W + 40) - 24, PS = G.playerSprites;
    if (PS) { var fr = PS.run[(t >> 2) & 3]; G.drawSprite(ctx, fr[(G.time >> 4) & 1], gx, Hh - 12 - fr.rows.length, false); }
    else G.drawSprite(ctx, body[(t >> 3) & 1], gx, Hh - 20);
    if (endT > 30 && (G.time >> 5) & 1) H.text(ctx, '>', W - 8, Hh - 8, C.DARK);
  };
})();
