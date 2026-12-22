/**
 * Sintetiza un sound FX sutil y elegante para el SplashScreen usando Web Audio API.
 * Sin archivos externos ni latencia de red; se desactiva en silencio si el navegador
 * bloquea el autoplay antes de una interacción del usuario.
 */

interface WindowWithAudio extends Window {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as WindowWithAudio;
  return w.AudioContext || w.webkitAudioContext || null;
}

function scheduleChime(ctx: AudioContext): number {
  const now = ctx.currentTime + 0.03;

  // Filtro paso-bajo suave para que el timbre suene cálido y cristalino (nunca chillón)
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2400, now);
  filter.Q.setValueAtTime(0.7, now);

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.linearRampToValueAtTime(0.09, now + 0.04);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

  filter.connect(master);
  master.connect(ctx.destination);

  const playTone = (
    freq: number,
    startOffset: number,
    duration: number,
    peakGain: number,
    type: OscillatorType = 'sine'
  ) => {
    const t0 = now + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.022);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    gain.connect(filter);

    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  };

  // Base cálida muy sutil (D4)
  playTone(293.66, 0.0, 1.15, 0.22, 'sine');

  // Nota 1 (D5) sincronizada con el primer pulso del monograma "%"
  playTone(587.33, 0.04, 0.85, 0.55, 'sine');
  playTone(1174.66, 0.04, 0.5, 0.12, 'triangle');

  // Nota 2 (A5 — quinta justa ascendente, limpia y moderna)
  playTone(880.0, 0.2, 1.05, 0.65, 'sine');
  playTone(1760.0, 0.2, 0.6, 0.1, 'sine');

  return 1500;
}

/**
 * Reproduce el chime del splash y devuelve una función de limpieza.
 * Si el navegador bloquea autoplay, escucha un toque único mientras el splash siga montado.
 */
export function playSplashChime(): () => void {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return () => {};

  let ctx: AudioContext | null = null;
  let closed = false;
  let played = false;
  let closeTimer: number | null = null;

  const cleanup = () => {
    closed = true;
    window.removeEventListener('pointerdown', handleUnlock);
    window.removeEventListener('keydown', handleUnlock);
    if (closeTimer !== null) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
    }
    if (ctx && !played) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  };

  const triggerPlay = () => {
    if (closed || played || !ctx) return;
    played = true;
    window.removeEventListener('pointerdown', handleUnlock);
    window.removeEventListener('keydown', handleUnlock);
    try {
      const durationMs = scheduleChime(ctx);
      const activeCtx = ctx;
      closeTimer = window.setTimeout(() => {
        activeCtx.close().catch(() => {});
      }, durationMs);
    } catch {
      ctx.close().catch(() => {});
    }
  };

  const handleUnlock = () => {
    if (closed || played || !ctx) return;
    ctx
      .resume()
      .then(() => {
        if (ctx?.state === 'running') {
          triggerPlay();
        }
      })
      .catch(() => {});
  };

  try {
    ctx = new Ctor();
    if (ctx.state === 'running') {
      triggerPlay();
    } else {
      ctx
        .resume()
        .then(() => {
          if (!closed && ctx?.state === 'running') {
            triggerPlay();
          } else if (!closed && !played) {
            window.addEventListener('pointerdown', handleUnlock, { once: true, passive: true });
            window.addEventListener('keydown', handleUnlock, { once: true, passive: true });
          }
        })
        .catch(() => {
          if (!closed && !played) {
            window.addEventListener('pointerdown', handleUnlock, { once: true, passive: true });
            window.addEventListener('keydown', handleUnlock, { once: true, passive: true });
          }
        });
    }
  } catch {
    return () => {};
  }

  return cleanup;
}
