'use strict';
// Boss 1: DIE MOTTENMUTTER (Entity 'B'). Arena: Tor Spalte 32, Arena Spalten 33-62, Boden Zeile 15.
(function () {
  var T = G.T, S = G.sprite, P = function () { return G.player; };
  var GATE_X = 32, GATE_Y0 = 10, GATE_Y1 = 14, MINX = 33 * T, MAXX = 63 * T, FLOOR = 15 * T;
  var BW = 24, BH = 20; // Hitbox; Sprite 32x24 liegt bei (x-4, y-2)

  // ---- Sprites (prozedural: 3 Fluegelschlag-Frames) ----
  function mothRows(f) {
    var g = [], x, y, d;
    for (y = 0; y < 24; y++) g.push('................................'.split(''));
    function put(px, py, c) { if (px >= 0 && px < 32 && py >= 0 && py < 24) g[py][px] = c; }
    var tipY = [3, 10, 17][f];
    for (d = 1; d <= 14; d++) {
      var lead = Math.round(8 + (tipY - 8) * d / 14), trail = Math.round(17 + (tipY + 3 - 17) * d / 14);
      if (trail < lead) trail = lead;
      for (y = lead; y <= trail; y++) {
        var c = (y === lead || y === trail || d === 14) ? 'w' : ((d * 3 + y) % 7 === 0 ? 'd' : 'k');
        put(15 - d, y, c); put(16 + d, y, c);
      }
    }
    for (y = 6; y <= 21; y++) for (x = 14; x <= 17; x++) put(x, y, y % 3 === 0 ? 'k' : 'w'); // Koerper
    for (y = 3; y <= 6; y++) for (x = 13; x <= 18; x++) put(x, y, 'w');                       // Kopf
    put(14, 5, 'o'); put(17, 5, 'o'); put(14, 4, 'o'); put(17, 4, 'o');                       // Glut-Augen
    put(13, 2, 'w'); put(12, 1, 'w'); put(11, 0, 'w'); put(18, 2, 'w'); put(19, 1, 'w'); put(20, 0, 'w'); // Fuehler
    return g.map(function (r) { return r.join(''); });
  }
  var tint = function (rows) { return rows.map(function (r) { return r.replace(/w/g, 'o'); }); };
  var rows = [0, 1, 2].map(mothRows);
  var spr = rows.map(function (r) { return S(r); });
  var sprHit = rows.map(function (r) { return S(tint(r)); });
  var flakeS = S(['..w..', '.www.', 'wwdww', '.www.', '..w..']);
  var heart = [S(['.oo..oo.', 'owwooooo', 'oowooooo', 'oooooooo', '.oooooo.', '..oooo..', '...oo...']),
    S(['.oo..oo.', 'oooooooo', 'oooooooo', 'oooooooo', '.oooooo.', '..oooo..', '...oo...'])];
  var FRAME = [0, 1, 2, 1];

  var B = G.boss = { e: null, flashT: 0 };

  function near(e) { var p = P(); return p && !p.dead && G.overlap(e, p); }

  // ---- Staubflocke ----
  function flake(x, y, wait, vy) {
    return {
      x: x, y: y, w: 5, h: 5, wait: wait, vy: vy, light: 7, flake: true,
      pop: function () { this.dead = true; G.fx.burst(this.x + 2, this.y + 2, G.C.WHITE, 5, 1); },
      update: function () {
        if (this.wait > 0) { this.wait--; return; }
        this.y += this.vy;
        if (G.world.solidAt(this.x + 2, this.y + 5) || this.y > FLOOR) return this.pop();
        var p = P();
        if (p && !p.dead && p.hitTest(this)) return this.pop();
        if (near(this) && p.hurt(this.x + 2)) this.pop();
      },
      draw: function (ctx) { if (this.wait <= 0) G.drawSprite(ctx, flakeS, Math.round(this.x), Math.round(this.y)); }
    };
  }

  // ---- Relikt GLUTHERZ ----
  function relic(x, y) {
    return {
      x: x, y: y, w: 8, h: 8, light: 20, vy: 0, t: 0,
      update: function () {
        this.t++; this.vy = Math.min(this.vy + 0.1, 2);
        if (G.world.moveY(this, this.vy)) this.vy = 0;
        if (!near(this)) return;
        var p = P(); p.abilities.glutherz = true; p.abilities.boss1 = true;
        p.maxGlut = 5; p.glut = 5; this.dead = true; if (G.save) G.save.write();
        G.sfx('relic'); G.fx.burst(this.x + 4, this.y + 4, G.C.GLUT, 24, 2.5); G.fx.burst(this.x + 4, this.y + 4, G.C.WHITE, 10, 1.5);
        G.freeze = Math.max(G.freeze, 20); G.cam.shake = 12;
        if (G.hud && G.hud.show) G.hud.show('GLUTHERZ - MAX GLUT 5');
      },
      draw: function (ctx) { G.drawSprite(ctx, heart[(G.time >> 4) & 1], this.x, this.y + ((G.time >> 5) & 1)); }
    };
  }

  function openExit() {
    G.entities.list.forEach(function (e) { if (e.off) e.off = false; });
  }
  function gate(v) { for (var y = GATE_Y0; y <= GATE_Y1; y++) G.world.setTile(GATE_X, y, v); }

  // ---- Boss ----
  var P1 = ['dive', 'dust'], P2 = ['dive', 'steal', 'dust', 'dive', 'steal'];

  G.entityTypes['B'] = function (x, y) {
    var pl = P();
    if (pl && pl.abilities.boss1) { // schon besiegt: Tor offen, nur ggf. Relikt nachliefern
      if (!pl.abilities.glutherz) return relic(x + 12, y + 8);
      return { x: x, y: y, w: 0, h: 0, update: function () { this.dead = true; }, draw: function () {} };
    }
    var b = {
      x: x + 4, y: y + 2, w: BW, h: BH, hp: 14, st: 'sleep', tm: 0, flash: 0, t: 0, p2: false, pi: 0,
      next: '', hy: 18, aimX: 0, dx: 0, dy: 0, waves: 0, dimT: 0, slam: 0, shx: 0, shy: 0,
      get light() { return this.st === 'sleep' ? 12 : 22; },
      sp: function () { return this.p2 ? 1.35 : 1; },
      cx: function () { return this.x + this.w / 2; },
      ease: function (tx, ty, sx, sy) {
        this.x = G.clamp(this.x + G.clamp((tx - this.x) * 0.04, -sx, sx), MINX, MAXX - this.w);
        this.y += G.clamp((ty - this.y) * 0.07, -sy, sy);
      },
      vuln: function () { return this.st !== 'sleep' && this.st !== 'intro' && this.st !== 'dying'; },
      harm: function () { return this.st === 'hover' || this.st === 'tele' || this.st === 'dive' || this.st === 'dust' || this.st === 'steal'; },
      damage: function (n) {
        if (!this.vuln()) return;
        this.hp -= n; this.flash = 8; G.sfx('hit');
        G.fx.burst(this.cx(), this.y + 10, G.C.WHITE, 6, 1.5);
        if (this.hp <= 0) return this.die();
        if (this.hp <= 7 && !this.p2) { // Phase 2: Gebruell (Vorwarnung), danach schneller
          this.p2 = true; this.pi = 0; this.st = 'roar'; this.tm = 60; G.cam.shake = 24; G.sfx('hurt');
          G.entities.list.forEach(function (e) { if (e.flake) e.pop(); });
        }
      },
      die: function () {
        this.st = 'dying'; this.tm = 100; this.dimT = 0; G.freeze = 30; G.cam.shake = 100;
        G.entities.list.forEach(function (e) { if (e.flake) e.pop(); if (e.minion) { e.dead = true; G.fx.burst(e.x + 4, e.y + 4, G.C.GLUT, 8, 1.5); } });
      },
      start: function () {
        this.st = 'intro'; this.tm = 100; G.cam.lock = true; G.cam.lockX = 32 * T; G.cam.shake = 30;
        gate(1); G.fx.burst(GATE_X * T + 4, (GATE_Y0 + 2) * T, G.C.WHITE, 14, 1.2); G.sfx('exit');
        if (G.music) G.music.play('boss');
      },
      update: function () {
        var p = P(), s = this.sp(), i;
        this.t++; this.shx = this.shy = 0;
        if (this.flash > 0) this.flash--;
        if (this.dimT > 0) this.dimT--;
        if (G.light) G.light.dim = G.approach(G.light.dim || 0, this.dimT > 0 ? 1 : 0, 0.03);
        if (this.st === 'sleep') {
          this.y += Math.sin(this.t * 0.05) * 0.2;
          if (p && !p.dead && p.x > 34 * T) this.start();
          return;
        }
        this.tm--;
        switch (this.st) {
          case 'intro':
            if (this.tm > 50) G.cam.shake = Math.max(G.cam.shake, 4);
            if (this.tm <= 0) { this.st = 'hover'; this.tm = 50; }
            break;
          case 'hover': {
            var tx = G.clamp(p.x + 3 - this.w / 2, MINX, MAXX - this.w);
            this.ease(tx, 18 + Math.sin(this.t * 0.07) * 3, 1.1 * s, 1.5);
            if (this.tm <= 0 && this.y < 34 && !p.dead) {
              this.next = (this.p2 ? P2 : P1)[this.pi++ % (this.p2 ? P2 : P1).length];
              this.st = 'tele'; this.tm = this.p2 ? 32 : 40; this.hy = this.next === 'dust' ? 10 : 16;
            }
            break;
          }
          case 'tele': // Vorwarnung: Fluegel blitzen + Zittern, Dive zeigt Zielmarke am Boden
            this.shx = (this.t & 2) ? 1 : -1;
            if (this.next === 'dive' && this.tm > 14 && !p.dead) this.aimX = p.x + 3;
            if (this.next === 'steal') this.ease(this.x, 20, 0, 1);
            else this.ease(this.next === 'dive' ? this.x : (MINX + MAXX) / 2 - this.w / 2, this.hy, 1.2, 1);
            if (this.tm <= 0) this.begin();
            break;
          case 'dive':
            this.x = G.clamp(this.x + this.dx, MINX, MAXX - this.w); this.y += this.dy;
            if (this.y >= FLOOR - BH) {
              this.y = FLOOR - BH; this.st = 'stun'; this.tm = this.p2 ? 70 : 85;
              G.cam.shake = 10; G.sfx('kill');
              G.fx.burst(this.cx() - 8, FLOOR - 2, G.C.WHITE, 8, 1.4); G.fx.burst(this.cx() + 8, FLOOR - 2, G.C.WHITE, 8, 1.4);
            }
            break;
          case 'stun': // benommen: harmlos, hier draufhauen
            if (this.t % 20 === 0) G.fx.burst(this.cx(), this.y + 4, G.C.GLUT, 2, 0.6);
            if (this.tm <= 0) { this.st = 'hover'; this.tm = 25; }
            break;
          case 'dust':
            this.ease((MINX + MAXX) / 2 - this.w / 2 + Math.sin(this.t * 0.03) * 70, 10, 1.2, 1);
            if (this.tm <= 0) {
              if (this.waves > 0) {
                this.waves--; this.tm = this.p2 ? 55 : 70; this.rain();
              } else { this.st = 'hover'; this.tm = 40; }
            }
            break;
          case 'steal': // Lichtraub: Fluegelschlag, Licht schrumpft ~4 s, 2 Flatterer
            if (this.tm > 30) this.shy = (this.t & 2) ? 1 : -1;
            if (this.tm === 30) {
              this.dimT = 240; G.cam.shake = 14; G.sfx('hurt');
              G.fx.burst(this.cx(), this.y + 10, G.C.GLUT, 16, 2);
              var cnt = G.entities.find(function (e) { return e.minion; }).length;
              for (i = 0; i < 2 && cnt + i < 3; i++) {
                var f = G.entityTypes['F'](this.cx() + (i ? 26 : -34), this.y + 4);
                f.minion = true; f.cd = 20; G.entities.add(f);
              }
            }
            if (this.tm <= 0) { this.st = 'hover'; this.tm = 45; }
            break;
          case 'roar':
            this.shx = (this.t & 2) ? 1 : -1;
            if (this.tm <= 0) { this.st = 'hover'; this.tm = 30; }
            break;
          case 'dying':
            this.shx = (this.t & 2) ? 2 : -2;
            if (this.t % 5 === 0) G.fx.burst(this.x + G.rnd(0, this.w), this.y + G.rnd(0, this.h), G.rnd(0, 1) < 0.5 ? G.C.WHITE : G.C.GLUT, 6, 1.6);
            if (this.tm <= 0) return this.finish();
            return;
        }
        if (p && !p.dead && this.vuln() && p.hitTest(this)) this.damage(1);
        else if (this.harm() && near(this)) p.hurt(this.cx());
      },
      begin: function () {
        var n = this.next;
        if (n === 'dive') {
          var gx = G.clamp(this.aimX, MINX + 4, MAXX - 4), cx = this.cx(), cy = this.y + this.h / 2;
          var vx = gx - cx, vy = Math.max(30, FLOOR - this.h / 2 - cy), l = Math.hypot(vx, vy), spd = this.p2 ? 3.8 : 3.2;
          this.dx = vx / l * spd; this.dy = vy / l * spd; this.st = 'dive';
        } else if (n === 'dust') { this.st = 'dust'; this.waves = this.p2 ? 3 : 2; this.tm = 0; }
        else { this.st = 'steal'; this.tm = 50; }
      },
      rain: function () { // 8 Bahnen, eine Luecke (zufaellig), versetzter Fall
        var gap = (Math.random() * 8) | 0, lane = (MAXX - MINX - 16) / 7, vy = this.p2 ? 1.5 : 1.2;
        for (var i = 0; i < 8; i++) {
          if (i === gap || (!this.p2 && i === (gap + 4) % 8)) continue; // P1: 6 Flocken, P2: 7
          G.entities.add(flake(MINX + 8 + i * lane - 2, this.y + this.h - 4, (i * 5) % 12, vy));
        }
        G.fx.burst(this.cx(), this.y + this.h, G.C.WHITE, 8, 0.8);
      },
      finish: function () {
        var cx = this.cx(), cy = this.y + 10;
        G.fx.burst(cx, cy, G.C.GLUT, 60, 3); G.fx.burst(cx, cy, G.C.WHITE, 30, 2.5);
        G.cam.shake = 30; B.flashT = 8; G.sfx('relic');
        G.cam.lock = false; gate(0); if (G.light) G.light.dim = 0;
        if (G.music) G.music.play('cave');
        var pl = P(); pl.abilities.boss1 = true; if (G.save) G.save.write();
        G.entities.add(relic(cx - 4, cy - 4)); openExit();
        this.dead = true;
      },
      draw: function (ctx) {
        var f = this.st === 'stun' || this.st === 'dive' ? 2 : FRAME[(G.time >> (this.p2 ? 2 : 3)) & 3];
        var warn = (this.st === 'tele' || this.st === 'roar' || this.st === 'dying') && ((G.time / 3 | 0) & 1);
        var sx = Math.round(this.x) - 4 + this.shx, sy = Math.round(this.y) - 2 + this.shy;
        if (this.st === 'hover' || this.st === 'dust' || this.st === 'sleep') sy += (G.time >> 4) & 1;
        if (this.st === 'tele' && this.next === 'dive') { // Zielmarke am Boden (blinkt schneller beim Einrasten)
          if (this.tm > 14 || (G.time >> 1) & 1) {
            var mx = Math.round(G.clamp(this.aimX, MINX + 4, MAXX - 4));
            ctx.fillStyle = G.C.GLUT; ctx.fillRect(mx - 3, FLOOR - 4, 7, 1); ctx.fillRect(mx - 2, FLOOR - 3, 5, 1); ctx.fillRect(mx - 1, FLOOR - 2, 3, 1); ctx.fillRect(mx, FLOOR - 1, 1, 1);
          }
        }
        G.drawSprite(ctx, ((this.flash & 2) || warn ? sprHit : spr)[f], sx, sy);
      }
    };
    B.e = b;
    return b;
  };

  // ---- HUD: Name-Einblendung, Lebensleiste, Sieg-Blitz ----
  B.hud = function (ctx) {
    var e = B.e, H = G.hud;
    if (B.flashT > 0) { B.flashT--; ctx.fillStyle = (B.flashT & 2) ? G.C.WHITE : G.C.BG; ctx.fillRect(0, 0, G.W, G.H); }
    if (!e || G.entities.list.indexOf(e) < 0 || e.st === 'sleep') return;
    if (e.st === 'intro' && (e.tm > 20 || (e.tm >> 2) & 1)) H.center(ctx, e.title || 'DIE MOTTENMUTTER', 36, G.C.GLUT, 2);
    // oben mittig (unten liegen die Touch-Knoepfe); Platz fuer 8 Glut-Flammen links und Pause rechts
    var w = Math.max(60, Math.min(160, G.W - 2 * 84)), x = (G.W - w) >> 1, y = 5, n = Math.max(0, Math.round((w - 4) * e.hp / (e.maxhp || 14)));
    ctx.fillStyle = G.C.WHITE; ctx.fillRect(x, y, w, 6);
    ctx.fillStyle = G.C.BG; ctx.fillRect(x + 1, y + 1, w - 2, 4);
    ctx.fillStyle = G.C.GLUT; ctx.fillRect(x + 2, y + 2, n, 2);
  };

  // Debug: Taste 3 = Boss -5 HP
  addEventListener('keydown', function (ev) {
    if (ev.repeat || ev.code !== 'Digit3') return;
    var e = B.e;
    if (e && G.entities.list.indexOf(e) >= 0 && e.vuln()) e.damage(5);
  });
})();
