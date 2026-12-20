import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface SplashScreenProps {
  message?: string;
}

const EXPO_OUT = [0.19, 1, 0.22, 1] as const;
const SHUTTER_EXIT = [0.76, 0, 0.24, 1] as const;
const WORDMARK = ['M', 'A', 'R', 'G', 'E', 'N'] as const;

export const SplashScreen: React.FC<SplashScreenProps> = ({
  message = 'SINCRONIZANDO FIFO',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [pct, setPct] = useState(prefersReducedMotion ? 100 : 0);

  // Contador tabular de precisión sincronizado con la entrada (00.0% -> 100.0%)
  useEffect(() => {
    if (prefersReducedMotion) {
      setPct(100);
      return;
    }
    let rafId = 0;
    const duration = 1350;
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Curva expo-out para arranque veloz y aterrizaje milimétrico
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      setPct(eased * 100);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [prefersReducedMotion]);

  return (
    <motion.div
      key="margen-splash"
      initial={{ opacity: 1 }}
      exit={
        prefersReducedMotion
          ? { opacity: 0, transition: { duration: 0.2 } }
          : {
              clipPath: 'inset(0% 0% 100% 0%)',
              transition: { duration: 0.52, ease: SHUTTER_EXIT },
            }
      }
      style={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      className="fixed inset-0 z-[100] bg-[#050608] text-[#f8fafc] flex flex-col justify-between overflow-hidden select-none"
    >
      {/* Líneas guía arquitectónicas de 1px (corte de precisión) */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <motion.div
          initial={prefersReducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.65, ease: EXPO_OUT }}
          className="absolute left-0 right-0 top-1/2 h-px bg-white/[0.06] origin-center"
        />
        <motion.div
          initial={prefersReducedMotion ? { scaleY: 1 } : { scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 0.65, ease: EXPO_OUT, delay: 0.05 }}
          className="absolute top-0 bottom-0 left-1/2 w-px bg-white/[0.06] origin-center"
        />
      </div>

      {/* Marcas de encuadre en las 4 esquinas */}
      <div aria-hidden className="pointer-events-none absolute inset-5 sm:inset-8">
        <motion.span
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: -6, y: -6 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ duration: 0.45, ease: EXPO_OUT }}
          className="absolute top-0 left-0 w-3.5 h-3.5 border-t border-l border-white/25"
        />
        <motion.span
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 6, y: -6 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ duration: 0.45, ease: EXPO_OUT }}
          className="absolute top-0 right-0 w-3.5 h-3.5 border-t border-r border-white/25"
        />
        <motion.span
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: -6, y: 6 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ duration: 0.45, ease: EXPO_OUT }}
          className="absolute bottom-0 left-0 w-3.5 h-3.5 border-b border-l border-white/25"
        />
        <motion.span
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 6, y: 6 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ duration: 0.45, ease: EXPO_OUT }}
          className="absolute bottom-0 right-0 w-3.5 h-3.5 border-b border-r border-white/25"
        />
      </div>

      {/* Banda superior minimalista */}
      <motion.div
        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EXPO_OUT, delay: 0.08 }}
        className="relative z-10 flex items-center justify-between px-8 sm:px-12 pt-8 sm:pt-11 text-[10px] font-mono uppercase tracking-[0.24em] text-white/40"
      >
        <span>SYS // FIFO</span>
        <span className="flex items-center gap-2">
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: 'var(--color-primary)' }}
          />
          MXN · NETO
        </span>
      </motion.div>

      {/* Pieza central: Monograma "%" de corte diagonal + Tipografía cinética enmascarada */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6">
        <div className="flex flex-col items-center gap-6">
          {/* Monograma geométrico "%" sin cajas ni brillos genéricos */}
          <svg
            viewBox="0 0 96 96"
            className="w-20 h-20 sm:w-24 sm:h-24 overflow-visible"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Corte diagonal principal (el filo del margen) */}
            <motion.line
              x1="18"
              y1="78"
              x2="78"
              y2="18"
              stroke="#f8fafc"
              strokeWidth="5.5"
              strokeLinecap="square"
              initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.46, ease: EXPO_OUT, delay: 0.05 }}
            />

            {/* Bloque superior izquierdo (Ingreso bruto — blanco puro) */}
            <motion.circle
              cx="27"
              cy="27"
              r="10.5"
              fill="#f8fafc"
              initial={
                prefersReducedMotion
                  ? { scale: 1, opacity: 1 }
                  : { scale: 0, opacity: 0, x: -8, y: -8 }
              }
              animate={{ scale: 1, opacity: 1, x: 0, y: 0 }}
              transition={{ duration: 0.42, ease: EXPO_OUT, delay: 0.22 }}
            />

            {/* Bloque inferior derecho (Ganancia neta — color acento real) */}
            <motion.circle
              cx="69"
              cy="69"
              r="10.5"
              style={{ fill: 'var(--color-primary)' }}
              initial={
                prefersReducedMotion
                  ? { scale: 1, opacity: 1 }
                  : { scale: 0, opacity: 0, x: 8, y: 8 }
              }
              animate={{ scale: 1, opacity: 1, x: 0, y: 0 }}
              transition={{ duration: 0.42, ease: EXPO_OUT, delay: 0.3 }}
            />
          </svg>

          {/* Wordmark MARGEN revelándose detrás de máscara rígida letra por letra */}
          <div className="flex flex-col items-center gap-2.5">
            <div className="overflow-hidden flex items-center gap-[0.18em] sm:gap-[0.22em] pl-[0.18em]">
              {WORDMARK.map((char, idx) => (
                <motion.span
                  key={idx}
                  initial={
                    prefersReducedMotion
                      ? { y: '0%', opacity: 1 }
                      : { y: '115%', opacity: 0 }
                  }
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{
                    duration: 0.52,
                    ease: EXPO_OUT,
                    delay: 0.22 + idx * 0.038,
                  }}
                  className="inline-block text-3xl sm:text-4xl font-headline font-black tracking-tight text-white leading-none"
                >
                  {char}
                </motion.span>
              ))}
            </div>

            {/* Línea de corte fina bajo el título */}
            <motion.div
              initial={prefersReducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.55, ease: EXPO_OUT, delay: 0.35 }}
              className="w-28 h-[1.5px] origin-left"
              style={{ backgroundColor: 'var(--color-primary)' }}
            />
          </div>
        </div>
      </div>

      {/* Banda inferior: telemetría y contador numérico exacto 00.0% -> 100.0% */}
      <div className="relative z-10 px-8 sm:px-12 pb-8 sm:pb-11 space-y-2.5">
        <div className="flex items-end justify-between font-mono">
          <span className="text-[10px] uppercase tracking-[0.22em] text-white/45 truncate pr-4">
            {message}
          </span>
          <span
            className="text-lg sm:text-xl font-bold tabular-nums leading-none"
            style={{ color: 'var(--color-primary)' }}
          >
            {pct.toFixed(1)}%
          </span>
        </div>

        {/* Barra milimétrica de 1px sincronizada al porcentaje real */}
        <div className="w-full h-[1.5px] bg-white/10 overflow-hidden">
          <div
            className="h-full origin-left transition-none"
            style={{
              width: `${pct}%`,
              backgroundColor: 'var(--color-primary)',
            }}
          />
        </div>
      </div>
    </motion.div>
  );
};
