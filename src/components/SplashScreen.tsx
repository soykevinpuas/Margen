import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface SplashScreenProps {
  message?: string;
}

const PREMIUM_EASE = [0.22, 1, 0.36, 1] as const;

export const SplashScreen: React.FC<SplashScreenProps> = ({
  message = 'Cargando Margen...',
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      key="margen-splash"
      initial={{ opacity: 1 }}
      exit={{
        opacity: 0,
        scale: prefersReducedMotion ? 1 : 1.03,
        transition: { duration: 0.32, ease: [0.4, 0, 1, 1] },
      }}
      className="fixed inset-0 z-[100] bg-background flex flex-col items-center justify-center overflow-hidden select-none"
    >
      {/* Capa ambiental: grilla sutil con máscara radial */}
      <div
        className="absolute inset-0 opacity-[0.07] pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.65) 1px, transparent 0)',
          backgroundSize: '28px 28px',
          maskImage: 'radial-gradient(circle at center, black 25%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(circle at center, black 25%, transparent 72%)',
        }}
      />

      {/* Capa ambiental: halo luminoso respirando detrás del emblema */}
      <motion.div
        aria-hidden
        initial={{ opacity: 0, scale: 0.7 }}
        animate={
          prefersReducedMotion
            ? { opacity: 0.35, scale: 1 }
            : {
                opacity: [0.22, 0.42, 0.22],
                scale: [0.92, 1.08, 0.92],
              }
        }
        transition={{
          duration: 3.4,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute w-72 h-72 rounded-full blur-3xl pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--color-primary) 55%, transparent) 0%, transparent 70%)',
        }}
      />

      {/* Contenido central */}
      <div className="relative flex flex-col items-center gap-6 px-6">
        {/* Capa primaria: emblema geométrico "%" con borde giratorio y trazo SVG */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.78, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.55, ease: PREMIUM_EASE }}
          className="relative w-20 h-20 flex items-center justify-center"
        >
          {/* Anillo de expansión sutil al entrar */}
          {!prefersReducedMotion && (
            <motion.div
              initial={{ opacity: 0.65, scale: 0.85 }}
              animate={{ opacity: 0, scale: 1.55 }}
              transition={{ duration: 1.1, ease: PREMIUM_EASE, delay: 0.15 }}
              className="absolute inset-0 rounded-[24px] border border-primary/50 pointer-events-none"
            />
          )}

          {/* Contenedor con borde cónico luminoso */}
          <div className="relative w-20 h-20 rounded-[24px] p-[1.5px] overflow-hidden shadow-2xl shadow-primary/20">
            <motion.div
              aria-hidden
              animate={prefersReducedMotion ? undefined : { rotate: 360 }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'linear' }}
              className="absolute -inset-[50%] pointer-events-none"
              style={{
                background:
                  'conic-gradient(from 0deg, transparent 0deg, var(--color-primary) 90deg, #38bdf8 150deg, transparent 220deg)',
              }}
            />
            <div className="relative w-full h-full rounded-[22.5px] bg-surface/95 backdrop-blur-xl flex items-center justify-center border border-white/5">
              {/* Símbolo "%" vectorial con trazo dibujado */}
              <svg
                viewBox="0 0 48 48"
                className="w-10 h-10"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <linearGradient id="margenMarkGrad" x1="8" y1="40" x2="40" y2="8" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#10b981" />
                    <stop offset="1" stopColor="#38bdf8" />
                  </linearGradient>
                </defs>

                {/* Barra diagonal del % */}
                <motion.path
                  d="M12 36L36 12"
                  stroke="url(#margenMarkGrad)"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.5, ease: PREMIUM_EASE, delay: 0.12 }}
                />

                {/* Punto superior izquierdo */}
                <motion.circle
                  cx="15.5"
                  cy="15.5"
                  r="4.5"
                  stroke="url(#margenMarkGrad)"
                  strokeWidth="3.6"
                  initial={prefersReducedMotion ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 380,
                    damping: 22,
                    delay: 0.28,
                  }}
                />

                {/* Punto inferior derecho */}
                <motion.circle
                  cx="32.5"
                  cy="32.5"
                  r="4.5"
                  stroke="url(#margenMarkGrad)"
                  strokeWidth="3.6"
                  initial={prefersReducedMotion ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 380,
                    damping: 22,
                    delay: 0.36,
                  }}
                />
              </svg>
            </div>
          </div>
        </motion.div>

        {/* Capa secundaria: wordmark y subtítulo */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: PREMIUM_EASE, delay: 0.18 }}
          className="text-center space-y-1"
        >
          <h1 className="text-2xl font-headline font-extrabold tracking-tight text-on-surface">
            Margen
          </h1>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary/90">
            Ganancia real por lotes
          </p>
        </motion.div>

        {/* Barra de progreso con barrido luminoso + estado */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.3 }}
          className="flex flex-col items-center gap-2.5 w-44"
        >
          <div className="w-full h-1 rounded-full bg-surface-container-high/70 overflow-hidden relative">
            <motion.div
              aria-hidden
              initial={{ x: '-100%' }}
              animate={prefersReducedMotion ? { x: '0%' } : { x: ['-100%', '220%'] }}
              transition={{
                duration: 1.35,
                repeat: Infinity,
                ease: [0.45, 0, 0.55, 1],
              }}
              className="h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-primary to-sky-400"
            />
          </div>
          <span className="text-[11px] font-medium text-on-surface-variant">{message}</span>
        </motion.div>
      </div>
    </motion.div>
  );
};
