'use strict';
// Boss 3: DER AMBOSSGOLEM (Entity 'Y', Level 12). Arena wie Boss 2: Tor Spalte 32, Arena Spalten 33-62, Boden Zeile 15.
// Verwundbar: Kern auf dem Kopf per Abwaertshieb/Pogo; nach Hammerschlag (Betaeubung) auch Seitenhiebe am Kopf.
(function () {
  var T = G.T, S = G.sprite, P = function () { return G.player; };
  var GATE_X = 32, GATE_Y0 = 10, GATE_Y1 = 14, MINX = 33 * T, MAXX = 63 * T, FLOOR = 15 * T;
  var GW = 32, GH = 40, HEADH = 14, MAXHP = 16;

  // ---- Sprite (prozedural) ----
  function golemRows() {
    var g = [], x, y;
    function ins(px, py) {
      if (py < 0 || py >= GH || px < 0 || px >= GW) return false;
      if (py < 2) return px >= 12 + (py ? 0 : 1) && px <= 19 - (py ? 0 : 1);   // Kern-Kamm
      if (py < 14) return px >= 9 && px <= 22;                                   // Kopf
      if (py < 20) return px >= 2 && px <= 29;                                   // Schultern
      if (py < 31) return px >= 5 && px <= 26;                                   // Rumpf
      return (px >= 6 && px <= 13) || (px >= 18 && px <= 25);                    // Beine
    }
    for (y = 0; y < GH; y++) {
      var r = '';
      for (x = 0; x < GW; x++) {
        if (!ins(x, y)) { r += '.'; continue; }
        var c;
        if (y < 2) c = 'o';
        else if (!ins(x - 1, y) || !ins(x + 1, y) || !ins(x, y - 1) || !ins(x, y + 1)) c = 'w';
        else if (y >= 7 && y <= 8 && x >= 12 && x <= 19) c = 'o';                 // gluehender Schlitz
        else if (y >= 23 && y <= 24 && x >= 13 && x <= 18) c = 'o';               // Brust-Glut
        else if ((x * 5 + y * 3) % 11 === 0) c = 'd';
        else c = 'k';
        r += c;
      }
      g.push(r);
    }
    return g;
  }
  var tint = function (rows) { return rows.map(function (r) { return r.replace(/w/g, 'o'); }); };
  var gr = golemRows(), golemS = S(gr), golemHit = S(tint(gr));
  var ballS = S(['.w.', 'wow', '.w.']);
  var heart = [S(['.oo..oo.', 'owwooooo', 'oowooooo', 'oooooooo', '.oooooo.', '..oooo..', '...oo...']),
    S(['.oo..oo.', 'oooooooo', 'oooooooo', 'oooooooo', '.oooooo.', '..oooo..', '...oo...'])];
  var B = G.boss;

  function near(e) { var p = P(); return p && !p.dead && G.overlap(e, p); }

  // ---- Schockwelle ----
  function wave(x, dir) {
    return {
      x: x, y: FLOOR - 8, w: 6, h: 8, dir: dir, wave: true, light: 6,
      update: function () {
        this.x += this.dir * 2;
        if (this.x < MINX - 2 || this.x > MAXX - 4) { this.dead = true; return; }
        if (near(this)) P().hurt(this.x + 3);
      },
      draw: function (ctx) {
        var x = Math.round(this.x), hs = [3, 6, 8, 6, 3, 2], i;
        for (i = 0; i < 6; i++) {
          ctx.fillStyle = G.C.GLUT; ctx.fillRect(x + i, FLOOR - hs[i], 1, hs[i]);
          ctx.fillStyle = G.C.WHITE; ctx.fillRect(x + i, FLOOR - hs[i], 1, 1);
        }
      }
    };
  }

  // ---- Gluehender Bodenstreifen: Warnung -> heiss -> weg ----
  function strip(c0, c1) {
    return {
      x: c0 * T, y: FLOOR - 3, w: (c1 - c0 + 1) * T, h: 3, t: 0, strip: true,
      update: function () {
        this.t++;
        if (this.t > 165) { this.dead = true; return; }
        if (this.t > 40 && this.t <= 160 && near(this)) P().hurt(this.x + this.w / 2);
      },
      draw: function (ctx) {
        var x = Math.round(this.x), i;
        if (this.t <= 40) { // Aufglimmen, blinkt schneller
          if (this.t > 28 && !((this.t >> 1) & 1)) return;
          ctx.fillStyle = G.C.GLUT;
          for (i = 0; i < this.w; i += 2) ctx.fillRect(x + i + (this.t >> 3 & 1), FLOOR - 1, 1, 1);
          if (this.t > 20) ctx.fillRect(x, FLOOR - 2, this.w, 1);
        } else if (this.t <= 160) {
          ctx.fillStyle = G.C.GLUT; ctx.fillRect(x, FLOOR - 3, this.w, 3);
          ctx.fillStyle = G.C.WHITE;
          for (i = 0; i < this.w; i += 5) ctx.fillRect(x + ((i + (G.time >> 2) * 3) % this.w), FLOOR - 4 - ((i >> 2) & 1), 1, 1);
          if (this.t > 150) { ctx.fillStyle = G.C.BG; ctx.fillRect(x, FLOOR - 3, this.w, 1); }
        } else { ctx.fillStyle = G.C.DARK; ctx.fillRect(x, FLOOR - 1, this.w, 1); }
      }
    };
  }

  // ---- Glutkugel (zerschlagbar) ----
  function ball(x, y, vx, vy) {
    return {
      x: x, y: y, w: 5, h: 5, vx: vx, vy: vy, ball: true, light: 6,
      pop: function () { this.dead = true; G.fx.burst(this.x + 2, this.y + 2, G.C.GLUT, 6, 1); },
      update: function () {
        this.x += this.vx; this.vy += 0.06; this.y += this.vy;
        if (this.y + 5 > FLOOR || G.world.solidAt(this.x + 2, this.y + 2) || this.x < MINX - 6 || this.x > MAXX + 2) return this.pop();
        var p = P();
        if (p && !p.dead && p.hitTest(this)) return this.pop();
        if (near(this) && p.hurt(this.x + 2)) this.pop();
      },
      draw: function (ctx) {
        G.drawSprite(ctx, ballS, Math.round(this.x), Math.round(this.y));
        if ((G.time >> 2) & 1) { ctx.fillStyle = G.C.GLUT; ctx.fillRect(Math.round(this.x - this.vx * 2) + 2, Math.round(this.y - this.vy * 2) + 2, 1, 1); }
      }
    };
  }

  // ---- Relikt DRITTES GLUTHERZ ----
  function relic(x, y) {
    return {
      x: x, y: y, w: 8, h: 8, light: 20, vy: 0, t: 0,
      update: function () {
        this.t++; this.vy = Math.min(this.vy + 0.1, 2);
        if (G.world.moveY(this, this.vy)) this.vy = 0;
        if (!near(this)) return;
        var p = P(); p.abilities.glutherz3 = true; p.abilities.boss3 = true;
        p.maxGlut = 7; p.glut = 7; this.dead = true; if (G.save) G.save.write();
        G.sfx('relic'); G.fx.burst(this.x + 4, this.y + 4, G.C.GLUT, 24, 2.5); G.fx.burst(this.x + 4, this.y + 4, G.C.WHITE, 10, 1.5);
        G.freeze = Math.max(G.freeze, 20); G.cam.shake = 12;
        if (G.hud && G.hud.show) G.hud.show('DRITTES GLUTHERZ - MAX GLUT 7');
      },
      draw: function (ctx) { G.drawSprite(ctx, heart[(G.time >> 4) & 1], this.x, this.y + ((G.time >> 5) & 1)); }
    };
  }

  function openExit() { G.entities.list.forEach(function (e) { if (e.off) e.off = false; }); }
  function gate(v) { for (var y = GATE_Y0; y <= GATE_Y1; y++) G.world.setTile(GATE_X, y, v); }
  function line(ctx, x0, y0, x1, y1) {
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), i;
    for (i = 0; i <= n; i += 2) ctx.fillRect(Math.round(x0 + (x1 - x0) * i / (n || 1)), Math.round(y0 + (y1 - y0) * i / (n || 1)), 2, 2);
  }

  var SEQ1 = ['slam', 'glow', 'throw', 'slam', 'glow', 'throw'], SEQ2 = ['slam', 'glow', 'throw', 'slam', 'glow'];

  G.entityTypes['Y'] = function (x, y) {
    var pl = P();
    if (pl && pl.abilities.boss3) { // schon besiegt: kein Boss, Tor offen
      if (!pl.abilities.glutherz3) return relic(x + 2, y);
      return { x: x, y: y, w: 0, h: 0, update: function () { this.dead = true; }, draw: function () {} };
    }
    var gx = x + 4 - GW / 2;
    var k = {
      x: gx, y: FLOOR - GH, w: GW, h: GH, title: 'DER AMBOSSGOLEM', maxhp: MAXHP, hp: MAXHP, golem: true,
      st: 'sleep', tm: 0, tt: 1, flash: 0, t: 0, p2: false, pi: 0, next: '', shx: 0, k: 0, f: -1, hm: 1,
      head: { x: gx + 4, y: FLOOR - GH, w: 24, h: HEADH },
      get light() { return this.st === 'sleep' ? 8 : 16; },
      cx: function () { return this.x + GW / 2; },
      vuln: function () { return this.st !== 'sleep' && this.st !== 'intro' && this.st !== 'dying' && this.st !== 'roar'; },
      damage: function (n) {
        if (!this.vuln()) return;
        this.hp -= n; this.flash = 8; G.sfx('hit');
        G.fx.burst(this.cx(), this.y + 2, G.C.WHITE, 8, 1.5);
        if (this.hp <= 0) return this.die();
        if (this.hp <= 8 && !this.p2) { // Phase 2: Bruellen + Beben
          this.p2 = true; this.pi = 0; this.st = 'roar'; this.tm = 60; this.hm = 1; G.cam.shake = 40; G.sfx('hurt');
          this.clear();
        }
      },
      clear: function () {
        G.entities.list.forEach(function (e) {
          if (e.ball) e.pop(); else if (e.wave || e.strip) e.dead = true;
        });
      },
      die: function () { this.st = 'dying'; this.tm = 110; this.hm = 1; G.freeze = 30; G.cam.shake = 100; this.clear(); },
      start: function () {
        this.st = 'intro'; this.tm = 100; G.cam.lock = true; G.cam.lockX = 32 * T; G.cam.shake = 30;
        gate(1); G.fx.burst(GATE_X * T + 4, (GATE_Y0 + 2) * T, G.C.WHITE, 14, 1.2); G.sfx('exit');
        if (G.music) G.music.play('boss');
      },
      update: function () {
        var p = P();
        this.t++; this.shx = 0;
        if (this.flash > 0) this.flash--;
        if (this.st === 'sleep') { if (p && !p.dead && p.x > 34 * T) this.start(); this.solid(p); return; }
        this.tm--;
        switch (this.st) {
          case 'intro':
            G.cam.shake = Math.max(G.cam.shake, this.tm > 50 ? 4 : 0);
            if (this.tm <= 0) { this.st = 'idle'; this.tm = 50; }
            break;
          case 'idle': // langsam auf den Spieler zu
            this.hm = 1;
            if (p && !p.dead) {
              this.f = p.x + 3 < this.cx() ? -1 : 1;
              if (Math.abs(p.x + 3 - this.cx()) > 14) this.walk(this.f * (this.p2 ? 0.55 : 0.35), p);
            }
            if (this.tm <= 0 && p && !p.dead) {
              var q = this.p2 ? SEQ2 : SEQ1;
              this.next = q[this.pi++ % q.length]; this.k = this.p2 && this.next === 'slam' ? 2 : 1;
              this.st = 'tele'; this.tt = this.tm = this.next === 'slam' ? (this.p2 ? 30 : 38) : this.next === 'glow' ? 34 : (this.p2 ? 30 : 36);
            }
            break;
          case 'tele': // Vorwarnung: Hammer hebt sich / Koerper bebt
            this.shx = (this.t & 2) ? 1 : -1;
            this.hm = this.next === 'slam' ? this.tm / this.tt : 0.5;
            if (this.tm <= 0) this.begin();
            break;
          case 'slamdown':
            this.hm = 1 - this.tm / 5;
            if (this.tm <= 0) this.slam();
            break;
          case 'stun': // Hammer steckt fest
            this.hm = 1;
            if (this.t % 14 === 0) G.fx.burst(this.cx(), this.y, G.C.GLUT, 2, 0.6);
            if (this.tm <= 0) { this.st = 'idle'; this.tm = 40; }
            break;
          case 'glow':
            this.hm = 1;
            if (this.tm <= 0) { this.st = 'idle'; this.tm = this.p2 ? 30 : 50; }
            break;
          case 'throw':
            this.hm = 0.4;
            if (this.k > 0 && this.tm % 13 === 0) this.toss(this.n - this.k, p);
            if (this.tm <= 0) { this.st = 'idle'; this.tm = this.p2 ? 30 : 50; }
            break;
          case 'roar':
            this.shx = (this.t & 2) ? 2 : -2;
            if (this.tm <= 0) { this.st = 'idle'; this.tm = 30; }
            break;
          case 'dying':
            this.shx = (this.t & 2) ? 2 : -2;
            if (this.t % 5 === 0) G.fx.burst(this.x + G.rnd(0, GW), this.y + G.rnd(0, GH), G.rnd(0, 1) < 0.5 ? G.C.WHITE : G.C.GLUT, 6, 1.6);
            if (this.tm <= 0) return this.finish();
            break;
        }
        this.head.x = this.x + 4; this.head.y = this.y;
        if (p && !p.dead) this.hits(p);
        this.solid(p);
      },
      walk: function (dx, p) {
        var ox = this.x;
        this.x = G.clamp(this.x + dx, MINX, MAXX - GW);
        if (G.overlap(this, p)) this.x = ox; // nie in den Spieler schieben
      },
      begin: function () {
        var n = this.next;
        if (n === 'slam') { this.st = 'slamdown'; this.tm = 5; }
        else if (n === 'glow') {
          this.st = 'glow'; this.tm = 40 + 125 + 6; G.cam.shake = 14; G.sfx('kill');
          var segs = this.p2 ? [[33, 34], [38, 57], [61, 62]] : Math.random() < 0.5 ? [[38, 57]] : [[33, 34], [38, 44], [51, 57], [61, 62]];
          segs.forEach(function (s) { G.entities.add(strip(s[0], s[1])); });
        } else { this.st = 'throw'; this.n = this.k = this.p2 ? 5 : 3; this.tm = this.n * 13 + 12; }
      },
      slam: function () { // Hammer trifft: Wellen nach links und rechts
        var hx = this.cx() + this.f * 22 - 3;
        G.cam.shake = Math.max(G.cam.shake, 10); G.sfx('kill'); G.freeze = Math.max(G.freeze, 2);
        G.fx.burst(hx + 3, FLOOR - 2, G.C.WHITE, 8, 1.4); G.fx.burst(hx + 3, FLOOR - 2, G.C.GLUT, 6, 1.1);
        G.entities.add(wave(hx, -1)); G.entities.add(wave(hx, 1));
        if (--this.k > 0) { this.st = 'tele'; this.tt = this.tm = 30; this.next = 'slam'; } // 2. Schlag (Phase 2)
        else { this.st = 'stun'; this.tm = 70; }
      },
      toss: function (i, p) {
        if (!p || p.dead) return;
        var sx = this.cx() - 2, sy = this.y - 2, t = 70 + i * 4, tx = p.x + 3 - 2 + (i ? G.rnd(-14, 14) : 0), ty = p.y + 3;
        G.entities.add(ball(sx, sy, (tx - sx) / t, (ty - sy) / t - 0.06 * t / 2));
        this.k--; G.sfx('select'); G.fx.burst(sx + 2, sy + 2, G.C.GLUT, 4, 1);
      },
      // Treffer: Kern per Abwaertshieb jederzeit; im Betaeubt-Zustand auch Seitenhiebe am Kopf. Sonst "klirr".
      hits: function (p) {
        if (this.st !== 'dying' && p.shotAt(this)) { // Glutwurf: nur im Betaeubt-Zustand
          if (this.vuln() && this.st === 'stun') this.damage(1); else G.sfx('crumble');
          return;
        }
        var b = p.attackBox();
        if (!b || this.st === 'dying') return;
        if (this.vuln() && (p.atkDown || this.st === 'stun') && G.overlap(b, this.head)) { if (p.hitTest(this.head)) this.damage(1); return; }
        if (G.overlap(b, this) && p.hits.indexOf(this) < 0) {
          p.hits.push(this); G.sfx('crumble'); G.freeze = Math.max(G.freeze, 2);
          var fx = p.face > 0 ? this.x : this.x + GW, fy = Math.max(b.y + 4, this.y + 2);
          G.fx.burst(fx, fy, G.C.WHITE, 6, 1.6); G.fx.burst(fx, fy, G.C.GLUT, 3, 1);
          if (!p.atkDown) p.vx = -p.face * 1.2;
        }
      },
      // Fester Koerper: blockt seitlich, von oben begehbar
      solid: function (p) {
        if (!p || p.dead || this.st === 'dying' || !G.overlap(p, this)) return;
        if (p.vy >= 0 && p.y + p.h <= this.y + 7) { p.y = this.y - p.h; p.vy = 0; p.ground = true; return; }
        if (p.x + p.w / 2 < this.x + GW / 2) p.x = this.x - p.w; else p.x = this.x + GW;
        p.vx = 0;
      },
      finish: function () {
        var cx = this.cx(), cy = this.y + 8;
        G.fx.burst(cx, cy, G.C.GLUT, 60, 3); G.fx.burst(cx, cy, G.C.WHITE, 30, 2.5);
        G.cam.shake = 30; B.flashT = 8; G.sfx('relic');
        G.cam.lock = false; gate(0);
        if (G.music) G.music.play('cave');
        var pl = P(); pl.abilities.boss3 = true; if (G.save) G.save.write();
        G.entities.add(relic(cx - 4, cy - 4)); openExit();
        this.dead = true;
      },
      draw: function (ctx) {
        var warn = (this.st === 'tele' || this.st === 'roar' || this.st === 'dying') && ((G.time / 3 | 0) & 1);
        var hit = (this.flash & 2) || warn, gx = Math.round(this.x), gy = Math.round(this.y), f = this.f, cx = gx + 16;
        var sx = cx + f * 13, sy = gy + 18, hm = G.clamp(this.hm, 0, 1);
        var hxc = sx + (cx + f * 22 - sx) * hm, hyc = (sy - 24) + (FLOOR - 4 - (sy - 24)) * hm;
        ctx.fillStyle = G.C.WHITE; line(ctx, sx, sy, hxc, hyc);
        G.drawSprite(ctx, hit ? golemHit : golemS, gx + this.shx, gy);
        ctx.fillStyle = G.C.WHITE; ctx.fillRect(Math.round(hxc) - 6, Math.round(hyc) - 4, 12, 8);
        ctx.fillStyle = hit ? G.C.WHITE : G.C.GLUT; ctx.fillRect(Math.round(hxc) - 4, Math.round(hyc) - 1, 8, 2);
        if (this.st === 'stun' && ((G.time >> 3) & 1)) { ctx.fillStyle = G.C.GLUT; ctx.fillRect(gx + 8, gy - 4, 1, 2); ctx.fillRect(gx + 23, gy - 3, 1, 2); }
      }
    };
    B.e = k;
    return k;
  };

  // Debug: Taste 8 = Boss -4 HP
  addEventListener('keydown', function (ev) {
    if (ev.repeat || ev.code !== 'Digit8') return;
    var e = B.e;
    if (e && e.golem && G.entities.list.indexOf(e) >= 0 && e.vuln()) e.damage(4);
  });
})();
