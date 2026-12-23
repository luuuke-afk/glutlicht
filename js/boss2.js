'use strict';
// Boss 2: DER SPORENKOENIG (Entity 'Q'). Arena wie Boss 1: Tor Spalte 32, Arena Spalten 33-62, Boden Zeile 15.
// Nur der Hut ist verwundbar (Abwaertshieb von oben). Stiel = fester Koerper, Seitenhiebe "klirr".
(function () {
  var T = G.T, S = G.sprite, P = function () { return G.player; };
  var GATE_X = 32, GATE_Y0 = 10, GATE_Y1 = 14, MINX = 33 * T, MAXX = 63 * T, FLOOR = 15 * T, TOP = T;
  var HW = 40, HH = 14, SW = 20, SH = 30, DROP = 22, MAXHP = 12;

  // ---- Sprites (prozedural) ----
  function hatRows() {
    var g = [], x, y;
    function half(yy) { var d = (13 - yy) / 14; return Math.round(20 * Math.sqrt(1 - d * d)); }
    function ins(px, py) { return py >= 0 && py < HH && Math.abs(px - 19.5) <= half(py); }
    for (y = 0; y < HH; y++) {
      var r = '';
      for (x = 0; x < HW; x++) {
        if (!ins(x, y)) { r += '.'; continue; }
        var edge = !ins(x - 1, y) || !ins(x + 1, y) || !ins(x, y - 1) || y === HH - 1;
        r += edge ? 'w' : ((x * 7 + y * 5) % 13 === 0 ? 'd' : 'k');
      }
      g.push(r);
    }
    return g;
  }
  function stemRows() {
    var g = [], x, y;
    for (y = 0; y < SH; y++) {
      var l = y > 24 ? 0 : y >= 20 ? 1 : 3, r = SW - 1 - l, s = '';
      for (x = 0; x < SW; x++) {
        var c = x < l || x > r ? '.' : (x === l || x === r) ? 'w' : 'k';
        if (c === 'k') {
          if ((y === 7 || y === 8) && ((x >= 5 && x <= 8) || (x >= 11 && x <= 14))) c = 'o';      // Glut-Augen
          else if (y === 6 && ((x >= 5 && x <= 8) || (x >= 11 && x <= 14)) ) c = 'w';              // Brauen
          else if (y === 16 && x >= 6 && x <= 13) c = 'w';                                          // Maul
          else if (y === 17 && x >= 6 && x <= 13 && (x & 1)) c = 'w';                               // Zaehne
          else if ((x * 5 + y * 3) % 17 === 0) c = 'd';
        }
        s += c;
      }
      g.push(s);
    }
    return g;
  }
  var tint = function (rows) { return rows.map(function (r) { return r.replace(/w/g, 'o'); }); };
  var hr = hatRows(), sr = stemRows();
  var hatS = S(hr), hatHit = S(tint(hr)), stemS = S(sr), stemHit = S(tint(sr));
  var sporeS = S(['.w.', 'wow', '.w.']);
  var heart = [S(['.oo..oo.', 'owwooooo', 'oowooooo', 'oooooooo', '.oooooo.', '..oooo..', '...oo...']),
    S(['.oo..oo.', 'oooooooo', 'oooooooo', 'oooooooo', '.oooooo.', '..oooo..', '...oo...'])];

  var B = G.boss;

  function near(e) { var p = P(); return p && !p.dead && G.overlap(e, p); }

  // ---- Spore ----
  function spore(x, wait, vy, king) {
    return {
      x: x, y: TOP, w: 5, h: 5, wait: wait, vy: vy, light: 6, spore: true,
      pop: function () { this.dead = true; G.fx.burst(this.x + 2, this.y + 2, G.C.WHITE, 5, 1); },
      update: function () {
        if (this.wait > 0) { this.wait--; return; }
        this.y += this.vy;
        if (G.world.solidAt(this.x + 2, this.y + 5) || this.y > FLOOR - 5) return this.pop();
        if (king.hatE && (G.overlap(this, king.hatE) || G.overlap(this, king.stemE))) return this.pop();
        var p = P();
        if (p && !p.dead && p.hitTest(this)) return this.pop();
        if (near(this) && p.hurt(this.x + 2)) this.pop();
      },
      draw: function (ctx) {
        if (this.wait > 0) { if (this.wait < 30 && (this.wait >> 2) & 1) { ctx.fillStyle = G.C.WHITE; ctx.fillRect(Math.round(this.x) + 2, TOP, 1, 2); } return; }
        G.drawSprite(ctx, sporeS, Math.round(this.x), Math.round(this.y));
      }
    };
  }

  // ---- Wurzel-Stachel: Glut-Riss (Warnung) -> Stachel 2 Kacheln hoch -> bleibt 40 Frames -> sinkt ----
  function root(x, wait) {
    return {
      x: x, y: FLOOR, w: 6, h: 0, wait: wait, t: 0, root: true, light: 8,
      update: function () {
        if (this.wait > 0) { this.wait--; if (this.wait === 0) { G.sfx('kill'); G.cam.shake = Math.max(G.cam.shake, 6); G.fx.burst(this.x + 3, FLOOR - 1, G.C.WHITE, 6, 1.2); } return; }
        this.t++;
        var th = this.t < 6 ? this.t * 3 : this.t < 46 ? 2 * T : 2 * T - (this.t - 46) * 3;
        if (this.t >= 52) { this.dead = true; return; }
        this.h = th; this.y = FLOOR - th;
        if (th >= 5 && near(this)) P().hurt(this.x + 3);
      },
      draw: function (ctx) {
        var x = Math.round(this.x), i;
        if (this.wait > 0) { // Glut-Risse am Boden, blinkt schneller kurz vor dem Ausbruch
          if (this.wait > 12 || (this.wait >> 1) & 1) {
            ctx.fillStyle = G.C.GLUT; ctx.fillRect(x - 2, FLOOR - 1, 10, 1); ctx.fillRect(x, FLOOR - 2, 1, 1); ctx.fillRect(x + 4, FLOOR - 2, 1, 1); ctx.fillRect(x + 2, FLOOR - 3, 1, 1);
          }
          return;
        }
        for (i = 0; i < this.h; i++) {
          var wd = this.h - i > 12 ? 2 : this.h - i > 6 ? 4 : 6;
          ctx.fillStyle = (i & 3) === 3 ? G.C.GLUT : G.C.WHITE;
          ctx.fillRect(x + ((6 - wd) >> 1), FLOOR - 1 - i, wd, 1);
        }
        if (this.h > 2) { ctx.fillStyle = G.C.GLUT; ctx.fillRect(x + 2, FLOOR - this.h, 2, 1); }
      }
    };
  }

  // ---- Relikt ZWEITES GLUTHERZ ----
  function relic(x, y) {
    return {
      x: x, y: y, w: 8, h: 8, light: 20, vy: 0, t: 0,
      update: function () {
        this.t++; this.vy = Math.min(this.vy + 0.1, 2);
        if (G.world.moveY(this, this.vy)) this.vy = 0;
        if (!near(this)) return;
        var p = P(); p.abilities.glutherz2 = true; p.abilities.boss2 = true;
        p.maxGlut = 6; p.glut = 6; this.dead = true; if (G.save) G.save.write();
        G.sfx('relic'); G.fx.burst(this.x + 4, this.y + 4, G.C.GLUT, 24, 2.5); G.fx.burst(this.x + 4, this.y + 4, G.C.WHITE, 10, 1.5);
        G.freeze = Math.max(G.freeze, 20); G.cam.shake = 12;
        if (G.hud && G.hud.show) G.hud.show('ZWEITES GLUTHERZ - MAX GLUT 6');
      },
      draw: function (ctx) { G.drawSprite(ctx, heart[(G.time >> 4) & 1], this.x, this.y + ((G.time >> 5) & 1)); }
    };
  }

  function openExit() { G.entities.list.forEach(function (e) { if (e.off) e.off = false; }); }
  function gate(v) { for (var y = GATE_Y0; y <= GATE_Y1; y++) G.world.setTile(GATE_X, y, v); }

  var SEQ1 = ['rain', 'roots', 'sink', 'rain', 'roots'], SEQ2 = ['call', 'roots', 'rain', 'sink', 'roots', 'rain'];

  G.entityTypes['Q'] = function (x, y) {
    var pl = P();
    if (pl && pl.abilities.boss2) { // schon besiegt: kein Boss, Tor offen
      if (!pl.abilities.glutherz2) return relic(x + 2, y);
      return { x: x, y: y, w: 0, h: 0, update: function () { this.dead = true; }, draw: function () {} };
    }
    var kx = x - 16, ky = y + T - HW - 4; // Sprite-Gesamthoehe 44: Stiel unten am Boden
    var k = {
      x: kx, y: ky, w: HW, h: 44, title: 'DER SPORENKÖNIG', maxhp: MAXHP, hp: MAXHP,
      st: 'sleep', tm: 0, flash: 0, t: 0, p2: false, pi: 0, next: '', drop: 0, shx: 0, k: 0, nroot: 0, rootAt: 0,
      hatE: { x: kx, y: ky, w: HW, h: HH }, stemE: { x: kx + 10, y: ky + 14, w: SW, h: SH },
      get light() { return this.st === 'sleep' ? 8 : 16; },
      cx: function () { return this.x + HW / 2; },
      vuln: function () { return this.st !== 'sleep' && this.st !== 'intro' && this.st !== 'dying' && this.st !== 'roar'; },
      damage: function (n) {
        if (!this.vuln()) return;
        this.hp -= n; this.flash = 8; G.sfx('hit');
        G.fx.burst(this.cx(), this.hatE.y + 4, G.C.WHITE, 8, 1.5);
        if (this.hp <= 0) return this.die();
        if (this.hp <= 6 && !this.p2) { // Phase 2: Bruellen + Beben, ruft 2 Huepfer
          this.p2 = true; this.pi = 0; this.st = 'roar'; this.tm = 70; this.k = 0; G.cam.shake = 40; G.sfx('hurt');
          this.clear(false);
        }
      },
      clear: function (burst) {
        G.entities.list.forEach(function (e) {
          if (e.spore) e.pop(); else if (e.root) e.dead = true;
          if (burst && e.minion) { e.dead = true; G.fx.burst(e.x + 4, e.y + 4, G.C.GLUT, 8, 1.5); }
        });
      },
      die: function () { this.st = 'dying'; this.tm = 110; G.freeze = 30; G.cam.shake = 100; this.drop = Math.min(this.drop, DROP); this.clear(true); },
      start: function () {
        this.st = 'intro'; this.tm = 100; G.cam.lock = true; G.cam.lockX = 32 * T; G.cam.shake = 30;
        gate(1); G.fx.burst(GATE_X * T + 4, (GATE_Y0 + 2) * T, G.C.WHITE, 14, 1.2); G.sfx('exit');
        if (G.music) G.music.play('boss');
      },
      summon: function () {
        var cnt = G.entities.find(function (e) { return e.minion && !e.dead; }).length, i, xs = [42 * T, 53 * T];
        for (i = 0; i < 2 && cnt + i < 2; i++) {
          var h = G.entityTypes['H'](xs[i], 14 * T);
          h.minion = true; h.jt = 40; G.entities.add(h); G.fx.burst(h.x + 4, h.y + 4, G.C.GLUT, 10, 1.5);
        }
      },
      update: function () {
        var p = P(), i;
        this.t++; this.shx = 0;
        if (this.flash > 0) this.flash--;
        if (this.st === 'sleep') { if (p && !p.dead && p.x > 34 * T) this.start(); this.solid(p); return; }
        this.tm--;
        switch (this.st) {
          case 'intro':
            G.cam.shake = Math.max(G.cam.shake, this.tm > 50 ? 4 : 0);
            if (this.tm <= 0) { this.st = 'idle'; this.tm = 50; }
            break;
          case 'idle':
            this.drop = G.approach(this.drop, 0, 1);
            if (this.tm <= 0 && p && !p.dead) {
              var q = this.p2 ? SEQ2 : SEQ1;
              this.next = q[this.pi++ % q.length]; this.k = 0;
              if (this.next === 'roots') { this.st = 'roots'; this.nroot = this.p2 ? 5 : 4; this.tm = (this.nroot - 1) * this.sp() + 30 + 56; }
              else { this.st = 'tele'; this.tm = this.next === 'sink' ? 40 : this.next === 'rain' ? 36 : 34; }
            }
            break;
          case 'tele': // Vorwarnung: Hut bebt / Augen blitzen
            this.shx = (this.t & 2) ? 1 : -1;
            if (this.tm <= 0) this.begin();
            break;
          case 'rain': // Sporen fallen; kurze Nachlaufzeit
            if (this.tm <= 0) { this.st = 'idle'; this.tm = this.p2 ? 30 : 50; }
            break;
          case 'roots': // Stellen leuchten nacheinander auf (Spielerposition), dann Ausbruch gemeinsam
            if (this.k < this.nroot && (this.t % this.sp()) === 0 && p && !p.dead) {
              this.addRoot(p.x + 3, (this.nroot - 1 - this.k) * this.sp() + 30); this.k++;
            }
            if (this.tm <= 0) { this.st = 'idle'; this.tm = this.p2 ? 30 : 50; }
            break;
          case 'sink': // Strafzeit: Hut tief gesenkt, erschoepft
            this.drop = G.approach(this.drop, DROP, 2);
            if (this.t % 18 === 0) G.fx.burst(this.cx(), this.hatE.y, G.C.GLUT, 2, 0.6);
            if (this.tm <= 0) { this.st = 'idle'; this.tm = 20; }
            break;
          case 'roar':
            this.shx = (this.t & 2) ? 2 : -2; this.drop = G.approach(this.drop, 0, 2);
            if (this.tm === 35) this.summon();
            if (this.tm <= 0) { this.st = 'idle'; this.tm = 30; }
            break;
          case 'dying':
            this.shx = (this.t & 2) ? 2 : -2;
            if (this.t % 5 === 0) G.fx.burst(this.x + G.rnd(0, HW), this.hatE.y + G.rnd(0, 30), G.rnd(0, 1) < 0.5 ? G.C.WHITE : G.C.GLUT, 6, 1.6);
            if (this.tm <= 0) return this.finish();
            break;
        }
        this.hatE.y = this.y + this.drop;
        if (p && !p.dead) this.hits(p);
        this.solid(p);
      },
      sp: function () { return this.p2 ? 10 : 14; },
      begin: function () {
        var n = this.next;
        if (n === 'rain') this.rain();
        else if (n === 'sink') { this.st = 'sink'; this.tm = 90; return; }
        else if (n === 'call') { this.summon(); G.cam.shake = 10; G.sfx('hurt'); this.st = 'idle'; this.tm = 40; return; }
        this.st = 'rain'; this.tm = this.p2 ? 100 : 130;
      },
      rain: function () { // 8 Bahnen, 2 (P1) bzw. 1 (P2) Luecken
        var gap = (Math.random() * 8) | 0, gap2 = (gap + 3 + ((Math.random() * 3) | 0)) % 8, lane = (MAXX - MINX - 16) / 7, vy = this.p2 ? 1.5 : 1.15;
        for (var i = 0; i < 8; i++) {
          if (i === gap || (!this.p2 && i === gap2)) continue;
          G.entities.add(spore(MINX + 8 + i * lane - 2 + G.rnd(-3, 3), (i * 7) % 20, vy, this));
        }
        G.fx.burst(this.cx(), this.hatE.y + 6, G.C.WHITE, 10, 0.9);
      },
      addRoot: function (px, wait) {
        var rx = Math.round(G.clamp(px, MINX + 6, MAXX - 12)) - 3, list = G.entities.list, j, dir = px < this.cx() ? -1 : 1, guard = 0;
        var sl = this.stemE.x - 8, sr = this.stemE.x + SW + 2;
        if (rx > sl && rx < sr) rx = dir < 0 ? sl : sr; // nicht im Stiel
        for (j = 0; j < list.length && guard < 8; j++) {
          var e = list[j];
          if (e.root && Math.abs(e.x - rx) < 12) { rx += dir * -14; j = -1; guard++; } // Doppelte versetzen
        }
        rx = G.clamp(rx, MINX + 4, MAXX - 10);
        G.entities.add(root(rx, wait)); G.sfx('select');
      },
      // Treffer: nur Hut von oben (Abwaertshieb). Sonst "klirr".
      hits: function (p) {
        if (this.st !== 'dying') { // Glutwurf: nur der offene Hut nimmt Schaden
          if (p.shotAt(this.hatE)) { if (this.vuln()) this.damage(1); else G.sfx('crumble'); return; }
          if (p.shotAt(this.stemE)) { G.sfx('crumble'); return; }
        }
        var b = p.attackBox();
        if (!b || this.st === 'dying') return;
        if (p.atkDown && this.vuln() && G.overlap(b, this.hatE)) { if (p.hitTest(this.hatE)) this.damage(1); return; }
        var tgt = G.overlap(b, this.stemE) ? this.stemE : G.overlap(b, this.hatE) ? this.hatE : null;
        if (tgt && p.hits.indexOf(tgt) < 0) {
          p.hits.push(tgt); G.sfx('crumble'); G.freeze = Math.max(G.freeze, 2);
          var fx = p.face > 0 ? tgt.x : tgt.x + tgt.w, fy = Math.max(b.y + 4, tgt.y + 2);
          G.fx.burst(fx, fy, G.C.WHITE, 6, 1.6); G.fx.burst(fx, fy, G.C.GLUT, 3, 1);
          if (!p.atkDown) p.vx = -p.face * 1.2;
        }
      },
      // Fester Koerper: Stiel blockt seitlich, Hut ist von oben begehbar, seitlich blockend
      solid: function (p) {
        if (!p || p.dead || this.st === 'dying') return;
        var boxes = [this.stemE, this.hatE], i;
        for (i = 0; i < 2; i++) {
          var b = boxes[i];
          if (!G.overlap(p, b)) continue;
          if (i === 1 && p.vy >= 0 && p.y + p.h <= b.y + 7) { p.y = b.y - p.h; p.vy = 0; p.ground = true; continue; }
          if (p.x + p.w / 2 < b.x + b.w / 2) p.x = b.x - p.w; else p.x = b.x + b.w;
          p.vx = 0;
        }
      },
      finish: function () {
        var cx = this.cx(), cy = this.hatE.y + 6;
        G.fx.burst(cx, cy, G.C.GLUT, 60, 3); G.fx.burst(cx, cy, G.C.WHITE, 30, 2.5);
        G.cam.shake = 30; B.flashT = 8; G.sfx('relic');
        G.cam.lock = false; gate(0);
        if (G.music) G.music.play('cave');
        var pl = P(); pl.abilities.boss2 = true; if (G.save) G.save.write();
        G.entities.add(relic(cx - 4, cy - 4)); openExit();
        this.dead = true;
      },
      draw: function (ctx) {
        var warn = (this.st === 'tele' || this.st === 'roar' || this.st === 'dying' || (this.st === 'roots' && this.tm > 56)) && ((G.time / 3 | 0) & 1);
        var hit = (this.flash & 2) || warn, kx = Math.round(this.x), hy = Math.round(this.y + this.drop);
        G.drawSprite(ctx, hit ? stemHit : stemS, kx + 10, Math.round(this.y) + 14);
        G.drawSprite(ctx, hit ? hatHit : hatS, kx + this.shx, hy);
        if (this.st === 'sink' && this.tm > 8 && ((G.time >> 3) & 1)) { // erschoepft: Schweiss-/Funkenpunkte
          ctx.fillStyle = G.C.GLUT; ctx.fillRect(kx + 4, hy - 3, 1, 2); ctx.fillRect(kx + HW - 5, hy - 2, 1, 2);
        }
      }
    };
    B.e = k;
    return k;
  };

  // Debug: Taste 6 = Boss -4 HP
  addEventListener('keydown', function (ev) {
    if (ev.repeat || ev.code !== 'Digit6') return;
    var e = B.e;
    if (e && e.hatE && G.entities.list.indexOf(e) >= 0 && e.vuln()) e.damage(4);
  });
})();
