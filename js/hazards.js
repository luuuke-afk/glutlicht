// Level-Objekte: Tropfstein '|' und Glutsplitter '('.
// Tropfstein: Hitbox 6x8 (x+1), kein hp. Wackeln 24, Fall 0.25/Frame (max 5), weg 180, Nachwachsen 30.
// Glutsplitter: Hitbox 8x8 (Raute 6x6), light 12. Setzt p.djump=false, p.airDash=false (kein Boost).
(function () {
  var S = G.sprite, T = G.T, P = function () { return G.player; };
  var drip = S(['wwwwwwww', 'owwwwwwo', '.owwwwo.', '.owwwwo.', '..owwo..', '..owwo..', '...oo...', '...o....']);
  var cry = S(['..oo..', '.oooo.', 'oowwoo', 'oowwoo', '.oooo.', '..oo..']);
  var ghost = S(['..dd..', '.d..d.', 'd....d', '.d..d.', '..dd..', '......']);
  var WOBBLE = 24, GONE = 180, GROW = 30, RANGE_Y = 12 * T, RANGE_X = 14;

  G.entityTypes['|'] = function (x, y) {
    return {
      x: x + 1, y: y, w: 6, h: 8, oy: y, st: 0, tm: 0, vy: 0,
      update: function () {
        var p = P(), W = G.world, live = p && !p.dead;
        if (this.st === 3) { // weg
          if (++this.tm >= GONE) { this.st = 4; this.tm = 0; }
          return;
        }
        if (this.st === 4) { // waechst
          if (++this.tm >= GROW) { this.st = 0; this.tm = 0; }
          return;
        }
        if (live && p.hitTest(this)) { this.crash(); return; }
        if (this.st === 0) {
          if (live && p.y > this.y && p.y - this.y <= RANGE_Y && Math.abs(p.x + p.w / 2 - (this.x + 3)) < RANGE_X) {
            this.st = 1; this.tm = 0; G.sfx('hit');
          }
        } else if (this.st === 1) {
          if (++this.tm >= WOBBLE) { this.st = 2; this.vy = 0; }
        } else {
          this.vy = Math.min(5, this.vy + 0.25);
          this.y += this.vy;
          if (live && G.overlap(this, p)) { p.hurt(this.x + 3); this.crash(); return; }
          if (!W.free(this) || W.spikeIn(this)) this.crash();
        }
      },
      crash: function () {
        G.sfx('kill');
        G.fx.burst(this.x + 3, this.y + 5, G.C.WHITE, 8, 1.6);
        this.st = 3; this.tm = 0; this.y = this.oy; this.vy = 0;
      },
      draw: function (ctx) {
        if (this.st === 3) return;
        var dx = this.x - 1, dy = this.oy;
        if (this.st === 1) dx += (this.tm >> 1) & 1 ? 1 : -1;
        if (this.st === 2) dy = Math.round(this.y);
        if (this.st === 4) {
          var h = Math.max(1, Math.round(8 * this.tm / GROW));
          ctx.save(); ctx.beginPath(); ctx.rect(dx, dy, 8, h); ctx.clip();
          G.drawSprite(ctx, drip, dx, dy + h - 8);
          ctx.restore();
          return;
        }
        G.drawSprite(ctx, drip, dx, dy);
      }
    };
  };

  G.entityTypes['('] = function (x, y) {
    return {
      x: x, y: y, w: 8, h: 8, cd: 0, fl: 0,
      get light() { return this.cd > 0 ? 0 : 12; },
      update: function () {
        var p = P();
        if (this.fl > 0) this.fl--;
        if (this.cd > 0) { if (--this.cd === 0) { this.fl = 10; G.sfx('select'); } return; }
        if (!p || p.dead || p.ground || !(p.djump || p.airDash) || !G.overlap(this, p)) return;
        p.djump = false; p.airDash = false;
        this.cd = 120;
        G.sfx('jump');
        G.fx.burst(this.x + 4, this.y + 4, G.C.GLUT, 8, 1.4);
      },
      draw: function (ctx) {
        var bob = Math.round(Math.sin(G.time / 14 + this.x)), px = Math.round(this.x), py = Math.round(this.y);
        if (this.cd > 0) { G.drawSprite(ctx, ghost, px + 1, py + 1 + bob); return; }
        if (this.fl > 0 && (this.fl & 2)) { ctx.fillStyle = G.C.WHITE; ctx.fillRect(px, py + bob, 8, 8); return; }
        G.drawSprite(ctx, cry, px + 1, py + 1 + bob);
      }
    };
  };
})();
