import React, { useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { playSplashChime } from '../lib/splashSound';

interface SplashScreenProps {
  message?: string;
}

const EXPO_OUT = [0.19, 1, 0.22, 1] as const;
const SHUTTER_EXIT = [0.76, 0, 0.24, 1] as const;
const WORDMARK = ['M', 'A', 'R', 'G', 'E', 'N'] as const;

export const SplashScreen: React.FC<SplashScreenProps> = ({
  message = 'Sincronizando negocio...',
}) => {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    return playSplashChime();
  }, []);

  return (
    <motion.div
      key="margen-splash"
      initial={{ opacity: 1 }}
      exit={
        prefersReducedMotion
          ? { opacity: 0, transition: { duration: 0.2 } }
          : {
              clipPath: 'inset(0% 0% 100% 0%)',
              transition: { duration: 0.5, ease: SHUTTER_EXIT },
            }
      }
      style={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      className="fixed inset-0 z-[100] bg-[#050608] text-[#f8fafc] flex flex-col items-center justify-center overflow-hidden select-none px-6"
    >
      <div className="flex flex-col items-center gap-6">
        {/* Monograma geométrico "%" limpio */}
        <svg
          viewBox="0 0 96 96"
          className="w-20 h-20 sm:w-24 sm:h-24 overflow-visible"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Corte diagonal principal */}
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
            transition={{ duration: 0.45, ease: EXPO_OUT, delay: 0.04 }}
          />

          {/* Círculo superior izquierdo */}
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
            transition={{ duration: 0.4, ease: EXPO_OUT, delay: 0.2 }}
          />

          {/* Círculo inferior derecho con tu color principal */}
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
            transition={{ duration: 0.4, ease: EXPO_OUT, delay: 0.28 }}
          />
        </svg>

        {/* Wordmark MARGEN + texto de sincronización con pulso luminoso abajo */}
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="overflow-hidden flex items-center justify-center gap-[0.18em] sm:gap-[0.22em]">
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
                  duration: 0.48,
                  ease: EXPO_OUT,
                  delay: 0.18 + idx * 0.035,
                }}
                className="inline-block text-3xl sm:text-4xl font-headline font-black tracking-tight text-white leading-none"
              >
                {char}
              </motion.span>
            ))}
          </div>

          <motion.p
            initial={prefersReducedMotion ? { opacity: 0.85 } : { opacity: 0, y: 6 }}
            animate={
              prefersReducedMotion
                ? { opacity: 0.85, y: 0 }
                : {
                    opacity: [0.45, 1, 0.45],
                    y: 0,
                    textShadow: [
                      '0 0 0px rgba(255,255,255,0)',
                      '0 0 14px color-mix(in srgb, var(--color-primary) 75%, white 25%)',
                      '0 0 0px rgba(255,255,255,0)',
                    ],
                  }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.25 }
                : {
                    y: { duration: 0.4, ease: EXPO_OUT, delay: 0.32 },
                    opacity: {
                      duration: 1.6,
                      repeat: Infinity,
                      ease: 'easeInOut',
                      delay: 0.32,
                    },
                    textShadow: {
                      duration: 1.6,
                      repeat: Infinity,
                      ease: 'easeInOut',
                      delay: 0.32,
                    },
                  }
            }
            className="text-[11px] font-medium tracking-[0.18em] indent-[0.18em] text-center uppercase text-white/80"
          >
            {message}
          </motion.p>
        </div>
      </div>
    </motion.div>
  );
};
