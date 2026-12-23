'use strict';
// Entity-Grundgeruest + Partikel. Entity = { x, y, w, h, update(), draw(ctx), dead }.
(function () {
  G.entities = {
    list: [],
    add: function (e) { this.list.push(e); return e; },
    clear: function () { this.list = []; },
    update: function () {
      var L = this.list;
      for (var i = 0; i < L.length; i++) if (!L[i].dead && L[i].update) L[i].update();
      this.list = this.list.filter(function (e) { return !e.dead; });
    },
    draw: function (ctx) { this.list.forEach(function (e) { if (e.draw) e.draw(ctx); }); },
    // alle Entities, fuer die fn(e) true liefert
    find: function (fn) { return this.list.filter(fn); }
  };

  G.fx = {
    list: [],
    clear: function () { this.list = []; },
    // n Partikel ab (x,y); speed optional (Standard 1.5); Glut-Partikel verdunkeln zum Ende
    burst: function (x, y, color, n, speed) {
      speed = speed || 1.5;
      for (var i = 0; i < n; i++) {
        var a = Math.random() * 6.283, s = G.rnd(0.3, 1) * speed;
        this.list.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.4, life: G.rnd(15, 35) | 0, c: color });
      }
    },
    update: function () {
      this.list = this.list.filter(function (p) {
        p.vy += 0.08; p.vx *= 0.97; p.x += p.vx; p.y += p.vy;
        return --p.life > 0;
      });
    },
    draw: function (ctx) {
      this.list.forEach(function (p) {
        ctx.fillStyle = p.life < 10 && p.c === G.C.GLUT ? G.C.DARK : p.c;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      });
    }
  };
})();

