// Procedural WebAudio sound effects synthesizer (zero external audio files).

export function createAudioEngine() {
  let ctx = null;
  let noiseBuffer = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        ctx = new AudioCtor();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!noiseBuffer && ctx) {
      const length = Math.floor(ctx.sampleRate * 1.5);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let s = 2463534242;
      for (let i = 0; i < length; i += 1) {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        data[i] = ((s >>> 0) / 4294967295) * 2 - 1;
      }
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function scheduleWhistleBurst(audioCtx, startTime, duration, pitchHz = 2760) {
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(pitchHz, startTime);
    osc2.frequency.setValueAtTime(pitchHz * 1.07, startTime);

    // Referee pea-whistle trill modulation
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(36, startTime);
    lfoGain.gain.setValueAtTime(95, startTime);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(pitchHz, startTime);
    filter.Q.setValueAtTime(3.2, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(0.11, startTime + 0.02);
    gain.gain.setValueAtTime(0.1, startTime + Math.max(0.03, duration - 0.04));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc1.start(startTime);
    osc2.start(startTime);
    lfo.start(startTime);
    osc1.stop(startTime + duration + 0.02);
    osc2.stop(startTime + duration + 0.02);
    lfo.stop(startTime + duration + 0.02);
  }

  function playWhistle(pattern = 'kickoff') {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime + 0.01;
    if (pattern === 'fulltime') {
      scheduleWhistleBurst(audioCtx, now, 0.16, 2820);
      scheduleWhistleBurst(audioCtx, now + 0.24, 0.16, 2820);
      scheduleWhistleBurst(audioCtx, now + 0.48, 0.52, 2720);
    } else if (pattern === 'goal') {
      scheduleWhistleBurst(audioCtx, now, 0.34, 2880);
    } else {
      scheduleWhistleBurst(audioCtx, now, 0.24, 2780);
    }
  }

  function playKick(intensity = 0.6) {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    const base = 135 + intensity * 45;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.095);

    const vol = 0.14 + intensity * 0.1;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  function playShot(charge = 0.7) {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    // Punchy low leather thump
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(185 + charge * 70, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);

    gain.gain.setValueAtTime(0.24 + charge * 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.19);

    // Crisp boot snap noise burst
    if (noiseBuffer) {
      const src = audioCtx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920 + charge * 400, now);
      bp.Q.setValueAtTime(1.4, now);
      const nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(0.09, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(audioCtx.destination);
      src.start(now);
      src.stop(now + 0.08);
    }
  }

  function playPostClang(strength = 0.8) {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const freqs = [440, 712, 1185];
    for (let i = 0; i < freqs.length; i += 1) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freqs[i], now);
      gain.gain.setValueAtTime((0.12 / (i + 1)) * Math.max(0.4, strength), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34 - i * 0.06);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  function playTackle() {
    const audioCtx = ensureContext();
    if (!audioCtx || !noiseBuffer) return;
    const now = audioCtx.currentTime;
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.14);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(now);
    src.stop(now + 0.16);
  }

  function playCrowdCheer(duration = 1.45, intensity = 0.18) {
    const audioCtx = ensureContext();
    if (!audioCtx || !noiseBuffer) return;
    const now = audioCtx.currentTime;

    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.linearRampToValueAtTime(1180, now + 0.32);
    filter.frequency.linearRampToValueAtTime(760, now + duration);
    filter.Q.setValueAtTime(0.75, now);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(intensity, now + 0.16);
    gain.gain.setValueAtTime(intensity * 0.9, now + duration * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  function playGoalJingle(isPlayerTeam) {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    playWhistle('goal');
    playCrowdCheer(1.65, isPlayerTeam ? 0.2 : 0.14);

    // Bright upbeat fanfare triad for Foxes, cool dramatic motif for Herons
    const notes = isPlayerTeam
      ? [
          { f: 523.25, t: 0.06, d: 0.14 },
          { f: 659.25, t: 0.2, d: 0.14 },
          { f: 783.99, t: 0.34, d: 0.16 },
          { f: 1046.5, t: 0.5, d: 0.42 },
        ]
      : [
          { f: 440, t: 0.06, d: 0.15 },
          { f: 523.25, t: 0.22, d: 0.15 },
          { f: 392, t: 0.38, d: 0.38 },
        ];

    const now = audioCtx.currentTime;
    for (const n of notes) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      gain.gain.setValueAtTime(0.0001, now + n.t);
      gain.gain.linearRampToValueAtTime(0.11, now + n.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.03);
    }
  }

  function playBounce() {
    playKick(0.22);
  }

  return {
    unlock,
    toggleMute,
    isMuted,
    playWhistle,
    playKick,
    playShot,
    playPostClang,
    playTackle,
    playCrowdCheer,
    playGoalJingle,
    playBounce,
  };
}
