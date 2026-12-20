'use strict';

// ---------- WebAudio 合成音效 ----------
let audioCtx = null;
let soundOn = true;
let lastBreakSfx = 0;

function ensureAudio() {
  if (!soundOn) return null;
  if (!audioCtx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = AC ? new AC() : null;
    } catch (e) {
      audioCtx = null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    try { audioCtx.resume(); } catch (e) {}
  }
  return audioCtx;
}

function playTone(freq, dur, type, vol, slideTo) {
  const ac = ensureAudio();
  if (!ac) return;
  try {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.15, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g);
    g.connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur + 0.02);
  } catch (e) {}
}

function playNoise(dur, vol, cutoff) {
  const ac = ensureAudio();
  if (!ac) return;
  try {
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff || 800, ac.currentTime);
    const g = ac.createGain();
    g.gain.setValueAtTime(vol || 0.25, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(f);
    f.connect(g);
    g.connect(ac.destination);
    src.start();
  } catch (e) {}
}

function sfxFire() {
  playNoise(0.16, 0.22, 1600);
  playTone(200, 0.16, 'triangle', 0.14, 80);
}

function sfxBoom(R) {
  const v = Math.min(0.5, 0.28 + R / 400);
  playNoise(0.5, v, 420);
  playTone(85, 0.42, 'sine', v, 38);
}

function sfxBreak() {
  const now = performance.now();
  if (now - lastBreakSfx < 55) return;
  lastBreakSfx = now;
  playTone(150 + Math.random() * 90, 0.09, 'square', 0.06, 70);
}

function sfxWin() {
  const notes = [523, 659, 784, 1046];
  notes.forEach((f, i) => {
    setTimeout(() => playTone(f, 0.2, 'triangle', 0.16), i * 120);
  });
}