// ---- Entity-Typen: K Kriecher, F Flatterer, * Glutfunke, L Laterne, E Ausgang ----
(function () {
  var S = G.sprite, P = function () { return G.player; };
  var tint = function (rows) { return rows.map(function (r) { return r.replace(/w/g, 'o'); }); };
  var near = function (e) { var p = P(); return p && !p.dead && G.overlap(e, p); };

  var crawlRows = [
    ['........', '..wwww..', '.wwwwww.', 'wwkwwkww', 'wwwwwwww', '.ww..ww.'],
    ['........', '..wwww..', '.wwwwww.', 'wwkwwkww', 'wwwwwwww', 'w..ww..w']
  ];
  var crawl = crawlRows.map(function (r) { return S(r); });
  var flapRows = [
    ['w......w', 'ww.ww.ww', '.wwwwww.', '..wowo..', '...ww...'],
    ['........', 'w.wwww.w', 'wwwowoww', '..wwww..', '...ww...']
  ];
  var flap = flapRows.map(function (r) { return S(r); });
  var flapHit = flapRows.map(function (r) { return S(tint(r)); });
  var sparkS = [S(['.o.', 'owo', '.o.']), S(['..o..', '.owo.', 'owwwo', '.owo.', '..o..'])];
  var lampOff = S(['..wwww..', '.w....w.', '.w.dd.w.', '.w.dd.w.', '..wwww..',
    '...ww...', '...ww...', '...ww...', '...ww...', '...ww...', '...ww...', '...ww...', '...ww...', '...ww...', '..wwww..', '.wwwwww.']);
  var lampOn = S(['..wwww..', '.w.oo.w.', '.woooow.', '.woooow.', '..wwww..',
    '...ww...', '...ww...', '...ww...', '...ww...', '...ww...', '...ww...', '...ww...', '...ww...', '...ww...', '..wwww..', '.wwwwww.']);
  var door = S(['.wwwwww.', 'ww....ww', 'w.dddd.w', 'w.dddd.w', 'w.dddd.w', 'w.dddd.w', 'w.dood.w', 'w.dood.w',
    'w.dood.w', 'w.dood.w', 'w.dddd.w', 'w.dddd.w', 'w.dddd.w', 'w.dddd.w', 'w.dddd.w', 'wwwwwwww']);

  function kill(e, drop) {
    e.dead = true; G.sfx('kill');
    var cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    G.fx.burst(cx, cy, G.C.WHITE, 8, 1.8);
    G.fx.burst(cx, cy, G.C.GLUT, 8, 1.8);
    if (drop && Math.random() < 0.4) G.entities.add(spark(cx - 3, cy - 3));
  }

  function spark(x, y) {
    return {
      x: x, y: y, w: 6, h: 6, by: y, light: 14, t: (Math.random() * 60) | 0,
      update: function () {
        this.t++; this.y = this.by + Math.sin(this.t * 0.08) * 1.5;
        if (near(this)) {
          var p = P(); p.glut = Math.min(p.maxGlut, p.glut + 1);
          G.fx.burst(this.x + 3, this.y + 3, G.C.GLUT, 8, 1.2); this.dead = true; G.sfx('glut');
        }
      },
      draw: function (ctx) {
        var s = sparkS[(this.t >> 3) & 1];
        G.drawSprite(ctx, s, Math.round(this.x + 3 - s.w / 2), Math.round(this.y + 3 - s.h / 2));
      }
    };
  }

  G.entityTypes['K'] = function (x, y) {
    return {
      x: x, y: y + 2, w: 8, h: 6, dir: -1, spd: 0.3, hp: 1,
      update: function () {
        var wall = G.world.moveX(this, this.dir * this.spd);
        var fx = this.dir > 0 ? this.x + this.w : this.x - 1;
        if (wall || !G.world.solidAt(fx, this.y + this.h + 1)) this.dir = -this.dir;
        var p = P();
        if (p && !p.dead && p.hitTest(this)) return kill(this, true);
        if (near(this)) p.hurt(this.x + this.w / 2);
      },
      draw: function (ctx) { G.drawSprite(ctx, crawl[(G.time >> 4) & 1], Math.round(this.x), Math.round(this.y), this.dir < 0); }
    };
  };

  G.entityTypes['F'] = function (x, y) {
    return {
      x: x, y: y + 1, w: 8, h: 7, hx: x, hy: y + 1, hp: 2, st: 0, tm: 0, cd: 60,
      flash: 0, kx: 0, ky: 0, face: 1, tx: 0, ty: 0, t: (Math.random() * 100) | 0,
      mv: function (dx, dy) { return G.world.moveX(this, dx) | G.world.moveY(this, dy); },
      update: function () {
        var p = P(), dx = 0, dy = 0, d, sp;
        this.t++; if (this.flash > 0) this.flash--; if (this.cd > 0) this.cd--;
        var cx = this.x + 4, cy = this.y + 3.5;
        if (this.st === 0) {            // schweben
          var gx = this.hx + Math.cos(this.t * 0.03) * 6, gy = this.hy + Math.sin(this.t * 0.06) * 5;
          dx = G.clamp(gx - this.x, -0.5, 0.5); dy = G.clamp(gy - this.y, -0.5, 0.5);
          if (p && !p.dead && !this.cd && Math.hypot(p.x + 3 - cx, p.y + 5 - cy) < 60) {
            this.st = 1; this.tm = 50; this.tx = p.x + 3; this.ty = p.y + 5;
          }
        } else if (this.st === 1) {     // Sturzflug
          d = Math.hypot(this.tx - cx, this.ty - cy) || 1; sp = 1.5;
          dx = (this.tx - cx) / d * sp; dy = (this.ty - cy) / d * sp;
          if (--this.tm <= 0 || d < 3) this.st = 2;
        } else {                        // zurueck
          d = Math.hypot(this.hx - this.x, this.hy - this.y);
          if (d < 2) { this.st = 0; this.cd = 90; }
          else { dx = (this.hx - this.x) / d; dy = (this.hy - this.y) / d; }
        }
        if (dx) this.face = dx > 0 ? 1 : -1;
        if (G.world.moveX(this, dx + this.kx) && this.st === 1) this.st = 2;
        if (G.world.moveY(this, dy + this.ky) && this.st === 1) this.st = 2;
        this.kx *= 0.85; this.ky *= 0.85;
        if (p && !p.dead && p.hitTest(this)) {
          if (--this.hp <= 0) return kill(this, true);
          this.flash = 8; this.st = 2;
          this.kx = (cx < p.x + 3 ? -1 : 1) * 2.5; this.ky = -1;
        } else if (near(this)) p.hurt(this.x + 4);
      },
      draw: function (ctx) {
        var f = (G.time >> (this.st === 1 ? 2 : 3)) & 1;
        G.drawSprite(ctx, (this.flash & 2 ? flapHit : flap)[f], Math.round(this.x), Math.round(this.y), this.face < 0);
      }
    };
  };

  G.entityTypes['*'] = function (x, y) { return spark(x + 1, y + 1); };

  // ---- Kapitel 2: Z Spucker, H Huepfer ----
  var spitRows = [
    ['..wwww..', '.wwwwww.', 'wwwwwwww', 'wkwwwwkw', '..wwww..', '...ww...', '...ww...', '..wwww..'],
    ['..wooo..', '.wwwwww.', 'wwwwwwww', 'wwowwowo', '..wwww..', '...ww...', '...ww...', '..wwww..'],
    ['.owwwwo.', '.wwooww.', 'wwoooowo', 'wwwwwwww', '..wwww..', '...ww...', '...ww...', '..wwww..']
  ];
  var spitS = spitRows.map(function (r) { return S(r); });
  var spitC = spitRows.map(function (r) { return S(r.slice().reverse()); });
  var spitHit = spitRows.map(function (r) { return S(tint(r)); });
  var spitCHit = spitRows.map(function (r) { return S(tint(r.slice().reverse())); });
  var sporeS = [S(['.oo.', 'owwo', 'owwo', '.oo.']), S(['.dd.', 'dood', 'dood', '.dd.'])];
  var hopRows = [
    ['........', '..wwww..', '.wwwwww.', 'wwkwwkww', 'wwwwwwww', '.w.ww.w.'],
    ['........', '........', '.wwwwww.', 'wwkwwkww', 'wwwwwwww', 'wwwwwwww'],
    ['.w.ww.w.', '..wwww..', '.wwwwww.', 'wwkwwkww', 'wwwwwwww', '........']
  ];
  var hopS = hopRows.map(function (r) { return S(r); });
  var hopHit = hopRows.map(function (r) { return S(tint(r)); });

  function spore(x, y, vx, vy) {
    return {
      x: x - 2, y: y - 2, w: 4, h: 4, vx: vx, vy: vy, life: 220,
      update: function () {
        var p = P();
        this.vy = Math.min(this.vy + 0.1, 3); this.x += this.vx; this.y += this.vy;
        var pop = --this.life <= 0 || G.world.solidAt(this.x + 2, this.y + 2);
        if (!pop && p && !p.dead) {
          if (p.hitTest(this)) pop = true;
          else if (near(this)) { p.hurt(this.x + 2); pop = true; }
        }
        if (pop) { this.dead = true; G.fx.burst(this.x + 2, this.y + 2, G.C.GLUT, 4, 0.8); }
      },
      draw: function (ctx) { G.drawSprite(ctx, sporeS[(G.time >> 3) & 1], Math.round(this.x), Math.round(this.y)); }
    };
  }

  G.entityTypes['Z'] = function (x, y) {
    var tx = x / G.T, ty = y / G.T;
    var ceil = G.world.solid(tx, ty - 1) && !G.world.solid(tx, ty + 1);
    return {
      x: x, y: y, w: 8, h: 8, hp: 2, t: 0, flash: 0, ceil: ceil,
      update: function () {
        var p = P(); if (this.flash > 0) this.flash--;
        if (p && !p.dead && Math.abs(p.x - this.x) < 140 && Math.abs(p.y - this.y) < 140 && Math.hypot(p.x - this.x, p.y - this.y) < 140) {
          if (++this.t >= 120) {
            this.t = 0; G.sfx('spit');
            var sx = this.x + 4, sy = this.ceil ? this.y + 8 : this.y + 1, T = 40, g = 0.1;
            var vx = (p.x + 3 - sx) / T, vy = (p.y + 5 - sy) / T - 0.5 * g * T;
            G.entities.add(spore(sx, sy, G.clamp(vx, -2.5, 2.5), G.clamp(vy, -3.5, 2)));
          }
        } else if (this.t > 0) this.t--;
        if (p && !p.dead && p.hitTest(this)) {
          if (--this.hp <= 0) return kill(this, true);
          this.flash = 8; this.t = 0; G.sfx('hit');
        } else if (near(this)) p.hurt(this.x + 4);
      },
      draw: function (ctx) {
        var f = this.t >= 100 ? 1 + ((G.time >> 2) & 1) : 0;
        var set = this.ceil ? (this.flash & 2 ? spitCHit : spitC) : (this.flash & 2 ? spitHit : spitS);
        G.drawSprite(ctx, set[f], Math.round(this.x), Math.round(this.y));
      }
    };
  };

  G.entityTypes['H'] = function (x, y) {
    return {
      x: x, y: y + 2, w: 8, h: 6, hp: 2, dir: -1, vx: 0, vy: 0, ground: false, jt: (Math.random() * 30) | 0,
      flash: 0, kx: 0,
      update: function () {
        var p = P(), W = G.world;
        if (this.flash > 0) this.flash--;
        var cx = this.x + 4;
        if (this.ground) {
          this.vx = 0;
          if (p && !p.dead && Math.abs(p.x - this.x) < 160 && Math.abs(p.y - this.y) < 100) {
            if (++this.jt >= 70) {
              this.jt = 0;
              this.dir = p.x + 3 < cx ? -1 : 1;
              var ahead = cx + this.dir * 30, floor = false;
              for (var d = 1; d <= 24; d += 8) if (W.solidAt(ahead, this.y + this.h + d)) floor = true;
              if (W.solidAt(cx + this.dir * 10, this.y + 2)) { this.dir = -this.dir; floor = true; }
              if (floor) { this.vy = -2.4; this.vx = this.dir * 0.9; this.ground = false; G.sfx('hop'); }
              else this.jt = 40;
            }
          } else this.jt = 0;
        }
        this.vy = Math.min(this.vy + 0.15, 3);
        if (W.moveX(this, this.vx + this.kx)) { this.vx = 0; if (!this.ground) this.dir = -this.dir; }
        this.kx *= 0.8;
        var hit = W.moveY(this, this.vy);
        if (hit) { this.ground = this.vy > 0; this.vy = 0; } else this.ground = false;
        if (p && !p.dead && p.hitTest(this)) {
          if (--this.hp <= 0) return kill(this, true);
          this.flash = 8; this.kx = (cx < p.x + 3 ? -1 : 1) * 2; G.sfx('hit');
        } else if (near(this)) p.hurt(cx);
      },
      draw: function (ctx) {
        var f = !this.ground ? 2 : this.jt >= 55 ? 1 : 0;
        G.drawSprite(ctx, (this.flash & 2 ? hopHit : hopS)[f], Math.round(this.x), Math.round(this.y), this.dir < 0);
      }
    };
  };

  G.entityTypes['L'] = function (x, y) {
    return {
      x: x, y: y - 8, w: 8, h: 16, tx: x, ty: y, fl: 0,
      get light() { return this.lit() ? 20 : 0; },
      lit: function () { var p = P(); return p.respawnX === this.tx + 1 && p.respawnY === this.ty + G.T - p.h; },
      update: function () {
        var lit = this.lit();
        if (!lit && near(this)) {
          var p = P(); p.setRespawn(this.tx, this.ty); p.glut = p.maxGlut; if (G.save) G.save.write();
          G.fx.burst(this.x + 4, this.y + 4, G.C.GLUT, 14, 1.5); G.sfx('lantern');
          if (G.hud && G.hud.show) G.hud.show('LATERNE ENTZ\u00dcNDET');
        }
      },
      draw: function (ctx) {
        var lit = this.lit();
        G.drawSprite(ctx, lit ? lampOn : lampOff, this.x, this.y);
        if (lit && ((G.time >> 3) & 1)) { ctx.fillStyle = G.C.GLUT; ctx.fillRect(this.x + 3 + ((G.time >> 4) & 1), this.y + 2, 1, 1); }
      }
    };
  };

  G.entityTypes['E'] = function (x, y) {
    return {
      x: x, y: y - 8, w: 8, h: 16, off: (G.world.spawns.some(function (s) { return s.ch === 'B'; }) && !(P() && P().abilities.boss1)) ||
        (G.world.spawns.some(function (s) { return s.ch === 'Q'; }) && !(P() && P().abilities.boss2)) ||
        (G.world.spawns.some(function (s) { return s.ch === 'Y'; }) && !(P() && P().abilities.boss3)) ||
        (G.world.spawns.some(function (s) { return s.ch === 'q'; }) && !(P() && P().abilities.boss4)),
      get light() { return this.off ? 0 : 16; },
      update: function () {
        if (this.off || G.hud && G.hud.win || !near(this)) return;
        if (G.hub && G.hub.map) return G.nextLevel();
        for (var i = G.levelIndex + 1; i < G.levels.length; i++)
          if (G.levels[i] && G.levels[i].map) return G.nextLevel();
        G.sfx('exit'); if (G.hud) { G.hud.win = true; G.hud.winT = 0; }
      },
      draw: function (ctx) { if (!this.off) G.drawSprite(ctx, door, this.x, this.y); }
    };
  };

  // Relikt-Fabrik: W = Wandsprung, D = Dash (gleicher Kristall, anderes Symbol)
  function relic(ch, ab, text, text2, mid) {
    G.entityTypes[ch] = function (x, y) {
      if (P() && P().abilities[ab]) return { x: x, y: y, w: 0, h: 0, update: function () { this.dead = true; }, draw: function () {} };
      var foot = ['..dood..', '.dooood.', 'dddddddd'];
      var spr = [S(['...oo...'].concat(mid[0], foot)), S(['...oo...'].concat(mid[1], foot))];
      return {
        x: x, y: y, w: 8, h: 8, light: 18,
        update: function () {
          if (!near(this)) return;
          P().abilities[ab] = true; this.dead = true; if (G.save) G.save.write();
          G.sfx('relic'); G.fx.burst(x + 4, y + 4, G.C.GLUT, 24, 2.5); G.fx.burst(x + 4, y + 4, G.C.WHITE, 10, 1.5);
          G.freeze = Math.max(G.freeze, 20); G.cam.shake = 12;
          if (G.hud && G.hud.show) G.hud.show(text);
          if (text2) { var t = 130; G.entities.add({ x: 0, y: 0, w: 0, h: 0, draw: function () {}, update: function () {
            if (--t <= 0) { this.dead = true; if (G.hud && G.hud.show) G.hud.show(text2); } } }); }
        },
        draw: function (ctx) { G.drawSprite(ctx, spr[(G.time >> 4) & 1], this.x, this.y + ((G.time >> 5) & 1)); }
      };
    };
  }
  relic('W', 'walljump', 'WANDSPRUNG ERLERNT', null,
    [['..owwo..', '.owwwwo.', '..owwo..'], ['..oooo..', '.owwwwo.', '..oooo..']]);
  relic('D', 'dash', 'DASH ERLERNT', '2X RICHTUNG TIPPEN',
    [['..owkw..', '.owkkkwo', '..owkw..'], ['..oowo..', '.owkkkwo', '..oowo..']]);
  relic('J', 'djump', 'FUNKENSPRUNG ERLERNT', 'IN DER LUFT NOCHMAL SPRINGEN',
    [['.o.ww.o.', '..owwo..', '.o.ww.o.'], ['..oooo..', '.owwwwo.', '..oooo..']]);

  relic('G', 'glide', 'GLEITEN', 'SPRUNG HALTEN',
    [['oo.ww.oo', '.owwwwo.', '..oooo..'], ['.o.ww.o.', 'oowwwwoo', '...oo...']]);

  relic('"', 'slam', 'GLUTSTAMPFER ERLERNT', 'IN DER LUFT HIEB HALTEN',
    [['.oowwoo.', '..owwo..', '...oo...'], ['..owwo..', '.oowwoo.', '..oooo..']]);
  relic('}', 'wurf', 'GLUTWURF ERLERNT', 'HIEB HALTEN UND LOSLASSEN',
    [['o..oo...', '.ooowwo.', 'o..oo...'], ['..ooo...', 'oo.owwwo', '..ooo...']]);
  // Glutschloss `: nur per Glutwurf entzuendbar, oeffnet das naechste Gluttor /
  var lockR = ['.wwwwww.', 'wddddddw', 'wd.cc.dw', 'wdccccdw', 'wdccccdw', 'wd.cc.dw', 'wddddddw', '.wwwwww.'];
  var lockS = ['d', 'o', 'w'].map(function (c) { return S(lockR.map(function (r) { return r.replace(/c/g, c); })); });
  G.entityTypes['`'] = function (x, y) {
    return {
      x: x, y: y, w: 8, h: 8, on: false, light: 14,
      update: function () {
        var p = P(); if (this.on || !p || !p.shotAt({ x: x - 5, y: y - 5, w: 18, h: 18 })) return; // grosszuegige Trefferzone (Nische)
        this.on = true; this.light = 24; G.world.openGate(x / G.T, y / G.T); G.sfx('lantern');
        G.fx.burst(x + 4, y + 4, G.C.WHITE, 10, 1.6);
      },
      draw: function (ctx) { G.drawSprite(ctx, lockS[this.on ? 2 : (G.time >> 4) & 1], x, y); }
    };
  };

  // Aufwind V: unsichtbare Saeule ab Kachel nach oben (max 12 Kacheln, bis feste Kachel)
  G.entityTypes['V'] = function (x, y) {
    var W = G.world, ty = y / G.T, n = 1;
    while (n < 13 && !W.solid(x / G.T, ty - n)) n++;
    n--;
    var top = y - n * G.T, ps = [];
    return {
      x: x, y: top, w: 8, h: y + 8 - top, light: 0,
      update: function () {
        var p = P();
        if (G.time % 4 === 0) ps.push({ x: x + 1 + ((Math.random() * 6) | 0), y: y + 7, v: G.rnd(0.8, 1.6), k: (Math.random() * 4) | 0 });
        for (var i = ps.length - 1; i >= 0; i--) { ps[i].y -= ps[i].v; if (ps[i].y < top) ps.splice(i, 1); }
        if (!p || p.dead || !G.overlap(this, p)) return;
        if (p.gliding) p.vy = Math.max(p.vy - 0.35, -2.2);
        else p.vy = Math.max(p.vy - 0.12, -2.2);
      },
      draw: function (ctx) {
        for (var i = 0; i < ps.length; i++) {
          var q = ps[i], rx = Math.round(q.x), ry = Math.round(q.y);
          if (q.k === 0) { ctx.fillStyle = G.C.WHITE; ctx.fillRect(rx, ry, 1, 1); }
          else if (q.k === 1) { ctx.fillStyle = G.C.GLUT; ctx.fillRect(rx, ry, 1, 1); }
          else { ctx.fillStyle = G.C.DARK; ctx.fillRect(rx, ry, 1, 3); }
        }
      }
    };
  };

  // Bewegliche Plattform m (waagerecht) / n (senkrecht): 3x1 Kacheln, nur von oben fest. Spieler-Landung in player.js (e.plat)
  var platS = S(['wwwwwwwwwwwwwwwwwwwwwwww', 'wdddooddddddddddddooddww', '.wwwwwwwwwwwwwwwwwwwwww.']);
  function platform(ch, vert) {
    G.entityTypes[ch] = function (x, y) {
      var sp = G.world.spawns;
      for (var i = 0; i < sp.length; i++) if (sp[i].ch === ch && sp[i].y === y && (sp[i].x === x - G.T || sp[i].x === x - 2 * G.T)) return null;
      return {
        x: x, y: y, w: 24, h: 3, plat: true, d: -1,
        update: function () {
          if (this.wait > 0) { this.wait--; return; } // kurze Pause an jedem Ende: sicheres Auf-/Absteigen
          var p = P(), W = G.world, oy = this.y;
          var dx = vert ? 0 : this.d * 0.6, dy = vert ? this.d * 0.6 : 0;
          var riding = p && !p.dead && p.ground && Math.abs(p.y + p.h - oy) <= 0.5 && p.x + p.w > this.x && p.x < this.x + this.w;
          var nb = { x: this.x + dx, y: this.y + dy, w: this.w, h: this.h };
          if (this.y0 === undefined) this.y0 = this.y;
          // senkrecht: wendet an Decke/Boden ODER nach max. 10 Kacheln ueber dem Startpunkt (kein Einklemmen an Decken)
          if (!W.free(nb) || nb.y < 0 || nb.y + nb.h > W.h * G.T || (vert && this.y0 - nb.y > 10 * G.T)) { this.d = -this.d; this.wait = 40; return; }
          this.x += dx; this.y += dy;
          if (riding) { if (dy) W.moveY(p, this.y - p.h - p.y); if (dx) W.moveX(p, dx); }
        },
        draw: function (ctx) { G.drawSprite(ctx, platS, Math.round(this.x), Math.round(this.y)); }
      };
    };
  }
  platform('m', false); platform('n', true);

  // Glutwaechter T: Geschuetz am Boden, 2 HP, Vorwarnung (Muendung gluet), langsame Glutkugel
  var turRows = ['..wwww..', '.wwwwwww', 'wwwwwwww', 'wwwkkkkw', 'wwwkkkkw', 'wwwwwwww', '.wwwwww.', 'wwwwwwww'];
  var turWarn = turRows.map(function (r, i) { return i === 3 || i === 4 ? r.slice(0, 5) + 'ooo' : r; });
  var turS = [S(turRows), S(turWarn)], turHit = [S(tint(turRows)), S(tint(turWarn))];
  function orb(x, y, vx) {
    return {
      x: x - 2, y: y - 2, w: 4, h: 4, vx: vx, life: 300,
      update: function () {
        var p = P(); this.x += this.vx;
        var pop = --this.life <= 0 || G.world.solidAt(this.x + 2 + (this.vx > 0 ? 2 : -2), this.y + 2);
        if (!pop && p && !p.dead) {
          if (p.hitTest(this)) pop = true;
          else if (near(this)) { p.hurt(this.x + 2); pop = true; }
        }
        if (pop) { this.dead = true; G.fx.burst(this.x + 2, this.y + 2, G.C.GLUT, 4, 0.8); }
      },
      draw: function (ctx) { G.drawSprite(ctx, sporeS[(G.time >> 3) & 1], Math.round(this.x), Math.round(this.y)); }
    };
  }
  G.entityTypes['T'] = function (x, y) {
    return {
      x: x, y: y, w: 8, h: 8, hp: 2, t: 0, flash: 0, face: -1,
      update: function () {
        var p = P(); if (this.flash > 0) this.flash--;
        if (p && !p.dead && Math.abs(p.x - this.x) < 112 && Math.abs(p.y - this.y) < 32) {
          this.face = p.x + 3 < this.x + 4 ? -1 : 1;
          if (++this.t >= 120) {
            this.t = 0; G.sfx('spit');
            G.entities.add(orb(this.x + 4 + this.face * 6, this.y + 3.5, this.face * 1.4));
          }
        } else if (this.t > 0) this.t = Math.min(this.t, 89);
        if (p && !p.dead && p.hitTest(this)) {
          if (--this.hp <= 0) return kill(this, true);
          this.flash = 8; G.sfx('hit');
        } else if (near(this)) p.hurt(this.x + 4);
      },
      draw: function (ctx) {
        var w = this.t >= 90 ? 1 : 0;
        G.drawSprite(ctx, (this.flash & 2 ? turHit : turS)[w], this.x, this.y, this.face < 0);
      }
    };
  };

  // Sprungpilz S: von oben drauf landen oder Pogo-Hieb = Bounce (G.PHYS.BOUNCE)
  var shroom = [S(['..wwww..', '.wowwow.', 'wwwwwwww', '...ww...', '...ww...', '..wwww..']),
    S(['.wwwwww.', 'wowwwwow', 'wwwwwwww', '..wwww..'])];
  G.entityTypes['S'] = function (x, y) {
    return {
      x: x, y: y + 2, w: 8, h: 6, light: 10, sq: 0,
      update: function () {
        if (this.sq > 0) this.sq--;
        var p = P(); if (!p || p.dead || !G.overlap(this, p)) return;
        var fall = p.fallVy || 0, hit = false;
        if (p.attackBox() && p.atkDown && p.hitTest(this)) hit = true;
        else if (fall > 0 && p.y + p.h - fall <= this.y + 3 && p.vy >= 0) hit = true;
        if (!hit) return;
        p.bounce(); this.sq = 10; G.sfx('bounce'); G.fx.burst(this.x + 4, this.y + 1, G.C.GLUT, 5, 1);
      },
      draw: function (ctx) { var q = this.sq > 0; G.drawSprite(ctx, shroom[q ? 1 : 0], this.x, this.y + (q ? 2 : 0)); }
    };
  };
  // ---- Kapitel 4 Kristallgruft: X Glutschalter, R Kristallspinne, U Schattenlaeufer, I Relikt Kristallbrecher ----
  // Dash-Schaden (player.js): 1 Schaden, bei 0 HP kill; K (ohne hp) bekommt hp 1
  G.hurtEnemy = function (e) { e.flash = 8; G.sfx('hit'); if (--e.hp <= 0) kill(e, true); };

  relic('I', 'breaker', 'KRISTALLBRECHER', 'DASH ZERSCHL\u00c4GT KRISTALL',
    [['..wowo..', '.owwwwo.', '..owow..'], ['..owow..', '.owwwwo.', '..wowo..']]);

  var swBase = ['...ww...', '..wwww..', '.wwwwww.', 'wwwccwww', 'wwwccwww', '.wwwwww.', '..wwww..', '.wwwwww.'];
  var swS = [S(swBase.map(function (r) { return r.replace(/c/g, 'd'); })), S(swBase.map(function (r) { return r.replace(/c/g, 'o'); }))];
  G.entityTypes['X'] = function (x, y) {
    return {
      x: x, y: y, w: 8, h: 8, cd: 0, flash: 0,
      get light() { return G.switchOn ? 14 : 0; },
      update: function () {
        if (this.cd > 0) this.cd--; if (this.flash > 0) this.flash--;
        var p = P();
        if (this.cd || !p || p.dead || !p.hitTest(this)) return;
        this.cd = 20;
        if (G.world.toggleSwitch()) {
          this.flash = 8; G.sfx('confirm');
          G.fx.burst(this.x + 4, this.y + 4, G.switchOn ? G.C.GLUT : G.C.WHITE, 8, 1.2);
        } else G.sfx('hit');
      },
      draw: function (ctx) {
        G.drawSprite(ctx, swS[G.switchOn ? 1 : 0], this.x, this.y);
        if (this.flash & 2) { ctx.fillStyle = G.C.WHITE; ctx.fillRect(this.x + 3, this.y + 3, 2, 2); }
      }
    };
  };

  // Kristallspinne R: haengt von der Decke, schnellt herab wenn Spieler darunter (|dx| < 3 Kacheln), wartet 40, zieht sich hoch
  var spiRows = ['.w.ww.w.', '..wwww..', 'wwwwwwww', 'wwowwowo', '.wwwwww.', 'w.w..w.w', 'w......w', '........'];
  var spiS = S(spiRows), spiHit = S(tint(spiRows));
  G.entityTypes['R'] = function (x, y) {
    return {
      x: x, y: y, w: 8, h: 8, hy: y, hp: 2, st: 0, tm: 0, flash: 0,
      update: function () {
        var p = P(), W = G.world; if (this.flash > 0) this.flash--;
        if (this.st === 0) {
          if (p && !p.dead && Math.abs(p.x + 3 - (this.x + 4)) < 24 && p.y > this.y && p.y - this.y < 14 * G.T) this.st = 1;
        } else if (this.st === 1) {
          if (W.moveY(this, 3) || this.y - this.hy > 12 * G.T) { this.st = 2; this.tm = 40; }
        } else if (this.st === 2) { if (--this.tm <= 0) this.st = 3; }
        else { this.y -= 0.5; if (this.y <= this.hy) { this.y = this.hy; this.st = 0; } }
        if (p && !p.dead && p.hitTest(this)) {
          if (--this.hp <= 0) return kill(this, true);
          this.flash = 8; G.sfx('hit'); if (this.st < 2) { this.st = 3; }
        } else if (near(this)) p.hurt(this.x + 4);
      },
      draw: function (ctx) {
        ctx.fillStyle = G.C.WHITE;
        for (var ty = this.hy; ty < this.y; ty += 2) ctx.fillRect(this.x + 4, Math.round(ty), 1, 1);
        G.drawSprite(ctx, this.flash & 2 ? spiHit : spiS, Math.round(this.x), Math.round(this.y));
      }
    };
  };

  // Schattenlaeufer U: schneller Bodenlaeufer, bei Sichtkontakt Zucken (15) dann doppelt so schnell
  var shRows = [['........', '..wwww..', '.wwwwww.', 'wwowwowo', 'wwwwwwww', '.w.ww.w.'], ['........', '..wwww..', '.wwwwww.', 'wwowwowo', 'wwwwwwww', 'w.w..w.w']];
  var shS = shRows.map(function (r) { return S(r); }), shHit = shRows.map(function (r) { return S(tint(r)); });
  G.entityTypes['U'] = function (x, y) {
    return {
      x: x, y: y + 2, w: 8, h: 6, hp: 2, dir: -1, spd: 1.2, st: 0, tm: 0, flash: 0, kx: 0, lose: 0,
      update: function () {
        var p = P(), W = G.world; if (this.flash > 0) this.flash--;
        var sees = p && !p.dead && Math.abs(p.y + 5 - (this.y + 3)) < 12 && Math.abs(p.x - this.x) < 64;
        if (this.st === 0 && sees) { this.st = 1; this.tm = 15; this.dir = p.x + 3 < this.x + 4 ? -1 : 1; G.sfx('hop'); }
        else if (this.st === 1) { if (--this.tm <= 0) { this.st = 2; this.lose = 90; } }
        else if (this.st === 2) { if (sees) this.lose = 90; else if (--this.lose <= 0) this.st = 0; }
        var v = this.st === 1 ? 0 : this.st === 2 ? this.spd * 2 : this.spd;
        var wall = W.moveX(this, this.dir * v + this.kx);
        var fx = this.dir > 0 ? this.x + this.w : this.x - 1;
        if (v && (wall || !W.solidAt(fx, this.y + this.h + 1))) this.dir = -this.dir;
        this.kx *= 0.8;
        W.moveY(this, 2);
        if (p && !p.dead && p.hitTest(this)) {
          if (--this.hp <= 0) return kill(this, true);
          this.flash = 8; G.sfx('hit'); this.kx = (this.x + 4 < p.x + 3 ? -1 : 1) * 2;
        } else if (near(this)) p.hurt(this.x + 4);
      },
      draw: function (ctx) {
        var f = this.st === 1 ? (G.time & 2 ? 1 : 0) : (G.time >> (this.st === 2 ? 2 : 3)) & 1;
        G.drawSprite(ctx, (this.flash & 2 ? shHit : shS)[f], Math.round(this.x + (this.st === 1 ? (G.time & 1) - 0.5 : 0)), Math.round(this.y), this.dir < 0);
      }
    };
  };
})();

