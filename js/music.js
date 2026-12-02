/* Lucky Draw background groove.
   An original 70s/80s disco-funk loop, synthesized live with Web Audio: no samples and no melodies
   taken from existing songs. It matches the feel of the reference mix the organisers picked
   (about 120 bpm, four-on-the-floor kick, octave-jumping bass, scratchy muted guitar, brass stabs).

   Form: an 8-bar loop (16 s at 120 bpm), Em7 | A7 | Em7 | A7 | Cmaj7 | B7 | Em7 | A7.
     bars 1–4  groove: drums, bass, guitar scratch, a brass stab leading into bar 5
     bars 5–8  same groove plus a string pad and a synth lead hook, snare fill into the top
   Every second time round the hook moves up an octave, so it doesn't feel like a short loop.

   Usage: const groove = LuckyMusic.create(ctx, destinationNode, startTime);
          then call groove.tick(untilTime) often (it schedules every 16th note up to untilTime).
   Works with a live AudioContext or an OfflineAudioContext. */
window.LuckyMusic = (() => {
  const BPM = 120, S16 = 60 / BPM / 4;
  const mtof = m => 440 * 2 ** ((m - 69) / 12);

  // chord voicings (around E4) and bass roots per bar
  const BARS = [
    { root: 40, chord: [64, 67, 71, 74] }, // Em7
    { root: 45, chord: [64, 67, 69, 73] }, // A7
    { root: 40, chord: [64, 67, 71, 74] }, // Em7
    { root: 45, chord: [64, 67, 69, 73] }, // A7
    { root: 48, chord: [64, 67, 71, 72] }, // Cmaj7
    { root: 47, chord: [63, 66, 69, 71] }, // B7
    { root: 40, chord: [64, 67, 71, 74] }, // Em7
    { root: 45, chord: [64, 67, 69, 73] }, // A7
  ];
  // bass: [step, interval above root, length in 16ths]; step 15 is a chromatic lead-in to the next root
  const BASS = [[0, 0, 2.5], [3, 12, .8], [6, 0, .8], [7, 12, .8], [10, 7, 1], [11, 12, .8], [14, 0, .8]];
  // guitar: accented chord scratches and muted "chk" ghosts on the 16ths in between
  const GTR_HIT = [6, 14], GTR_GHOST = [1, 3, 5, 9, 11, 13];
  // synth hook for bars 5–8: [bar, step, midi, length in 16ths]
  const HOOK = [
    [4, 0, 76, 2], [4, 2, 79, 1], [4, 3, 81, 2], [4, 6, 79, 1], [4, 8, 76, 2], [4, 11, 74, 1], [4, 12, 76, 3],
    [5, 0, 75, 2], [5, 2, 78, 1], [5, 4, 81, 2], [5, 6, 78, 1], [5, 8, 75, 3], [5, 12, 71, 3],
    [6, 0, 76, 1], [6, 3, 79, 1], [6, 4, 83, 2], [6, 6, 81, 1], [6, 7, 79, 1], [6, 8, 76, 2], [6, 10, 74, 1], [6, 11, 76, 3],
    [7, 0, 73, 2], [7, 2, 76, 1], [7, 4, 79, 2], [7, 6, 81, 4],
  ];

  function create(ctx, out, startTime) {
    let step = 0, loop = 0, nextT = startTime;
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

    function env(g, t, peak, attack, decay) {
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay);
    }
    function osc(type, freq, t, end, dest, detune = 0) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
      o.connect(dest); o.start(t); o.stop(end + .05); return o;
    }
    function noiseHit(t, type, freq, q, peak, decay) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
      env(g, t, peak, .002, decay);
      s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .8); s.stop(t + decay + .05);
    }

    const kick = t => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .11);
      g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.0001, t + .28);
      o.connect(g).connect(out); o.start(t); o.stop(t + .3);
    };
    const clap = (t, v = 1) => { [0, .011, .022].forEach(d => noiseHit(t + d, 'bandpass', 1500, 1.2, .28 * v, .09)); noiseHit(t + .03, 'bandpass', 1200, .8, .12 * v, .2); };
    const snare = (t, v) => { noiseHit(t, 'bandpass', 2200, .9, .25 * v, .1); const g = ctx.createGain(); env(g, t, .12 * v, .002, .07); g.connect(out); osc('triangle', 190, t, t + .1, g); };
    const hatClosed = (t, v) => noiseHit(t, 'highpass', 8000, .7, v, .03);
    const hatOpen = t => noiseHit(t, 'highpass', 6500, .7, .07, .2);

    // bass: saw + sine sub through a plucky low-pass
    function bass(m, t, len) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain(), end = t + len * S16;
      f.type = 'lowpass'; f.Q.value = 6;
      f.frequency.setValueAtTime(1600, t); f.frequency.exponentialRampToValueAtTime(260, t + .12);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.32, t + .006);
      g.gain.setValueAtTime(.3, end - .02); g.gain.exponentialRampToValueAtTime(.0001, end + .03);
      f.connect(g).connect(out);
      osc('sawtooth', mtof(m), t, end, f); osc('sine', mtof(m - 12), t, end, g);
    }
    // muted-guitar / clav scratch
    function guitar(chord, t, accent) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = accent ? 1400 : 2400; f.Q.value = 1.4;
      env(g, t, accent ? .09 : .035, .002, accent ? .09 : .025);
      f.connect(g).connect(out);
      chord.forEach((m, i) => osc('square', mtof(m), t + i * .004, t + .12, f));
      if (!accent) noiseHit(t, 'bandpass', 3000, 2, .03, .02);
    }
    // brass stab: detuned saws with a filter "blat"
    function brass(chord, t, len) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain(), end = t + len * S16;
      f.type = 'lowpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(3200, t + .05); f.frequency.exponentialRampToValueAtTime(1200, end);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.06, t + .02); g.gain.exponentialRampToValueAtTime(.0001, end + .08);
      f.connect(g).connect(out);
      chord.forEach(m => { osc('sawtooth', mtof(m), t, end + .1, f, -8); osc('sawtooth', mtof(m), t, end + .1, f, 8); });
    }
    // string pad for the second half, swells over the bar
    function pad(chord, t, dur) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'lowpass'; f.frequency.value = 1300;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.025, t + dur * .45); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      f.connect(g).connect(out);
      chord.forEach(m => { osc('sawtooth', mtof(m - 12), t, t + dur, f, -6); osc('sawtooth', mtof(m), t, t + dur, f, 6); });
    }
    // synth lead: square + octave sine, slight glide-in
    function lead(m, t, len) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain(), end = t + len * S16;
      f.type = 'lowpass'; f.frequency.value = 2600;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.07, t + .015);
      g.gain.setValueAtTime(.06, Math.max(t + .02, end - .03)); g.gain.exponentialRampToValueAtTime(.0001, end + .06);
      f.connect(g).connect(out);
      const o = osc('square', mtof(m), t, end + .06, f); o.frequency.setValueAtTime(mtof(m - .5), t); o.frequency.linearRampToValueAtTime(mtof(m), t + .04);
      osc('sine', mtof(m + 12), t, end + .06, g);
    }

    function play(i, t) {
      const b = i >> 4, s = i & 15, bar = BARS[b], next = BARS[(b + 1) % 8];
      const fill = b === 7 && s >= 12;
      // drums
      if (s % 4 === 0 && !fill) kick(t);
      if (s === 4 || s === 12) { if (!fill) clap(t); }
      if (fill) snare(t, .5 + (s - 12) * .17);
      if (s % 4 === 2) hatOpen(t); else hatClosed(t, s % 2 ? .03 : .045);
      // bass
      for (const [st, iv, len] of BASS) if (st === s) bass(bar.root + iv, t, len);
      if (s === 15) bass(next.root - 1, t, .8);
      // guitar
      if (GTR_HIT.includes(s)) guitar(bar.chord, t, true);
      else if (GTR_GHOST.includes(s)) guitar(bar.chord, t, false);
      // brass: stabs leading out of bar 4 into bar 5, and a hit on the top of the loop
      if (b === 3 && (s === 10 || s === 14)) brass(s === 10 ? bar.chord : next.chord, t, 1.5);
      if (b === 0 && s === 0 && loop > 0) brass(bar.chord, t, 2);
      // second half: pad + hook (an octave up every other loop)
      if (b >= 4 && s === 0) pad(bar.chord, t, 16 * S16);
      if (b >= 4) for (const [hb, hs, m, len] of HOOK) if (hb === b && hs === s) lead(m + (loop % 2 ? 12 : 0), t, len);
    }

    return {
      tick(until) {
        while (nextT < until) {
          play(step, nextT); nextT += S16;
          if (++step === 128) { step = 0; loop++; }
        }
      },
    };
  }
  return { create, BPM };
})();
