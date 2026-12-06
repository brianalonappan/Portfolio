// Background music for the portfolio.
// Generated live with the Web Audio API, so there is no audio file to host or license.
// A small speaker button (bottom right) mutes and unmutes it. The choice is remembered.
// Browsers block sound until the visitor clicks or presses a key once, so music starts then.
(function () {
  'use strict';

  var PREF_KEY = 'portfolio-music';          // 'off' when the visitor muted it (localStorage)
  var POS_KEY = 'portfolio-music-pos';       // where in the loop we were (sessionStorage)

  var BPM = 78;
  var STEP = 60 / BPM / 2;                   // one eighth note, in seconds
  var BAR_STEPS = 8;
  var LOOP_STEPS = BAR_STEPS * 4;
  var VOLUME = 0.5;

  // Four chords (C maj7, A min7, F maj7, G 6), one per bar. Notes are MIDI numbers.
  var CHORDS = [
    { bass: 48, pad: [55, 59, 64], pool: [64, 67, 71, 72, 76] },
    { bass: 45, pad: [57, 60, 64], pool: [64, 67, 69, 72, 76] },
    { bass: 41, pad: [57, 60, 65], pool: [65, 69, 72, 76, 77] },
    { bass: 43, pad: [55, 59, 62], pool: [62, 67, 71, 74, 76] }
  ];
  var ARP = [0, 2, 1, 3, 2, 4, 3, 1];        // which pool note on each eighth of a bar

  function load(store, key) {
    try { return window[store].getItem(key); } catch (e) { return null; }
  }
  function save(store, key, value) {
    try { window[store].setItem(key, value); } catch (e) { /* storage blocked: fine */ }
  }

  var wanted = load('localStorage', PREF_KEY) !== 'off';
  var ctx = null, master = null, bus = null;
  var timer = null, nextTime = 0, step = 0;
  var button = null;
  var onStarted = function () {};
  var AudioCtx = window.AudioContext || window.webkitAudioContext;

  function hz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  function setup() {
    if (ctx || !AudioCtx) return;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // Soft tone plus a gentle echo.
    bus = ctx.createGain();
    var lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 2200;
    var echo = ctx.createDelay(1.0);
    echo.delayTime.value = STEP * 3;
    var feedback = ctx.createGain();
    feedback.gain.value = 0.32;
    var echoMix = ctx.createGain();
    echoMix.gain.value = 0.4;
    bus.connect(lowpass);
    lowpass.connect(master);
    lowpass.connect(echo);
    echo.connect(feedback);
    feedback.connect(echo);
    echo.connect(echoMix);
    echoMix.connect(master);
  }

  function tone(freq, type, start, attack, length, peak, detune) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    if (detune) osc.detune.value = detune;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(start);
    osc.stop(start + length + 0.05);
  }

  function playStep(s, when) {
    var bar = Math.floor(s / BAR_STEPS) % CHORDS.length;
    var inBar = s % BAR_STEPS;
    var chord = CHORDS[bar];
    var barLen = STEP * BAR_STEPS;

    if (inBar === 0) {
      chord.pad.forEach(function (n) {
        tone(hz(n), 'sine', when, 0.9, barLen + 0.5, 0.05, -4);
        tone(hz(n), 'sine', when, 0.9, barLen + 0.5, 0.05, 4);
      });
    }
    if (inBar === 0 || inBar === 4) {
      tone(hz(chord.bass), 'sine', when, 0.03, STEP * 4, 0.16, 0);
    }
    var note = chord.pool[ARP[inBar]];
    var vel = 0.07 + Math.random() * 0.03;
    tone(hz(note), 'triangle', when, 0.012, 1.1, vel, 0);
  }

  function schedule() {
    if (!ctx) return;
    while (nextTime < ctx.currentTime + 0.35) {
      playStep(step, nextTime);
      step = (step + 1) % LOOP_STEPS;
      nextTime += STEP;
    }
  }

  function startPosition() {
    // Pick up roughly where the loop was when the last page closed.
    var raw = load('sessionStorage', POS_KEY);
    if (!raw) return 0;
    var parts = raw.split(':');
    var s = parseInt(parts[0], 10), t = parseInt(parts[1], 10);
    if (isNaN(s) || isNaN(t)) return 0;
    var moved = Math.floor(Math.max(0, Date.now() - t) / 1000 / STEP);
    return (s + moved) % LOOP_STEPS;
  }

  function play() {
    if (!AudioCtx) return;
    setup();
    var begin = function () {
      if (!wanted) return;
      if (timer === null) {
        step = startPosition();
        nextTime = ctx.currentTime + 0.1;
        timer = setInterval(schedule, 100);
        schedule();
      }
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + 1.5);
      onStarted();
    };
    if (ctx.state === 'suspended') {
      ctx.resume().then(begin, function () { /* needs a click first */ });
    } else {
      begin();
    }
  }

  function stop() {
    if (!ctx) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
    var c = ctx;
    setTimeout(function () {
      if (!wanted && timer !== null) { clearInterval(timer); timer = null; }
      if (!wanted && c.state === 'running') c.suspend();
    }, 500);
  }

  function savePosition() {
    save('sessionStorage', POS_KEY, step + ':' + Date.now());
  }

  // ----- The button -----
  var ICON_ON =
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  var ICON_OFF =
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';

  function paint() {
    if (!button) return;
    button.innerHTML = wanted ? ICON_ON : ICON_OFF;
    button.setAttribute('aria-pressed', wanted ? 'true' : 'false');
    var label = wanted ? 'Mute background music' : 'Play background music';
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  function buildButton() {
    var style = document.createElement('style');
    style.textContent =
      '#music-toggle{position:fixed;right:14px;bottom:14px;z-index:60;width:44px;height:44px;' +
      'border-radius:50%;border:3px solid #fff;background:#23306b;color:#fff;cursor:pointer;' +
      'display:flex;align-items:center;justify-content:center;padding:0;' +
      'box-shadow:0 3px 0 rgba(0,0,0,.25);font:inherit}' +
      '#music-toggle:hover{filter:brightness(1.15)}' +
      '@media(max-width:700px){#music-toggle{bottom:104px;right:10px;width:40px;height:40px}}' +
      '#music-toggle:focus-visible{outline:3px solid #ffd23f;outline-offset:2px}';
    document.head.appendChild(style);

    button = document.createElement('button');
    button.id = 'music-toggle';
    button.type = 'button';
    button.addEventListener('click', function () {
      wanted = !wanted;
      save('localStorage', PREF_KEY, wanted ? 'on' : 'off');
      paint();
      if (wanted) play(); else stop();
      // Give the keyboard back to the game so Enter and Space do not toggle the music.
      button.blur();
    });
    paint();
    document.body.appendChild(button);
  }

  function init() {
    if (!AudioCtx) return;      // very old browser: no button, no music
    buildButton();

    // Start on the first click, tap or key press (browsers require one).
    var unlock = function (e) {
      if (e && e.target === button) return;     // the button handles itself
      if (wanted) play();
    };
    var events = ['pointerdown', 'keydown', 'touchstart'];
    onStarted = function () {
      events.forEach(function (n) { window.removeEventListener(n, unlock, true); });
      onStarted = function () {};
    };
    events.forEach(function (n) { window.addEventListener(n, unlock, true); });

    // If the visitor already clicked on an earlier page, try to carry on right away.
    if (wanted && load('sessionStorage', POS_KEY)) play();

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        savePosition();
        if (ctx && ctx.state === 'running') ctx.suspend();
      } else if (wanted && ctx) {
        ctx.resume();
      }
    });
    window.addEventListener('pagehide', savePosition);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
