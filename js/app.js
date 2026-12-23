'use strict';
// App-Verhalten (Capacitor): Android-Zurueck-Taste und Pause, wenn die App in den Hintergrund geht.
(function () {
  function inGame() { return G.state === 'play' && !(G.hud && G.hud.win); }

  // App verlassen (Home-Taste, Anruf, Benachrichtigung) -> Spiel pausieren
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && inGame() && G.save && G.save.write) G.save.write(); // Statistik/Fortschritt beim Verlassen der App sichern
    if (document.hidden && inGame() && G.menu && G.menu.pause) G.menu.pause();
  });

  // Vibration (Capacitor Haptics, sonst navigator.vibrate): Treffer kurz, eigener Schaden kraeftig
  var VK = 'glutlicht.vib';
  try { G.vib = localStorage.getItem(VK) !== '0'; } catch (e) { G.vib = true; }
  G.toggleVib = function () { G.vib = !G.vib; try { localStorage.setItem(VK, G.vib ? '1' : '0'); } catch (e) {} if (G.vib) buzz('hit'); };
  var HP = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
  var STYLE = { hurt: 'HEAVY', hit: 'LIGHT' }, MS = { hurt: 40, hit: 12 };
  function buzz(name) {
    if (!G.vib || !STYLE[name]) return;
    try { if (HP && HP.impact) HP.impact({ style: STYLE[name] }); else if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(MS[name]); } catch (e) {}
  }
  var sfx = G.sfx;
  if (sfx) G.sfx = function (name) { buzz(name); return sfx.apply(this, arguments); };

  // Android-Zurueck-Taste: Spiel -> Pause, Pause -> weiter, Titel -> App schliessen
  var App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (!App || !App.addListener) return; // im Browser nicht vorhanden
  App.addListener('backButton', function () {
    if (inGame()) G.menu.pause();
    else if (G.state === 'pause') G.menu.resume();
    else if (G.state === 'title') App.exitApp();
    else if (G.menu && G.menu.toTitle) G.menu.toTitle();
  });
})();
