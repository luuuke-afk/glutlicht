'use strict';
// Dorf Glutheim: Tueren '1'-'9', Dorfbewohner 'N' 'M', Grosse Glut 'O', Textbox, Hinweise. Karte: G.hub (levels/hub.js), Texte: G.texts (js/texts.js).
(function () {
  var H = G.hud, S = G.sprite;

  // Dorf-Logik: Zustand von Textbox und naechstem Objekt
  var V = G.village = {
    box: null, near: null,
    enter: function () { this.box = null; this.near = null; },
    count: function () { // geschaffte Level (Level 0 = Testlevel zaehlt nicht)
      var n = 0; G.save.done.forEach(function (i) { if (i >= 1) n++; });
      return Math.min(G.levels.length - 1, n);
    },
    // Kapitel-Ende: alle 4 geschafften Level (4, 8, 12); G.save.chap = hoechstes gemeldetes Kapitel
    chapterDue: function () { var c = Math.min(5, Math.floor(this.count() / 4)); return c > (G.save.chap | 0) ? c : 0; },
    // Rueckgabe true = ANGRIFF wurde verbraucht (kein Hieb)
    update: function () {
      var p = G.player, L = G.entities.list, e = null, i, k = this.chapterDue();
      if (k) {
        G.save.chap = k; if (G.hud && G.hud.show) { G.hud.show('KAPITEL ' + k + ' ABGESCHLOSSEN'); G.hud.msgT = 240; }
        if (!G.testMode) G.save.write();
      }
      for (i = 0; i < L.length && !p.dead; i++) {
        var c = L[i];
        if (c.act && G.overlap({ x: c.x - 3, y: c.y, w: c.w + 6, h: c.h }, p)) { e = c; break; }
      }
      this.near = e;
      if (this.box && this.box.e !== e) this.box = null;
      if (!e || !G.input.pressed('attack')) return false;
      if (this.box) this.box = null; else e.act();
      return true;
    },
    draw: function (ctx) {
      var b = this.box, e = this.near;
      if (b) {
        var h = b.lines.length * 8 + 8, y = G.H - h - 6, i;
        ctx.fillStyle = G.C.WHITE; ctx.fillRect(8, y, G.W - 16, h);
        ctx.fillStyle = G.C.BG; ctx.fillRect(9, y + 1, G.W - 18, h - 2);
        for (i = 0; i < b.lines.length; i++) H.text(ctx, String(b.lines[i]).toUpperCase(), 14, y + 5 + i * 8, G.C.WHITE);
        if ((G.time >> 4) & 1) H.text(ctx, '>', G.W - 16, y + h - 8, G.C.GLUT);
      } else if (e && e.hint) H.center(ctx, e.hint(), G.H - 28, G.C.WHITE);
    }
  };

  // ---- Tueren ----
  function doorSprite(locked) {
    var rows = [], T = [4, 2, 1, 1], I = [5, 4], r, c;
    for (r = 0; r < 24; r++) {
      var s = '';
      for (c = 0; c < 16; c++) {
        var out = r >= 4 || (c >= T[r] && c <= 15 - T[r]);
        var inn = r >= 3 && (r < 5 ? c >= I[r - 3] && c <= 15 - I[r - 3] : c >= 3 && c <= 12);
        var ch = !out ? '.' : inn ? 'k' : 'w';
        if (inn && r >= 5) {
          if (locked && (c === 5 || c === 10 || r === 9 || r === 17)) ch = 'w';
          else if (!locked && r >= 22) ch = 'd';
        }
        if (locked && r >= 12 && r <= 14 && (c === 7 || c === 8)) ch = 'o';
        s += ch;
      }
      rows.push(s);
    }
    return S(rows);
  }
  var doorS = [doorSprite(false), doorSprite(true)];
  var lantern = [
    S(['..w..', '.www.', '.owo.', '.ooo.', '.owo.', '.www.']),
    S(['..w..', '.www.', '.owo.', '.owo.', '.ooo.', '.www.'])
  ];
  var DOORS = '123456789abcdefghijlrstowvpx0!?&$~:;,-<>{'; // 21-41
  G.doorChar = function (n) { return DOORS.charAt(n - 1); }; // Level-Index -> Tuerzeichen (Rueckkehr ins Dorf)
  // = Glutpruefungen (Bonus)
  function door(n) {
    G.entityTypes[DOORS.charAt(n - 1)] = function (x, y) { // Tuer 1-9, 10-19 = 'a'-'j', 20 = 'l' ('k' ist Kristallwand)
      return {
        n: n, x: x - 4, y: y - 16, w: 16, h: 24,
        done: function () { return G.save.done.indexOf(n) >= 0; },
        locked: function () {
          if (!(G.levels[n] && G.levels[n].map)) return true;
          return n > 1 && G.save.done.indexOf(n - 1) < 0;
        },
        get light() { return this.done() ? 14 : 0; },
        hint: function () { return this.locked() ? 'VERSCHLOSSEN' : 'ANGRIFF = BETRETEN'; },
        act: function () {
          if (this.locked()) { G.sfx('select'); G.cam.shake = 4; return; }
          G.sfx('exit'); G.loadLevel(n);
        },
        draw: function (ctx) {
          G.drawSprite(ctx, doorS[this.locked() ? 1 : 0], this.x, this.y);
          H.text(ctx, String(n), this.x + 7, this.y - 7, G.C.WHITE);
          if (this.done()) G.drawSprite(ctx, lantern[(G.time >> 3) & 1], this.x + 5, this.y - 14);
          var bt = n >= 21 && this.done() && G.save.best[n];
          if (bt) { var bs = G.fmtTime(bt); H.text(ctx, bs, this.x + 8 - (H.width(bs) >> 1), this.y - 21, G.C.GLUT); }
        }
      };
    };
  }
  for (var n = 1; n <= DOORS.length; n++) door(n);

  // ---- Dorfbewohner ----
  var npcS = {
    // WEGA: alte Russgeist-Frau, krumm, Stock, schwacher Kern, lange Hoernchen
    N: [S(['..w.w.....', '...w.w....', '..wwwww..d', '.wkkkkkw.w', '.wwwkwww.w', '.wwwkwww.w', '.wkkkkkw.w',
           'wwkkdkkw.w', 'wkkkkkkw.w', 'wkkkkkkw.w', '.wkkkkw..w', '.ww.ww...w']),
        S(['..w.w.....', '...w.w....', '..wwwww..o', '.wkkkkkw.w', '.wkkkkkw.w', '.wwwkwww.w', '.wkkkkkw.w',
           'wwkkokkw.w', 'wkkkkkkw.w', 'wkkkkkkw.w', '.wkkkkw..w', '.ww.ww...w'])],
    // PIP: winziger Russgeist, riesige Augen, heller Kern
    M: [S(['..w.w..', '.wwwww.', 'wwwkwww', 'wwwkwww', 'wkkkkkw', 'wkoookw', '.wkkkw.', '..www..', '.w...w.']),
        S(['..w.w..', '.wwwww.', 'wkkkkkw', 'wwwkwww', 'wkkkkkw', 'wkowokw', '.wkkkw.', '..www..', '.ww.ww.'])]
  };
  ['N', 'M'].forEach(function (ch) {
    var sp = npcS[ch];
    G.entityTypes[ch] = function (x, y) {
      var w = sp[0].w, h = sp[0].h;
      return {
        ch: ch, x: x + ((8 - w) >> 1), y: y + 8 - h, w: w, h: h,
        hint: function () { return 'ANGRIFF = REDEN'; },
        act: function () {
          var t = G.texts && G.texts[ch], l = t && t[Math.min(V.count(), t.length - 1)];
          V.box = { e: this, lines: l && l.length ? l : ['...'] }; G.sfx('select');
        },
        draw: function (ctx) {
          G.drawSprite(ctx, sp[(G.time >> 5) & 1], this.x, this.y, G.player.x + 3 < this.x + this.w / 2);
        }
      };
    };
  });

  // ---- Grosse Glut ----
  var bowl = S(['................', '................', '................', '................', '................', '................',
    '................', '................', '.wwwwwwwwwwwwww.', '..wddddddddddw..', '...wwwwwwwwww...', '....wddddddw....',
    '.....wwwwww.....', '......wddw......', '......wddw......', '....wwwwwwww....']);
  var FH = [1, 3, 6, 9, 13, 15, 17, 19, 22, 23, 24, 25, 27, 28, 29, 30, 32, 33, 34, 35, 38, 39, 40, 42, 43, 44, 46, 47, 48, 50, 51, 52, 54, 55, 56, 58, 59, 60, 62, 63, 64, 66], FW = [2, 4, 6, 8, 10, 11, 12, 13, 15, 15, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 22, 22, 23, 24, 24, 25, 26, 26, 27, 28, 28, 29, 30, 30, 31, 32, 32, 33, 34, 34, 35, 36], FL = [8, 16, 24, 34, 46, 54, 62, 70, 80, 86, 92, 98, 106, 110, 114, 118, 124, 128, 132, 136, 150, 154, 158, 164, 168, 172, 180, 184, 188, 196, 200, 204, 212, 216, 220, 228, 232, 236, 244, 248, 252, 260];
  G.entityTypes['O'] = function (x, y) {
    return {
      x: x - 4, y: y - 8, w: 16, h: 16,
      get light() { return FL[V.count()]; },
      draw: function (ctx) {
        var f = V.count(), cx = this.x + 8, rim = this.y + 8, h = FH[f], i;
        G.drawSprite(ctx, bowl, this.x, this.y);
        if (f === 0) { // nur Glimmen
          ctx.fillStyle = ((G.time >> 4) & 1) ? G.C.GLUT : G.C.DARK; ctx.fillRect(cx - 1, rim - 1, 2, 1);
          if (((G.time >> 5) & 3) === 0) { ctx.fillStyle = G.C.GLUT; ctx.fillRect(cx, rim - 2, 1, 1); }
          return;
        }
        for (i = 0; i < h; i++) {
          var hw = Math.round(FW[f] / 2 * Math.sqrt(1 - i / h)), sw = ((G.time >> 3) + (i >> 1)) & 1 && i > h / 2 ? 1 : 0, yy = rim - 1 - i;
          ctx.fillStyle = G.C.GLUT; ctx.fillRect(cx - hw + sw, yy, hw * 2, 1);
          if (f >= 2 && hw > 2 && i < h * 0.6) { ctx.fillStyle = G.C.WHITE; ctx.fillRect(cx - hw + 2 + sw, yy, hw * 2 - 4, 1); }
        }
        if (f >= 2 && G.time % 14 === 0) G.fx.burst(cx, rim - h, G.C.GLUT, 1, 0.6);
      }
    };
  };

  // ---- Glutportal '@' (Paar, nach dem Finale aktiv) ----
  var portS = S(['....wwwwwwww....', '..wwwddddddwww..', '.wwdd......ddww.', '.wdd........ddw.', 'wwd..........dww', 'wd............dw',
    'wd............dw', 'wd............dw', 'wd............dw', 'wd............dw', 'wd............dw', 'wd............dw',
    'wd............dw', 'wd............dw', 'wd............dw', 'wwwwwwwwwwwwwwww']);
  G.entityTypes['@'] = function (x, y) {
    return {
      ch: '@', x: x - 4, y: y - 8, w: 16, h: 16,
      on: function () { return !!G.save.won; },
      get light() { return this.on() ? 20 : 0; },
      hint: function () { return this.on() ? 'GLUTPORTAL' : ''; },
      act: function () {
        if (!this.on()) return;
        var L = G.entities.list, o = null, i, p = G.player;
        var ps = []; // Portale reihum: A -> B -> C -> A
        for (i = 0; i < L.length; i++) if (L[i].ch === '@') ps.push(L[i]);
        ps.sort(function (a, b) { return a.x - b.x; });
        if (ps.length < 2) return;
        o = ps[(ps.indexOf(this) + 1) % ps.length];
        G.fx.burst(p.x + 3, p.y + 5, G.C.GLUT, 10, 1.5);
        p.x = o.x + 8 - (p.w >> 1); p.y = o.y + 16 - p.h; p.vx = 0; p.vy = 0;
        G.cam.x = p.x - (G.W >> 1);
        G.sfx('exit'); G.fx.burst(p.x + 3, p.y + 5, G.C.WHITE, 10, 1.5);
      },
      draw: function (ctx) {
        G.drawSprite(ctx, portS, this.x, this.y);
        if (!this.on()) return;
        var i, t = G.time >> 2;
        for (i = 0; i < 14; i++) {
          ctx.fillStyle = ((t + i * 5) % 3) ? G.C.GLUT : G.C.WHITE;
          ctx.fillRect(this.x + 3 + ((i * 7 + t) % 10), this.y + 2 + ((i * 5 + (t >> 1) * 3) % 13), 1, 1);
        }
      }
    };
  };

  // Test: Taste 4 = alle Level geschafft
  addEventListener('keydown', function (e) {
    if (e.code !== 'Digit4' || e.repeat) return;
    G.save.done = [];
    for (var i = 1; i < G.levels.length; i++) if (G.levels[i] && G.levels[i].map) G.save.done.push(i);
  });
})();
