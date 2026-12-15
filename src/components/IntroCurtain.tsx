import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface IntroCurtainProps {
  onComplete: () => void;
}

const FIRST_NAME = ['I', 'T', 'A', 'L', 'O'];
const LAST_NAME = ['B', 'E', 'L', 'M', 'O', 'N', 'T', 'E'];

export function IntroCurtain({ onComplete }: IntroCurtainProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 7.2s active cinematic sequence + 0.8s smooth fade = 8.0s total
    const duration = prefersReduced ? 600 : 7200;
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, duration);

    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence onExitComplete={onComplete}>
      {visible && (
        <motion.div
          key="intro-curtain"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: 1.02,
            transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] },
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#040406] px-4 sm:px-10 select-none overflow-hidden"
          style={{ willChange: 'opacity, transform' }}
          aria-label="Abertura cinematográfica Italo Belmonte"
        >
          {/* GPU-only atmospheric crimson glow */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: [0, 0.55, 0.72, 0.55], scale: [0.8, 1, 1.08, 1.04] }}
            transition={{ duration: 7.2, times: [0, 0.3, 0.72, 1], ease: 'easeInOut' }}
            className="absolute w-[min(90vw,780px)] h-[min(90vw,780px)] rounded-full pointer-events-none"
            style={{
              willChange: 'transform, opacity',
              background:
                'radial-gradient(circle, rgba(158, 27, 36, 0.22) 0%, rgba(158, 27, 36, 0.05) 45%, transparent 72%)',
            }}
          />

          {/* Center Grand & Unconstrained Name Stage */}
          <div className="relative z-10 w-full flex flex-col items-center justify-center text-center">
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: [0, 0.85, 0.85, 0.5], y: [8, 0, 0, -2] }}
              transition={{ duration: 5.5, delay: 0.3, times: [0, 0.22, 0.75, 1], ease: 'easeOut' }}
              className="mb-5 sm:mb-7 text-[10px] sm:text-xs tracking-[0.34em] uppercase text-[#8A8882]"
              style={{ willChange: 'transform, opacity' }}
            >
              Cada silêncio guarda um nome
            </motion.p>

            {/* Grand, Free, Full-Width Responsive Typography */}
            <div
              className="w-full flex flex-wrap items-center justify-center gap-x-5 sm:gap-x-10 md:gap-x-14 gap-y-2"
              aria-label="Italo Belmonte"
            >
              <div className="flex items-center justify-center">
                {FIRST_NAME.map((char, index) => (
                  <motion.span
                    key={`fn-${index}`}
                    initial={{ opacity: 0, y: 18, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      duration: 0.65,
                      delay: 1.2 + index * 0.16,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="inline-block font-display font-medium text-[#F2EFE9] tracking-[0.14em] sm:tracking-[0.18em] leading-[0.95] text-[clamp(2.65rem,9vw,7.75rem)]"
                    style={{ willChange: 'transform, opacity' }}
                  >
                    {char}
                  </motion.span>
                ))}
              </div>

              <div className="flex items-center justify-center">
                {LAST_NAME.map((char, index) => (
                  <motion.span
                    key={`ln-${index}`}
                    initial={{ opacity: 0, y: 18, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      duration: 0.65,
                      delay: 2.15 + index * 0.16,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="inline-block font-display font-medium text-[#F2EFE9] tracking-[0.14em] sm:tracking-[0.18em] leading-[0.95] text-[clamp(2.65rem,9vw,7.75rem)]"
                    style={{ willChange: 'transform, opacity' }}
                  >
                    {char}
                  </motion.span>
                ))}
              </div>
            </div>

            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 1.2, delay: 4.05, ease: [0.16, 1, 0.3, 1] }}
              className="mt-6 sm:mt-8 h-px w-52 sm:w-80 origin-center bg-gradient-to-r from-transparent via-[#B91C1C] to-transparent"
              style={{ willChange: 'transform, opacity' }}
            />

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 4.75, ease: [0.16, 1, 0.3, 1] }}
              className="mt-5 font-display italic text-lg sm:text-2xl md:text-3xl text-[#C8C4BC] tracking-wide"
              style={{ willChange: 'transform, opacity' }}
            >
              Terror Psicológico · Drama Literário
            </motion.p>
          </div>

          {/* Bottom Bar: Left subtle progress hairline + Right Enter button */}
          <div className="fixed bottom-6 inset-x-6 sm:bottom-9 sm:inset-x-10 z-20 flex items-center justify-between gap-4">
            <div className="w-24 sm:w-36 h-[2px] rounded-full bg-[#171820] overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 7.2, ease: 'linear' }}
                className="h-full w-full origin-left bg-[#9E1B24]"
                style={{ willChange: 'transform' }}
              />
            </div>

            <motion.button
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.85, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => setVisible(false)}
              className="btn-obsidian group inline-flex items-center gap-2.5 px-6 py-2.5 text-xs font-medium tracking-[0.18em] uppercase text-[#F2EFE9] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E1B24]"
            >
              <span>Entrar no site</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#D4404A] transition-transform duration-200 group-hover:translate-x-1" />
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
