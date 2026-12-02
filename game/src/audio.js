// A tiny WebAudio synth: every sound is an oscillator or a filtered noise burst shaped
// by an envelope, so the game ships no audio files. The context is created lazily on
// the first user gesture, as browsers require; before that, and in screenshot scenes,
// every call is a no-op.

export function createAudio() {
  let context = null;
  let master = null;

  const ensure = () => {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.15;
    master.connect(context.destination);
    return true;
  };

  const tone = (frequency, seconds, type, slideTo, delay = 0) => {
    if (!ensure()) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(1, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  };

  const noise = (seconds, cutoff, delay = 0) => {
    if (!ensure()) return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.value = 0.8;
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
  };

  return {
    unlock: ensure,
    plant() { noise(0.08, 700); tone(180, 0.07, 'square', 90); },
    water() { noise(0.22, 2400); },
    harvest() { tone(784, 0.09, 'sine'); tone(988, 0.09, 'sine', null, 0.07); tone(1319, 0.14, 'sine', null, 0.14); },
    shoo() { tone(300, 0.08, 'triangle', 520); },
    buy() { tone(1200, 0.05, 'square'); tone(1600, 0.07, 'square', null, 0.05); },
    dayEnd() { tone(880, 0.1, 'sine', 990); tone(1175, 0.16, 'sine', 1320, 0.1); },
    seasonEnd() { tone(523, 0.12, 'triangle'); tone(659, 0.12, 'triangle', null, 0.11); tone(784, 0.12, 'triangle', null, 0.22); tone(1047, 0.3, 'triangle', null, 0.33); },
  };
}