// ---- Kapitel 5 Glutkern: Glutstrom (G.makeLava), u Glutschale, y Schattenhand ----
(function () {
  var S = G.sprite, T = G.T, P = function () { return G.player; };
  function pat(col, px) {
    var c = document.createElement('canvas'); c.width = c.height = 2;
    var x = c.getContext('2d'); x.fillStyle = col;
    for (var i = 0; i < px.length; i++) x.fillRect(px[i][0], px[i][1], 1, 1);
    return x.createPattern(c, 'repeat');
  }
  var patD, patO;
  // Steigende Glut: Level-Option lava {delay, speed, top}; y = Oberflaeche
  G.makeLava = function (o) {
    return G.lava = {
      x: 0, y: 0, w: 0, h: 0, t: -1,
      update: function () {
        var W = G.world, p = P(), bottom = W.h * T;
        if (this.t < 0) { // erster Step: Spieler ist schon am Rastpunkt
          this.y = Math.min(bottom, p ? p.respawnY + p.h + 7 * T : bottom); this.t = 0;
        }
        this.t++; this.w = W.w * T; this.h = bottom - this.y;
        if (this.t === o.delay) { G.cam.shake = 40; G.sfx('crumble'); }
        if (this.t > o.delay && this.y > o.top * T) this.y = Math.max(o.top * T, this.y - o.speed);
        if (this.y < bottom && this.t % 5 === 0) {
          var sx = G.cam.x + G.rnd(0, G.W), sy = Math.max(this.y, G.cam.y);
          if (sy < G.cam.y + G.H) G.fx.burst(sx, sy, G.C.GLUT, 1, 0.8);
        }
        if (p && !p.dead && p.y + p.h > this.y + 2) { p.die(); G.sfx('hurt'); G.cam.shake = 14; }
      },
      draw: function (ctx) {
        if (this.t < 0) return;
        if (!patD) { patD = pat(G.C.DARK, [[0, 0], [1, 1]]); patO = pat(G.C.GLUT, [[0, 0]]); }
        var cx = Math.round(G.cam.x), cy = Math.round(G.cam.y), y = this.y;
        if (y - 3 > cy + G.H) return;
        var top = Math.max(cy, Math.round(y) + 2), bot = cy + G.H, x;
        if (bot > top) {
          ctx.fillStyle = G.C.BG; ctx.fillRect(cx, top, G.W, bot - top);
          ctx.fillStyle = patD; ctx.fillRect(cx, top, G.W, bot - top);
          ctx.fillStyle = patO; ctx.fillRect(cx, top, G.W, Math.min(6, bot - top));
        }
        for (x = cx - (cx & 1); x < cx + G.W; x += 2) {
          var s = Math.round(y + Math.sin(x * 0.2 + G.time * 0.07) * 1.5);
          ctx.fillStyle = G.C.GLUT; ctx.fillRect(x, s, 2, 3);
          if ((((x >> 1) * 7 + (G.time >> 3)) % 23) === 0) { ctx.fillStyle = G.C.WHITE; ctx.fillRect(x, s - 1, 1, 1); }
        }
      }
    };
  };

  // u Glutschale: Hieb entzuendet dauerhaft (G.bowls, bis Levelneuladen)
  var bowl = S(['........', '........', '.w....w.', '.wddddw.', '.wddddw.', '..wddw..', '...ww...', '..wwww..']);
  var flame = [S(['..o..', '.oo..', '.ooo.', 'oowoo', 'owwwo', '.ooo.']), S(['..o..', '..oo.', '.ooo.', 'oowoo', 'owwwo', '.ooo.'])];
  G.entityTypes['u'] = function (x, y) {
    var key = G.levelIndex + ':' + x + ':' + y; G.bowls = G.bowls || {};
    return {
      x: x, y: y, w: 8, h: 8,
      get light() { return G.bowls[key] ? 48 : 3; },
      update: function () {
        var p = P();
        if (G.bowls[key] || !p || p.dead || !p.hitTest(this)) return;
        G.bowls[key] = 1; G.sfx('lantern'); G.fx.burst(this.x + 4, this.y + 2, G.C.GLUT, 12, 1.5);
      },
      draw: function (ctx) {
        G.drawSprite(ctx, bowl, this.x, this.y);
        if (G.bowls[key]) G.drawSprite(ctx, flame[(G.time >> 3) & 1], this.x + 2, this.y - 3);
        else { ctx.fillStyle = (G.time >> 4) & 1 ? G.C.GLUT : G.C.DARK; ctx.fillRect(this.x + 3, this.y + 3, 2, 1); }
      }
    };
  };

  // y Schattenhand: lauert im Boden; Spieler <2 Kacheln waagerecht -> 25 Warnung, 3 Kacheln hoch, 40 oben, sinkt, 90 Pause; 2 HP nur oben
  var handTop = S(['.w.w.w..', '.wkwkwk.', '.wkkkkkw', 'wwkkkkkw', '.wkkkkkw', '.wkkkkw.', '..wkkkw.', '..wkkkw.']);
  G.entityTypes['y'] = function (x, y) {
    return {
      x: x, y: y + 8, w: 8, h: 0, fl: y + 8, hp: 2, st: 0, tm: 0, flash: 0,
      update: function () {
        var p = P(), W = G.world; if (this.flash > 0) this.flash--;
        var cxp = this.x + 4;
        if (this.st === 0) {
          if (--this.tm > 0) { /* Pause */ }
          else if (p && !p.dead && Math.abs(p.x + 3 - cxp) < 16 && p.y + p.h > this.fl - 4 * T && p.y < this.fl + 4) { this.st = 1; this.tm = 25; }
        } else if (this.st === 1) { if (--this.tm <= 0) { this.st = 2; this.tm = 0; G.sfx('crumble'); G.cam.shake = 8; } }
        else if (this.st === 2) { this.h = Math.min(3 * T, this.h + 4); if (this.h >= 3 * T && ++this.tm > 40) this.st = 3; }
        else { this.h -= 3; if (this.h <= 0) { this.h = 0; this.st = 0; this.tm = 90; } }
        this.y = this.fl - this.h;
        if (!p || p.dead || this.h < 4) return;
        if (this.h >= 16 && this.st !== 3 && p.hitTest(this)) {
          G.sfx('hit'); this.flash = 8;
          if (--this.hp <= 0) { this.dead = true; G.sfx('kill'); G.fx.burst(cxp, this.fl - 12, G.C.WHITE, 8, 1.8); G.fx.burst(cxp, this.fl - 12, G.C.GLUT, 8, 1.8); }
        } else if (G.overlap({ x: this.x + 1, y: this.y, w: 6, h: this.h }, p)) p.hurt(cxp);
      },
      draw: function (ctx) {
        var fl = this.fl, i;
        if (this.st === 1) {
          ctx.fillStyle = G.C.GLUT;
          for (i = -12; i < 12; i += 3) if (((G.time >> 2) + i) & 1) ctx.fillRect(this.x + 4 + i, fl + ((i & 2) ? 0 : 1), 2, 1);
        } else if (this.h < 4) {
          ctx.fillStyle = G.C.DARK;
          for (i = 0; i < 8; i += 2) ctx.fillRect(this.x + i, fl + (((G.time >> 3) + i) & 1), 1, 1);
        }
        if (this.h >= 4) {
          var y0 = Math.round(this.y), h = this.h;
          ctx.fillStyle = G.C.BG; ctx.fillRect(this.x + 1, y0 + 8, 6, Math.max(0, h - 8));
          ctx.fillStyle = this.flash & 2 ? G.C.GLUT : G.C.WHITE;
          ctx.fillRect(this.x + 1, y0 + 8, 1, Math.max(0, h - 8)); ctx.fillRect(this.x + 6, y0 + 8, 1, Math.max(0, h - 8));
          G.drawSprite(ctx, handTop, this.x, y0);
        }
      }
    };
  };
})();
