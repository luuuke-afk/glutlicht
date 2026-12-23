// Glutspeier '%': fest stehender Ofen, spuckt Glutkugeln. Konstanten:
//   Groesse 8x8, HP 3, Sicht waagerecht 10 Kacheln (80 px), senkrecht 4 Kacheln (32 px)
//   Zyklus 110 Frames, Vorgluehen 20 Frames (Licht 16), danach Schuss
//   Kugel 3x3 px, 1.2 px/Frame waagerecht, Lebensdauer 300 Frames, GLUT/WHITE blinkend (alle 4 Frames)
//   Schaden: P.hurt(x); Kugel stirbt bei Wand/Tile, Timeout oder Spielerhieb (P.attackBox)
//   Treffer/Pogo: P.hitTest(e); Dash: Standardlogik ueber e.hp -> G.hurtEnemy
(function () {
  var S = G.sprite, T = G.T, P = function () { return G.player; };
  var CYCLE = 110, WARN = 20, RANGE_X = 10 * T, RANGE_Y = 4 * T, SPD = 1.2, LIFE = 300;

  var rows = ['..wwww..', '.wwwwww.', '.w.ww.w.', '.wwwwww.', 'wwddddww', 'wwdooodw', 'wwwddwww', 'wwwwwwww'];
  var rowsGlow = ['..wwww..', '.wwwwww.', '.w.ww.w.', '.wwwwww.', 'wwooooww', 'wwowwwow', 'wwwooowo', 'wwwwwwww'];
  var tint = function (r) { return r.map(function (s) { return s.replace(/w/g, 'o'); }); };
  var sN = S(rows), sG = S(rowsGlow), sH = S(tint(rows));

  function ovl(a, b) { return G.overlap(a, b); }

  function bullet(x, y, dir) {
    return {
      x: x - 1, y: y - 1, w: 3, h: 3, t: 0, light: 8,
      update: function () {
        var W = G.world, p = P();
        this.x += dir * SPD;
        if (++this.t > LIFE || !W.free(this)) { this.dead = true; G.fx.burst(this.x + 1, this.y + 1, G.C.GLUT, 3, 0.8); return; }
        if (p && !p.dead) {
          var ab = p.attackBox && p.attackBox();
          if ((ab && ovl(ab, this)) || (p.shotAt && p.shotAt(this))) { this.dead = true; G.sfx('hit'); G.fx.burst(this.x + 1, this.y + 1, G.C.WHITE, 4, 1); return; }
          if (ovl(this, p)) { this.dead = true; p.hurt(this.x + 1); }
        }
      },
      draw: function (ctx) {
        ctx.fillStyle = (this.t >> 2) & 1 ? G.C.WHITE : G.C.GLUT;
        ctx.fillRect(Math.round(this.x), Math.round(this.y), 3, 3);
      }
    };
  }

  G.entityTypes['%'] = function (x, y) {
    return {
      x: x, y: y, w: 8, h: 8, hp: 3, face: -1, tm: 0, warn: false, flash: 0,
      get light() { return this.warn ? 16 : 0; },
      update: function () {
        var p = P(); if (this.flash > 0) this.flash--;
        var sees = p && !p.dead && Math.abs(p.x + 3 - (this.x + 4)) < RANGE_X && Math.abs(p.y + 5 - (this.y + 4)) < RANGE_Y;
        if (sees) {
          this.face = p.x + 3 < this.x + 4 ? -1 : 1;
          if (++this.tm >= CYCLE) {
            this.tm = 0; this.warn = false; G.sfx('slash');
            G.entities.add(bullet(this.x + 4 + this.face * 5, this.y + 3, this.face));
          }
          this.warn = this.tm >= CYCLE - WARN;
        } else { this.tm = 0; this.warn = false; }
        if (p && !p.dead && p.hitTest(this)) {
          if (--this.hp <= 0) {
            this.dead = true; G.sfx('kill');
            G.fx.burst(this.x + 4, this.y + 4, G.C.WHITE, 8, 1.8); G.fx.burst(this.x + 4, this.y + 4, G.C.GLUT, 8, 1.8);
            if (Math.random() < 0.4 && G.entityTypes['*']) G.entities.add(G.entityTypes['*'](this.x + 1, this.y + 1));
            return;
          }
          this.flash = 8; G.sfx('hit');
        } else if (p && !p.dead && ovl(this, p)) p.hurt(this.x + 4);
      },
      draw: function (ctx) {
        G.drawSprite(ctx, this.flash & 2 ? sH : (this.warn && (G.time & 2) ? sG : sN), Math.round(this.x), Math.round(this.y), this.face > 0);
      }
    };
  };
})();
