'use strict';
// Boss 4: DIE KRISTALLKOENIGIN (Entity 'q', Level 16). Arena wie Boss 3: Tor Spalte 32, Arena Spalten 33-62, Boden Zeile 15.
// Panzer 3 Stufen: nur Kristallbrecher-Dash bricht eine. Panzer 0 = 150 Frames verwundbar (Hiebe + Pogo je 1).
(function () {
  var T = G.T, S = G.sprite, P = function () { return G.player; };
  var GATE_X = 32, GATE_Y0 = 10, GATE_Y1 = 14, MINX = 33 * T, MAXX = 63 * T, FLOOR = 15 * T;
  var QW = 36, QH = 24, MAXHP = 10, HANG = 10, OPENY = 18, OPENT = 150;
  var B = G.boss;

  // ---- Sprite (prozedural, 2 Lauf-Frames, Treffer-Variante) ----
  function queenRows(f) {
    var g = [], x, y, i, s;
    function inB(px, py) { var dx = (px - 17.5) / 12, dy = (py - 12) / 8; return dx * dx + dy * dy <= 1; }
    for (y = 0; y < QH; y++) {
      g[y] = [];
      for (x = 0; x < QW; x++) {
        if (!inB(x, y)) g[y][x] = '.';
        else if (!inB(x - 1, y) || !inB(x + 1, y) || !inB(x, y - 1) || !inB(x, y + 1)) g[y][x] = 'w';
        else g[y][x] = ((x + y * 2) % 7 === 0 || (x * 3 + y) % 9 === 0) ? 'd' : 'k';
      }
    }
    function pt(px, py) { px = Math.round(px); py = Math.round(py); if (px >= 0 && px < QW && py >= 0 && py < QH) g[py][px] = 'w'; }
    function ln(x0, y0, x1, y1) { var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1, k; for (k = 0; k <= n; k++) pt(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n); }
    for (s = -1; s <= 1; s += 2) for (i = 0; i < 4; i++) {
      var rx = 17.5 + s * 10, ry = 8 + i * 3, kx = 17.5 + s * (15 + (i & 1)), ky = 1 + i * 3, fx = 17.5 + s * 17, fy = 14 + i * 3 + ((f + i) & 1);
      ln(rx, ry, kx, ky); ln(kx, ky, fx, Math.min(fy, QH - 1));
    }
    return g.map(function (r) { return r.join(''); });
  }
  var qr0 = queenRows(0), qr1 = queenRows(1);
  var tint = function (rows) { return rows.map(function (r) { return r.replace(/w/g, 'o'); }); };
  var qS = [S(qr0), S(qr1)], qHit = [S(tint(qr0)), S(tint(qr1))];
  var shardS = S(['.w.', 'wow', 'wow', 'wow', '.w.', '.w.']);
  var heart = [S(['.oo..oo.', 'owwooooo', 'oowooooo', 'oooooooo', '.oooooo.', '..oooo..', '...oo...']),
    S(['.oo..oo.', 'oooooooo', 'oooooooo', 'oooooooo', '.oooooo.', '..oooo..', '...oo...'])];
  var CRACKS = [[[17, 6, 14, 12], [14, 12, 16, 17]], [[22, 7, 24, 12], [24, 12, 21, 18]], [[10, 12, 14, 10], [26, 11, 22, 14]]];

  function near(e) { var p = P(); return p && !p.dead && G.overlap(e, p); }
  function landY(x) { var tx = Math.floor(x / T), ty; for (ty = 2; ty < 15; ty++) if (G.world.solid(tx, ty)) return ty * T; return FLOOR; }
  function gate(v) { for (var y = GATE_Y0; y <= GATE_Y1; y++) G.world.setTile(GATE_X, y, v); }
  function openExit() { G.entities.list.forEach(function (e) { if (e.off) e.off = false; }); }
  function spiders() { return G.entities.list.filter(function (e) { return !e.dead && e.hy !== undefined && e.hp !== undefined && !e.title; }); }

  // ---- Kristallsplitter mit Schatten-Markierung ----
  function shard(x, delay) {
    return {
      x: x - 2, y: T + 2, w: 4, h: 6, delay: delay, vy: 0, shard: true, light: 0,
      update: function () {
        if (this.delay > 0) { this.delay--; return; }
        this.vy = Math.min(this.vy + 0.15, 3.2); this.y += this.vy;
        if (this.y + 6 >= landY(this.x + 2)) { G.fx.burst(this.x + 2, landY(this.x + 2), G.C.WHITE, 5, 1.2); G.sfx('crumble'); this.dead = true; return; }
        if (near(this)) { var p = P(); if (p.hurt(this.x + 2)) { G.fx.burst(this.x + 2, this.y + 3, G.C.WHITE, 5, 1.2); this.dead = true; } }
      },
      draw: function (ctx) {
        var ly = landY(this.x + 2), x = Math.round(this.x);
        if (this.delay > 0) { // Schatten: blinkt schneller kurz vor dem Fall
          if (this.delay > 14 || ((G.time >> 1) & 1)) { ctx.fillStyle = G.C.GLUT; ctx.fillRect(x - 3, ly - 1, 10, 1); ctx.fillStyle = G.C.WHITE; ctx.fillRect(x + 1, ly - 2, 2, 1); }
        } else {
          ctx.fillStyle = G.C.DARK; ctx.fillRect(x - 2, ly - 1, 8, 1);
          G.drawSprite(ctx, shardS, x, Math.round(this.y));
        }
      }
    };
  }

  // ---- Relikt VIERTES GLUTHERZ ----
  function relic(x, y) {
    return {
      x: x, y: y, w: 8, h: 8, light: 20, vy: 0, t: 0,
      update: function () {
        this.t++; this.vy = Math.min(this.vy + 0.1, 2);
        if (G.world.moveY(this, this.vy)) this.vy = 0;
        if (!near(this)) return;
        var p = P(); p.abilities.glutherz4 = true; p.abilities.boss4 = true;
        p.maxGlut = 8; p.glut = 8; this.dead = true; if (G.save) G.save.write();
        G.sfx('relic'); G.fx.burst(this.x + 4, this.y + 4, G.C.GLUT, 24, 2.5); G.fx.burst(this.x + 4, this.y + 4, G.C.WHITE, 10, 1.5);
        G.freeze = Math.max(G.freeze, 20); G.cam.shake = 12;
        if (G.hud && G.hud.show) G.hud.show('VIERTES GLUTHERZ - MAX GLUT 8');
      },
      draw: function (ctx) { G.drawSprite(ctx, heart[(G.time >> 4) & 1], this.x, this.y + ((G.time >> 5) & 1)); }
    };
  }

  var SEQ1 = ['rain', 'crash', 'brood', 'rain', 'crash'], SEQ2 = ['rain', 'crash', 'switch', 'brood', 'rain', 'switch', 'crash'];

  G.entityTypes['q'] = function (x, y) {
    var pl = P();
    if (pl && pl.abilities.boss4) { // schon besiegt: kein Boss, Tor offen
      if (!pl.abilities.glutherz4) return relic(x + 2, y + 8);
      return { x: x, y: y, w: 0, h: 0, update: function () { this.dead = true; }, draw: function () {} };
    }
    var k = {
      x: x + 4 - QW / 2, y: HANG, w: QW, h: QH, title: 'DIE KRISTALLKÖNIGIN', maxhp: MAXHP, hp: MAXHP, queen: true,
      st: 'sleep', tm: 0, tt: 1, flash: 0, t: 0, p2: false, pi: 0, next: '', ar: 3, open: 0, vy: 0, shx: 0, tries: 0,
      get light() { return this.st === 'sleep' ? 8 : this.open > 0 ? 26 : 16; },
      cx: function () { return this.x + QW / 2; },
      vuln: function () { return this.open > 0 && this.st !== 'sleep' && this.st !== 'intro' && this.st !== 'dying' && this.st !== 'roar'; },
      damage: function (n) {
        if (!this.vuln()) return;
        this.hp -= n; this.flash = 8; G.sfx('hit');
        G.fx.burst(this.cx(), this.y + 12, G.C.WHITE, 8, 1.5); G.fx.burst(this.cx(), this.y + 12, G.C.GLUT, 5, 1.2);
        if (this.hp <= 0) return this.die();
        if (this.hp <= 5 && !this.p2) { // Phase 2
          this.p2 = true; this.pi = 0; this.st = 'roar'; this.tm = 60; G.cam.shake = 40; G.sfx('hurt'); this.clear();
        }
      },
      clear: function () { G.entities.list.forEach(function (e) { if (e.shard) e.dead = true; }); },
      die: function () { this.st = 'dying'; this.tm = 110; this.open = 0; G.freeze = 30; G.cam.shake = 100; this.clear(); },
      start: function () {
        this.st = 'intro'; this.tm = 100; G.cam.lock = true; G.cam.lockX = 32 * T; G.cam.shake = 30;
        gate(1); G.fx.burst(GATE_X * T + 4, (GATE_Y0 + 2) * T, G.C.WHITE, 14, 1.2); G.sfx('exit');
        if (G.music) G.music.play('boss');
      },
      up: function () { return this.st !== 'fall' && this.st !== 'down' && this.st !== 'rise'; },
      // Panzerstufe brechen (Dash)
      crack: function () {
        this.ar--; this.flash = 10; G.freeze = Math.max(G.freeze, 6); G.cam.shake = Math.max(G.cam.shake, 10); G.sfx('kill');
        G.fx.burst(this.cx(), this.y + 12, G.C.WHITE, 12, 2); G.fx.burst(this.cx(), this.y + 12, G.C.GLUT, 6, 1.4);
        if (this.ar <= 0) { // Panzer ab: verwundbar
          this.ar = 0; this.open = OPENT; this.clear();
          if (this.up()) { this.st = 'idle'; this.tm = 0; }
        }
      },
      update: function () {
        var p = P(), tgt, dx;
        this.t++; this.shx = 0;
        if (this.flash > 0) this.flash--;
        if (this.st === 'sleep') { if (p && !p.dead && p.x > 34 * T) this.start(); return; }
        this.tm--;
        if (this.open > 0 && this.st !== 'dying' && --this.open <= 0) { // Panzer waechst nach
          this.ar = 3; this.tm = Math.max(this.tm, 40); G.sfx('exit'); G.fx.burst(this.cx(), this.y + 12, G.C.WHITE, 14, 1.5);
        }
        var hov = this.open > 0 ? OPENY : HANG;
        switch (this.st) {
          case 'intro':
            G.cam.shake = Math.max(G.cam.shake, this.tm > 50 ? 4 : 0);
            this.crawl(p, 0); if (this.tm <= 0) { this.st = 'idle'; this.tm = 50; }
            break;
          case 'idle':
            this.crawl(p, 1); this.y = G.approach(this.y, hov, 0.6);
            if (this.open > 0) this.tm = Math.max(this.tm, 1);
            if (this.tm <= 0 && p && !p.dead) this.pick();
            break;
          case 'tele':
            this.shx = (this.t & 2) ? 1 : -1; this.y = G.approach(this.y, hov, 0.6);
            if (this.next === 'crash' && this.tm > 14) this.crawl(p, 0.5);
            if (this.tm <= 0) this.begin();
            break;
          case 'rain': case 'brood': case 'swt':
            this.y = G.approach(this.y, hov, 0.6);
            if (this.tm <= 0) { this.st = 'idle'; this.tm = this.p2 ? 40 : 60; }
            break;
          case 'fall':
            this.vy = Math.min(this.vy + 0.5, 6); this.y += this.vy;
            if (this.y >= FLOOR - QH) {
              this.y = FLOOR - QH; this.st = 'down'; this.tm = this.p2 ? 50 : 70; G.cam.shake = 14; G.freeze = Math.max(G.freeze, 3); G.sfx('kill');
              G.fx.burst(this.cx(), FLOOR - 2, G.C.WHITE, 12, 1.6); G.fx.burst(this.cx(), FLOOR - 2, G.C.GLUT, 6, 1.2);
            }
            break;
          case 'down':
            if (this.t % 12 === 0) G.fx.burst(this.cx() + G.rnd(-12, 12), this.y + 6, G.C.GLUT, 1, 0.5);
            if (this.tm <= 0) this.st = 'rise';
            break;
          case 'rise':
            this.y -= 1.5;
            if (this.y <= hov) { this.y = hov; this.st = 'idle'; this.tm = this.p2 ? 30 : 50; }
            break;
          case 'roar':
            this.shx = (this.t & 2) ? 2 : -2; this.y = G.approach(this.y, hov, 0.6);
            if (this.tm <= 0) { this.st = 'idle'; this.tm = 30; }
            break;
          case 'dying':
            this.shx = (this.t & 2) ? 2 : -2;
            if (this.t % 5 === 0) G.fx.burst(this.x + G.rnd(0, QW), this.y + G.rnd(0, QH), G.rnd(0, 1) < 0.5 ? G.C.WHITE : G.C.GLUT, 6, 1.6);
            if (this.tm <= 0) return this.finish();
            break;
        }
        if (p && !p.dead && this.st !== 'dying') this.hits(p);
      },
      crawl: function (p, m) { // an der Decke ueber dem Spieler hin und her
        if (!p || p.dead) return;
        var d = p.x + 3 - this.cx(), sp = (this.p2 ? 1.1 : 0.7) * m;
        if (Math.abs(d) > 4) this.x = G.clamp(this.x + G.clamp(d, -sp, sp), MINX, MAXX - QW);
      },
      pick: function () {
        var q = this.p2 ? SEQ2 : SEQ1, n = q[this.pi++ % q.length], i, c, ds = [];
        if (n === 'brood' && spiders().length >= 3) n = 'rain';
        this.next = n; this.st = 'tele';
        this.tt = this.tm = n === 'switch' ? 40 : n === 'crash' ? 36 : this.p2 ? 30 : 36;
        if (n === 'rain') {
          var cnt = this.p2 ? 7 : 5, px = P().x + 3, offs = [0, -26, 26, -52, 52, -78, 78];
          for (i = 0; i < cnt; i++) ds.push(i);
          ds.sort(function () { return Math.random() - 0.5; });
          for (i = 0; i < cnt; i++) {
            c = G.clamp(px + offs[i] + (i ? G.rnd(-4, 4) : 0), MINX + 4, MAXX - 8);
            G.entities.add(shard(c, this.tt + ds[i] * 9));
          }
        }
      },
      begin: function () {
        var n = this.next, i, sx;
        if (n === 'rain') { this.st = 'rain'; this.tm = (this.p2 ? 7 : 5) * 9 + 50; }
        else if (n === 'crash') { this.st = 'fall'; this.vy = 0; G.sfx('select'); }
        else if (n === 'brood') {
          this.st = 'brood'; this.tm = 40; G.sfx('select');
          for (i = 0; i < 2 && spiders().length < 3; i++) {
            sx = G.clamp(this.cx() + (i ? 18 : -22), 34 * T, 61 * T);
            var s = G.entityTypes['R'](Math.round(sx / T) * T, T);
            G.entities.add(s); G.fx.burst(s.x + 4, s.y + 4, G.C.WHITE, 6, 1.2);
          }
        } else { // Schalter-Umkehr
          this.st = 'swt'; this.tm = 40;
          if (G.world.toggleSwitch()) { G.sfx('confirm'); G.cam.shake = Math.max(G.cam.shake, 8); G.fx.burst(this.cx(), this.y + 12, G.switchOn ? G.C.GLUT : G.C.WHITE, 14, 1.6); }
          else { G.sfx('hit'); this.tm = 10; } // Spieler eingeklemmt: Umkehr entfaellt
        }
      },
      // Treffer: Hieb/Pogo = klirr (Panzer) oder 1 Schaden (offen); Dash bricht Panzer; Beruehrung schadet
      hits: function (p) {
        var b = p.attackBox(), dashing = p.dashT > 0 && p.abilities.breaker, db;
        if (p.hitTest(this)) { // Hieb, Pogo, Stampfer oder Glutwurf
          b = b || p;
          if (this.vuln()) this.damage(1);
          else { G.sfx('crumble'); G.fx.burst(Math.max(this.x, Math.min(this.x + QW, b.x + b.w / 2)), Math.max(b.y + 4, this.y + 2), G.C.WHITE, 6, 1.6); }
          return;
        }
        if (dashing) {
          db = { x: this.x + 2, y: this.y, w: QW - 4, h: QH };
          if (G.overlap(p, db) && p.dashHit && p.dashHit.indexOf(this) < 0) {
            p.dashHit.push(this);
            if (this.ar > 0 && this.open <= 0) this.crack();
          }
          return;
        }
        if ((this.st === 'fall' || (this.up() && this.st !== 'intro')) && G.overlap(p, { x: this.x + 3, y: this.y + 3, w: QW - 6, h: QH - 5 })) p.hurt(this.cx());
      },
      finish: function () {
        var cx = this.cx(), cy = this.y + 8;
        G.fx.burst(cx, cy, G.C.GLUT, 60, 3); G.fx.burst(cx, cy, G.C.WHITE, 30, 2.5);
        G.cam.shake = 30; B.flashT = 8; G.sfx('relic');
        G.cam.lock = false; gate(0);
        if (G.music) G.music.play('cave');
        var pl = P(); pl.abilities.boss4 = true; if (G.save) G.save.write();
        spiders().forEach(function (e) { e.dead = true; G.fx.burst(e.x + 4, e.y + 4, G.C.WHITE, 8, 1.4); });
        this.clear();
        G.entities.add(relic(cx - 4, Math.min(cy - 4, FLOOR - 24))); openExit();
        this.dead = true;
      },
      draw: function (ctx) {
        var warn = (this.st === 'tele' || this.st === 'roar' || this.st === 'dying') && ((G.time / 3 | 0) & 1);
        var hit = (this.flash & 2) || warn, gx = Math.round(this.x) + this.shx, gy = Math.round(this.y), i, c, ar = this.ar;
        var fr = (this.st === 'idle' || this.st === 'intro') ? (G.time >> 3) & 1 : 0, cx = gx + 18;
        // Faden von der Decke
        ctx.fillStyle = G.C.WHITE; for (i = T; i < gy; i += 2) ctx.fillRect(cx, i, 1, 1);
        // Schalter-Warnung: alle A/C-Bloecke blinken
        if (this.st === 'tele' && this.next === 'switch' && ((G.time >> 2) & 1)) {
          ctx.fillStyle = G.C.WHITE;
          for (var ty = 1; ty < 15; ty++) for (var tx = 33; tx < 63; tx++) { c = G.world.tile(tx, ty); if (c === 4 || c === 5) ctx.fillRect(tx * T, ty * T, T, T); }
        }
        // Absturz-Warnung: Schatten am Boden
        if (this.st === 'tele' && this.next === 'crash') {
          ctx.fillStyle = G.C.GLUT; ctx.fillRect(cx - 14, FLOOR - 1, 28, 1);
          if ((G.time >> 2) & 1) ctx.fillRect(cx - 14, FLOOR - 2, 28, 1);
        }
        G.drawSprite(ctx, (hit ? qHit : qS)[fr], gx, gy);
        // Kern + Panzerplatten + Risse
        if (this.open > 0) {
          var pul = (this.open < 40 && ((G.time >> 2) & 1));
          ctx.fillStyle = pul ? G.C.WHITE : G.C.GLUT; ctx.fillRect(gx + 14, gy + 9, 8, 6);
          ctx.fillStyle = G.C.WHITE; ctx.fillRect(gx + 17, gy + 11, 2, 2);
        } else {
          ctx.fillStyle = G.C.DARK; ctx.fillRect(gx + 15, gy + 9, 6, 6);
          ctx.fillStyle = G.C.WHITE;
          if (ar >= 1) ctx.fillRect(gx + 14, gy + 8, 8, 1);
          if (ar >= 1) ctx.fillRect(gx + 14, gy + 15, 8, 1);
          if (ar >= 2) ctx.fillRect(gx + 14, gy + 9, 1, 6);
          if (ar >= 3) ctx.fillRect(gx + 21, gy + 9, 1, 6);
        }
        ctx.fillStyle = G.C.GLUT;
        for (i = 0; i < 3 - ar && i < 3; i++) CRACKS[i].forEach(function (s) {
          var n = Math.max(Math.abs(s[2] - s[0]), Math.abs(s[3] - s[1])), j;
          for (j = 0; j <= n; j++) ctx.fillRect(gx + Math.round(s[0] + (s[2] - s[0]) * j / n), gy + Math.round(s[1] + (s[3] - s[1]) * j / n), 1, 1);
        });
      }
    };
    B.e = k;
    return k;
  };

  // Debug: Taste 0 = Boss -3 HP und Panzer 0
  addEventListener('keydown', function (ev) {
    if (ev.repeat || ev.code !== 'Digit0') return;
    var e = B.e;
    if (e && e.queen && G.entities.list.indexOf(e) >= 0 && e.st !== 'sleep' && e.st !== 'intro' && e.st !== 'dying') { e.ar = 0; e.open = 150; e.damage(3); }
  });
})();
