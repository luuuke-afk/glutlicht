// Glutfeder '+': Glut-Pilz auf festem Boden, schleudert den Spieler hoch (Landung von oben oder Pogo).
//   LAUNCH = 6.0 px/Frame. Rechnung (GRAV 0.22, Update: vy += g, dann bewegen):
//     Hoehe = v^2/(2g) - v/2 = 36/0.44 - 3 = 78.8 px = ca. 9.9 Kacheln (Halten der Sprungtaste im Apex gibt etwas extra)
//   Weite bei vollem Lauf (RUN 1.5): Steigen 6/0.22 = 27 Frames, Fallen aus 79 px (FALL_GRAV 0.3) ca. 24 Frames
//     => ca. 51 Frames * 1.5 = ca. 75 px = ca. 9-10 Kacheln (Doppelsprung/Dash kommen obendrauf)
//   Setzt wie Bodenkontakt zurueck: djump=false, airDash=false; zusaetzlich cut=false, coyote=jbuf=0, gliding=false
//   Hitbox 8x4 (untere Haelfte der Kachel), Sprite 8x6 (gestaucht 8x3 fuer 10 Frames). Gegner ignorieren sie.
(function () {
  var S = G.sprite, LAUNCH = 6.0, SQUASH = 10;
  var up = S(['..oooo..', '.owwwwo.', 'oowwwwoo', '..dddd..', '.dddddd.', 'dddddddd']);
  var dn = S(['........', '........', '........', '.oooooo.', 'oowwwwoo', 'dddddddd']);

  G.entityTypes['+'] = function (x, y) {
    return {
      x: x, y: y + 4, w: 8, h: 4, t: 0, cd: 0,
      update: function () {
        var p = G.player;
        if (this.t > 0) this.t--;
        if (this.cd > 0) this.cd--;
        if (!p || p.dead || this.cd || !G.overlap(this, p)) return;
        var pogo = p.atk > 0 && p.atkDown && p.attackBox && p.attackBox() && G.overlap(p.attackBox(), this);
        var land = p.fallVy > 1 && p.y + p.h <= this.y + 5;
        if (!pogo && !land) return;
        if (pogo) p.pogo();
        p.slam = p.hold = 0;
        p.y = Math.min(p.y, this.y - p.h + 1);
        p.vy = -LAUNCH; p.cut = false; p.ground = false; p.coyote = p.jbuf = 0; p.gliding = false;
        p.djump = false; p.airDash = false;
        this.t = SQUASH; this.cd = 6;
        G.sfx('jump');
        G.fx.burst(this.x + 4, this.y, G.C.GLUT, 8, 1.6);
      },
      draw: function (ctx) {
        G.drawSprite(ctx, this.t > 0 ? dn : up, Math.round(this.x), y + 2);
      }
    };
  };
})();
