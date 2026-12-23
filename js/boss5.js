'use strict';
// Endboss: DER ERLOESCHER (Entity 'z', Level 20, theme 'kern'). Arena wie Level 16: Tor Spalte 32 (Zeilen 10-14), Arena Spalten 33-62, Boden Zeile 15.
// Verwundbar nur, wenn >= 3 der 4 Glutschalen brennen (Hieb entzuendet, Schattenzunge loescht, Hieb auf die Zunge wehrt ab). Nach dem Sieg: G.ending.start().
(function () {
  var T = G.T, S = G.sprite, P = function () { return G.player; };
  var GATE_X = 32, GATE_Y0 = 10, GATE_Y1 = 14, MINX = 33 * T, MAXX = 63 * T, FLOOR = 15 * T;
  var BW = 48, BH = 40, MAXHP = 20, HOV = 30, HOVV = 50, DYING = 260, GO = 40, WH = 20;
  var BOWLS = [36, 43, 52, 59];
  var SEQ = [['hands', 'wave', 'swallow', 'hands', 'wave'], ['hands', 'wave', 'swallow', 'hands', 'wave', 'hands'],
    ['hands', 'snuff2', 'wave', 'swallow', 'hands', 'wave', 'snuff2']];
  var B = G.boss;

  // ---- Koerper: Schattenmasse mit weissem Dither-Rand (2 Wabber-Frames) ----
  function bodyRows(f) {
    var g = [], x, y;
    function inB(px, py) {
      var dx = (px - 23.5) / 23, dy = (py - 19.5) / 19, a = Math.atan2(dy, dx);
      return dx * dx + dy * dy <= 1 + 0.16 * Math.sin(a * 7 + f * 1.6) * (dy > 0 ? 1.5 : 0.6) - 0.08;
    }
    for (y = 0; y < BH; y++) {
      g[y] = [];
      for (x = 0; x < BW; x++) {
        if (!inB(x, y)) { g[y][x] = '.'; continue; }
        var edge = !inB(x - 1, y) || !inB(x + 1, y) || !inB(x, y - 1) || !inB(x, y + 1);
        var edge2 = !inB(x - 2, y) || !inB(x + 2, y) || !inB(x, y - 2) || !inB(x, y + 2);
        g[y][x] = edge ? 'w' : (edge2 && ((x + y) & 1)) ? 'w' : 'k';
      }
    }
    return g.map(function (r) { return r.join(''); });
  }
  var br0 = bodyRows(0), br1 = bodyRows(1);
  var tint = function (rows) { return rows.map(function (r) { return r.replace(/k/g, 'd'); }); };
  var bS = [S(br0), S(br1)], bHit = [S(tint(br0)), S(tint(br1))];
  var flameS = [S(['..o..', '.ooo.', '.owo.', 'ooooo', '.ooo.']), S(['.o...', '.ooo.', 'oowoo', 'ooooo', '.ooo.'])];

  function near(e) { var p = P(); return p && !p.dead && G.overlap(e, p); }
  function line(ctx, x0, y0, x1, y1) { // Schatten-Seil mit weisser Kontur
    var n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3)), i, x, y;
    for (i = 0; i <= n; i++) { x = Math.round(x0 + (x1 - x0) * i / n); y = Math.round(y0 + (y1 - y0) * i / n); ctx.fillStyle = G.C.WHITE; ctx.fillRect(x - 3, y - 3, 6, 6); }
    for (i = 0; i <= n; i++) { x = Math.round(x0 + (x1 - x0) * i / n); y = Math.round(y0 + (y1 - y0) * i / n); ctx.fillStyle = G.C.BG; ctx.fillRect(x - 2, y - 2, 4, 4); }
  }

  // ---- Glutschale ----
  function bowl(col, boss) {
    return {
      x: col * T, y: FLOOR - 8, w: 8, h: 8, lit: false, tongue: null, bowl: true, t: 0,
      get light() { return this.lit && boss.st !== 'swallow' && boss.st !== 'dying' ? 26 : 0; },
      ignite: function () {
        this.lit = true; G.sfx('lantern');
        G.fx.burst(this.x + 4, this.y, G.C.GLUT, 10, 1.6); G.fx.burst(this.x + 4, this.y, G.C.WHITE, 4, 1);
      },
      update: function () {
        this.t++;
        var p = P();
        if (!this.lit && p && !p.dead && p.hitTest(this)) this.ignite();
      },
      draw: function (ctx) {
        var x = this.x, y = this.y, fl = boss.st === 'tele' && boss.next === 'swallow' && ((G.time >> 2) & 1);
        ctx.fillStyle = G.C.DARK; ctx.fillRect(x + 1, y + 6, 6, 2); ctx.fillRect(x, y + 4, 8, 2);
        ctx.fillStyle = G.C.WHITE; ctx.fillRect(x, y + 4, 8, 1);
        if (this.lit && !fl) G.drawSprite(ctx, flameS[(G.time >> 3) & 1], x + 1, y - 1 - ((G.time >> 4) & 1));
        else if (!this.lit && ((G.time >> 4) & 1)) { ctx.fillStyle = G.C.DARK; ctx.fillRect(x + 3, y + 1, 2, 2); }
      }
    };
  }

  // ---- Schattenzunge: faehrt zur Schale (GO Frames), Hieb darauf wehrt ab ----
  function tongue(boss, b) {
    return {
      x: boss.x + 18, y: boss.y + 28, w: 12, h: 12, tm: 0, tongue: true, light: 0,
      tx: b.x + 4, ty: b.y + 2, sx: 0, sy: 0,
      update: function () {
        var p = P(), k;
        this.sx = boss.x + BW / 2; this.sy = boss.y + 30;
        if (boss.st === 'dying' || boss.hp <= 0) { b.tongue = null; this.dead = true; return; }
        this.tm++;
        k = Math.min(1, this.tm / GO); k = k * k * (3 - 2 * k);
        this.x = this.sx + (this.tx - this.sx) * k - 6; this.y = this.sy + (this.ty - this.sy) * k - 6;
        if (p && !p.dead) {
          if (p.hitTest(this)) { // abgewehrt
            G.sfx('kill'); G.fx.burst(this.x + 6, this.y + 6, G.C.WHITE, 12, 1.8); G.cam.shake = Math.max(G.cam.shake, 6);
            b.tongue = null; this.dead = true; return;
          }
        }
        if (this.tm > GO + 14) { // geloescht
          if (b.lit) { b.lit = false; G.sfx('hurt'); G.fx.burst(b.x + 4, b.y, G.C.DARK, 12, 1.4); G.fx.burst(b.x + 4, b.y, G.C.WHITE, 5, 1); }
          b.tongue = null; this.dead = true;
        }
      },
      draw: function (ctx) {
        var x = Math.round(this.x), y = Math.round(this.y);
        line(ctx, Math.round(this.sx), Math.round(this.sy), x + 6, y + 6);
        ctx.fillStyle = G.C.WHITE; ctx.fillRect(x - 1, y - 1, 14, 14);
        ctx.fillStyle = G.C.BG; ctx.fillRect(x, y, 12, 12);
        if (this.tm < GO ? (G.time >> 2) & 1 : (G.time >> 1) & 1) { ctx.fillStyle = G.C.WHITE; ctx.fillRect(x + 3, y + 4, 2, 2); ctx.fillRect(x + 7, y + 4, 2, 2); }
      }
    };
  }

  // ---- Schattenhand aus dem Boden (Vorwarnung = delay) ----
  function hand(x, delay) {
    return {
      x: x - 5, y: FLOOR, w: 10, h: 0, delay: delay, t: 0, zatk: true, light: 0,
      update: function () {
        if (this.delay > 0) { this.delay--; return; }
        this.t++;
        var t = this.t; this.h = t < 8 ? t * 3 : t < 32 ? 24 : Math.max(0, 24 - (t - 32) * 3);
        this.y = FLOOR - this.h;
        if (t > 40) { this.dead = true; return; }
        if (this.h > 6 && near(this)) { var p = P(); if (p.hurt(this.x + 5)) G.fx.burst(this.x + 5, this.y + 4, G.C.WHITE, 6, 1.2); }
        if (t === 1) { G.sfx('crumble'); G.cam.shake = Math.max(G.cam.shake, 4); G.fx.burst(this.x + 5, FLOOR - 1, G.C.WHITE, 5, 1.2); }
      },
      draw: function (ctx) {
        var x = Math.round(this.x);
        if (this.delay > 0) { // Warnung am Boden
          if (this.delay > 14 || ((G.time >> 1) & 1)) { ctx.fillStyle = G.C.GLUT; ctx.fillRect(x - 1, FLOOR - 1, 12, 1); ctx.fillStyle = G.C.WHITE; ctx.fillRect(x + 3, FLOOR - 2, 4, 1); }
          return;
        }
        if (this.h <= 0) return;
        ctx.fillStyle = G.C.WHITE; ctx.fillRect(x - 1, this.y - 1, 12, this.h + 1);
        ctx.fillStyle = G.C.BG; ctx.fillRect(x, this.y, 10, this.h);
        ctx.fillRect(x, this.y - 3, 2, 3); ctx.fillRect(x + 4, this.y - 4, 2, 4); ctx.fillRect(x + 8, this.y - 3, 2, 3);
        ctx.fillStyle = G.C.WHITE; ctx.fillRect(x, this.y - 4, 2, 1); ctx.fillRect(x + 4, this.y - 5, 2, 1); ctx.fillRect(x + 8, this.y - 4, 2, 1);
      }
    };
  }

  // ---- Dunkelwelle: Wand WH hoch; ueberspringen oder per Dash durchqueren ----
  function wave(dir, delay) {
    return {
      x: dir > 0 ? MINX - 6 : MAXX, y: FLOOR - WH, w: 6, h: WH, dir: dir, delay: delay, zatk: true, light: 0,
      update: function () {
        if (this.delay > 0) { this.delay--; return; }
        this.x += this.dir * 1.7;
        if (this.x < MINX - 10 || this.x > MAXX + 4) { this.dead = true; return; }
        var p = P();
        if (p && !p.dead && !(p.dashT > 0) && G.overlap(p, this)) p.hurt(this.x + 3);
      },
      draw: function (ctx) {
        var x = Math.round(this.x), y = this.y, i, ex = this.dir > 0 ? 5 : 0;
        if (this.delay > 0) { // Warnung am Rand
          if (this.delay > 14 || ((G.time >> 1) & 1)) { var wx = this.dir > 0 ? MINX : MAXX - 2; ctx.fillStyle = G.C.GLUT; for (i = 0; i < WH; i += 2) ctx.fillRect(wx, y + i, 2, 1); }
          return;
        }
        ctx.fillStyle = G.C.BG; ctx.fillRect(x, y, 6, WH);
        ctx.fillStyle = G.C.WHITE; ctx.fillRect(x + ex, y, 1, WH);
        for (i = 0; i < WH; i += 2) { var tx = this.dir > 0 ? x - 1 - ((i >> 1) & 3) : x + 6 + ((i >> 1) & 3); ctx.fillRect(tx, y + i + (G.time & 1), 1, 1); }
        ctx.fillRect(x, y - 1, 6, 1);
      }
    };
  }

  G.entityTypes['z'] = function (x, y) {
    var zb = {
      x: x + 4 - BW / 2, y: HOV, w: BW, h: BH, title: 'DER ERLÖSCHER', maxhp: MAXHP, hp: MAXHP, zboss: true,
      st: 'sleep', tm: 0, tt: 1, next: '', pi: 0, ph: 1, t: 0, flash: 0, snuffT: 300, shx: 0, bowls: [], core: { x: 0, y: 0, w: 16, h: 14 },
      get light() { return this.vuln() ? 16 : 0; },
      lit: function () { var n = 0; this.bowls.forEach(function (b) { if (b.lit) n++; }); return n; },
      active: function () { return this.st !== 'sleep' && this.st !== 'intro' && this.st !== 'dying' && this.st !== 'roar'; },
      vuln: function () { return this.active() && this.lit() >= 3; },
      cx: function () { return this.x + BW / 2; },
      clear: function () { G.entities.list.forEach(function (e) { if (e.zatk) e.dead = true; }); },
      start: function () {
        var i, self = this;
        this.st = 'intro'; this.tm = 110; G.cam.lock = true; G.cam.lockX = 32 * T; G.cam.shake = 40;
        for (var gy = GATE_Y0; gy <= GATE_Y1; gy++) G.world.setTile(GATE_X, gy, 1);
        G.fx.burst(GATE_X * T + 4, (GATE_Y0 + 2) * T, G.C.WHITE, 14, 1.2); G.sfx('exit');
        BOWLS.forEach(function (c) { var b = bowl(c, self); self.bowls.push(b); G.entities.add(b); });
        if (G.music) G.music.play('boss');
      },
      damage: function (n) {
        if (!this.vuln()) return;
        this.hp -= n; this.flash = 8; G.sfx('hit');
        G.fx.burst(this.cx(), this.y + 28, G.C.GLUT, 10, 1.8); G.fx.burst(this.cx(), this.y + 28, G.C.WHITE, 6, 1.4);
        if (this.hp <= 0) return this.die();
        var np = this.hp <= 7 ? 3 : this.hp <= 14 ? 2 : 1;
        if (np > this.ph) { this.ph = np; this.pi = 0; this.st = 'roar'; this.tm = 60; G.cam.shake = 40; G.sfx('hurt'); this.clear(); }
      },
      die: function () { this.hp = 0; this.st = 'dying'; this.tm = DYING; G.freeze = 30; G.cam.shake = 200; this.clear(); },
      snuff: function (n) { // Zunge(n) zu brennenden Schalen schicken
        var c = this.bowls.filter(function (b) { return b.lit && !b.tongue; }), i, b;
        for (i = 0; i < n && c.length; i++) {
          b = c.splice((Math.random() * c.length) | 0, 1)[0];
          b.tongue = tongue(this, b); G.entities.add(b.tongue);
        }
        if (n) G.sfx('select');
      },
      update: function () {
        var p = P(), dx, hov, i;
        this.t++; this.shx = 0;
        if (this.flash > 0) this.flash--;
        if (this.st === 'sleep') { if (p && !p.dead && p.x > 34 * T) this.start(); return; }
        this.tm--;
        if (G.light) G.light.dim = G.approach(G.light.dim || 0, this.st === 'swallow' ? 1 : 0, 0.05);
        hov = (this.vuln() ? HOVV : HOV) + Math.sin(this.t * 0.04) * 4;
        // Schattenzunge zum Loeschen (regelmaessig)
        if (this.active() && --this.snuffT <= 0) {
          this.snuffT = (this.ph === 1 ? 360 : this.ph === 2 ? 280 : 220) + ((Math.random() * 40) | 0);
          if (this.bowls.filter(function (b) { return b.tongue; }).length < (this.ph === 3 ? 2 : 1)) this.snuff(1);
        }
        switch (this.st) {
          case 'intro':
            G.cam.shake = Math.max(G.cam.shake, this.tm > 50 ? 4 : 0);
            if (this.tm <= 0) { this.st = 'idle'; this.tm = 60; }
            break;
          case 'idle':
            this.follow(p); this.y = G.approach(this.y, hov, 0.5);
            if (this.tm <= 0 && p && !p.dead) this.pick();
            break;
          case 'tele':
            this.shx = (this.t & 2) ? 1 : -1; this.y = G.approach(this.y, hov, 0.5);
            if (this.tm <= 0) this.begin();
            break;
          case 'atk': case 'swallow':
            this.follow(p, 0.5); this.y = G.approach(this.y, hov, 0.5);
            if (this.st === 'swallow' && this.tm % 40 === 10 && p && !p.dead) G.entities.add(hand(p.x + 3, 30));
            if (this.tm <= 0) { this.st = 'idle'; this.tm = this.ph === 1 ? 70 : this.ph === 2 ? 50 : 36; }
            break;
          case 'roar':
            this.shx = (this.t & 2) ? 2 : -2; this.y = G.approach(this.y, hov, 0.5);
            if (this.tm <= 0) { this.st = 'idle'; this.tm = 40; }
            break;
          case 'dying':
            this.shx = (this.t & 2) ? 2 : -2; G.cam.shake = Math.max(G.cam.shake, 6);
            if (this.t % 3 === 0) {
              G.fx.burst(this.x + G.rnd(0, BW), this.y + G.rnd(0, BH), G.rnd(0, 1) < 0.5 ? G.C.WHITE : G.C.GLUT, 6, 2);
              if (this.t % 9 === 0) G.sfx('kill');
            }
            if (this.tm === 40) B.flashT = 40;
            if (this.tm <= 0) return this.finish();
            return;
        }
        this.core.x = this.x + 16; this.core.y = this.y + 22;
        if (p && !p.dead) this.hits(p);
      },
      follow: function (p, m) {
        if (!p || p.dead) return;
        var d = p.x + 3 - this.cx(), sp = (this.ph === 1 ? 0.35 : this.ph === 2 ? 0.5 : 0.7) * (m === undefined ? 1 : m);
        if (Math.abs(d) > 6) this.x = G.clamp(this.x + G.clamp(d, -sp, sp), MINX - 6, MAXX - BW + 6);
      },
      pick: function () {
        var q = SEQ[this.ph - 1], n = q[this.pi++ % q.length], p = P(), i, cnt, px, side;
        this.next = n; this.st = 'tele';
        this.tt = this.tm = n === 'swallow' ? 40 : this.ph === 1 ? 38 : this.ph === 2 ? 34 : 30;
        if (n === 'hands') {
          cnt = this.ph === 1 ? 3 : 5; px = p.x + 3;
          for (i = 0; i < cnt; i++) G.entities.add(hand(G.clamp(px + (i ? ((i & 1) ? 1 : -1) * Math.ceil(i / 2) * 22 + G.rnd(-3, 3) : 0), MINX + 8, MAXX - 8), this.tt + i * 10));
        } else if (n === 'wave') {
          side = p.x + 3 < (MINX + MAXX) / 2 ? -1 : 1; // Start auf der Gegenseite des Spielers
          G.entities.add(wave(-side, this.tt));
          if (this.ph === 3) G.entities.add(wave(side, this.tt + 80));
        } else if (n === 'snuff2') this.snuff(2);
      },
      begin: function () {
        var n = this.next;
        G.sfx('select');
        if (n === 'hands') { this.st = 'atk'; this.tm = (this.ph === 1 ? 3 : 5) * 10 + 45; }
        else if (n === 'wave') { this.st = 'atk'; this.tm = this.ph === 3 ? 230 : 150; }
        else if (n === 'swallow') { this.st = 'swallow'; this.tm = 120; G.cam.shake = Math.max(G.cam.shake, 8); }
        else { this.st = 'atk'; this.tm = 50; }
      },
      hits: function (p) {
        var vul = this.vuln(), db, bb;
        if (vul && p.hitTest(this.core)) { this.damage(1); return; }
        if (vul && p.dashT > 0 && p.abilities.breaker) { // Kristallbrecher-Dash
          db = { x: this.x + 6, y: this.y + 20, w: BW - 12, h: BH - 20 + 24 };
          if (G.overlap(p, db) && p.dashHit && p.dashHit.indexOf(this) < 0) { p.dashHit.push(this); this.damage(1); }
          return;
        }
        if (!vul) { // Schatten: Treffer gehen durch, Beruehrung schadet
          bb = { x: this.x + 8, y: this.y + 6, w: BW - 16, h: BH - 12 };
          if (G.overlap(p, bb)) p.hurt(this.cx());
        }
      },
      finish: function () {
        var cx = this.cx(), cy = this.y + 24;
        G.fx.burst(cx, cy, G.C.WHITE, 60, 3); G.fx.burst(cx, cy, G.C.GLUT, 40, 2.5);
        G.cam.lock = false; if (G.light) G.light.dim = 0;
        this.dead = true; this.clear();
        if (G.ending) G.ending.start();
      },
      draw: function (ctx) {
        var warn = (this.st === 'tele' || this.st === 'roar') && ((G.time / 3 | 0) & 1);
        var gx = Math.round(this.x) + this.shx, gy = Math.round(this.y), f = (G.time >> 4) & 1, spr = ((this.flash & 2) || warn ? bHit : bS)[f];
        var p = P(), look = p ? (p.x + 3 > this.cx() ? 1 : -1) : 0, i, ey = gy + 13, ex = 0;
        if (this.st === 'dying') { // Zerfall: Zeilen fallen weg
          var dis = 1 - this.tm / DYING, y;
          for (y = 0; y < BH; y++) if (((y * 7 + (this.t >> 2) * 13) % 10) >= dis * 10 || (y & 1) === 0 && dis < 0.5)
            ctx.drawImage(spr.r, 0, y, BW, 1, gx + (((y * 5 + this.t) & 3) - 1) * (dis > 0.4 ? 2 : 0), gy + y, BW, 1);
        } else G.drawSprite(ctx, spr, gx, gy);
        if (this.st === 'dying' && this.tm < 40 && ((G.time >> 1) & 1)) { ctx.fillStyle = G.C.WHITE; ctx.fillRect(gx, gy, BW, BH); return; }
        // Augen: zwei weisse Punkte
        ctx.fillStyle = G.C.WHITE;
        var big = this.st === 'tele' || this.st === 'roar' ? 3 : 2;
        if (this.st !== 'sleep') { ctx.fillRect(gx + 14 + look, ey, big, big); ctx.fillRect(gx + 31 + look, ey, big, big); }
        // Kern
        if (this.vuln()) {
          var pul = (G.time >> 2) & 1, c = this.core;
          ctx.fillStyle = pul ? G.C.WHITE : G.C.GLUT; ctx.fillRect(gx + 16, gy + 22, 16, 14);
          ctx.fillStyle = G.C.GLUT; ctx.fillRect(gx + 18, gy + 24, 12, 10);
          ctx.fillStyle = G.C.WHITE; ctx.fillRect(gx + 22, gy + 27, 4, 4);
        } else if (this.active() && this.lit() === 2 && ((G.time >> 3) & 1)) {
          ctx.fillStyle = G.C.DARK; for (i = 0; i < 14; i += 2) ctx.fillRect(gx + 18 + i, gy + 27 + (i & 2), 1, 1);
        }
      }
    };
    B.e = zb;
    return zb;
  };

  // Debug: Backspace oder '-' = Boss -5 HP, alle Schalen brennen
  addEventListener('keydown', function (ev) {
    if (ev.repeat || (ev.code !== 'Backspace' && ev.code !== 'Minus' && ev.code !== 'NumpadSubtract')) return;
    var e = B.e;
    if (e && e.zboss && G.entities.list.indexOf(e) >= 0 && e.active()) {
      e.bowls.forEach(function (b) { if (!b.lit) b.ignite(); });
      e.damage(5);
    }
  });
})();
