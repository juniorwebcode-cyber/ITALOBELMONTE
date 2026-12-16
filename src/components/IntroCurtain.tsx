import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { SiteSettings } from '../types';
import { ResilientImage } from './ResilientImage';

interface IntroCurtainProps {
  settings: SiteSettings;
  onComplete: () => void;
}

export function IntroCurtain({ settings, onComplete }: IntroCurtainProps) {
  const [visible, setVisible] = useState(true);

  const brandWords = (settings.brandName || 'ITALO BELMONTE')
    .trim()
    .toUpperCase()
    .split(/\s+/)
    .slice(0, 3);

  const durationMs =
    settings.introMode === 'minimal' ? 2400 : settings.introMode === 'photo' ? 4200 : 7200;

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const timer = window.setTimeout(
      () => {
        setVisible(false);
      },
      prefersReduced ? 500 : durationMs
    );

    return () => window.clearTimeout(timer);
  }, [durationMs]);

  return (
    <AnimatePresence onExitComplete={onComplete}>
      {visible && (
        <motion.div
          key="intro-curtain"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: 1.02,
            transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] },
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#040406] px-4 sm:px-10 select-none overflow-hidden"
          style={{ willChange: 'opacity, transform' }}
          aria-label={`Abertura ${settings.brandName}`}
        >
          {/* Optional Photo Intro Mode Backdrop */}
          {settings.introMode === 'photo' && settings.introImageUrl && (
            <>
              <div className="absolute inset-0 opacity-35">
                <ResilientImage
                  src={settings.introImageUrl}
                  alt={settings.brandName}
                  fallbackTitle={settings.brandName}
                  priority
                  className="w-full h-full object-cover"
                  containerClassName="w-full h-full"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-[#040406] via-[#040406]/70 to-[#040406]/85" />
            </>
          )}

          {/* GPU-only atmospheric crimson glow */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: [0, 0.55, 0.72, 0.55], scale: [0.85, 1, 1.06, 1.02] }}
            transition={{ duration: durationMs / 1000, ease: 'easeInOut' }}
            className="absolute w-[min(90vw,780px)] h-[min(90vw,780px)] rounded-full pointer-events-none"
            style={{
              willChange: 'transform, opacity',
              background:
                'radial-gradient(circle, rgba(158, 27, 36, 0.2) 0%, rgba(158, 27, 36, 0.05) 45%, transparent 72%)',
            }}
          />

          <div className="relative z-10 w-full flex flex-col items-center justify-center text-center">
            {settings.introQuote && (
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: [0, 0.9, 0.9, 0.6], y: [8, 0, 0, -2] }}
                transition={{ duration: Math.min(5, durationMs / 1000), delay: 0.2 }}
                className="mb-5 sm:mb-7 text-[11px] sm:text-xs tracking-[0.32em] uppercase text-[#B5B2AA]"
                style={{ willChange: 'transform, opacity' }}
              >
                {settings.introQuote}
              </motion.p>
            )}

            <div
              className="w-full flex flex-wrap items-center justify-center gap-x-5 sm:gap-x-10 md:gap-x-14 gap-y-2"
              aria-label={settings.brandName}
            >
              {brandWords.map((word, wordIdx) => (
                <div key={`w-${wordIdx}`} className="flex items-center justify-center">
                  {Array.from(word).map((char, charIdx) => {
                    const globalIdx = wordIdx * 6 + charIdx;
                    return (
                      <motion.span
                        key={`c-${wordIdx}-${charIdx}`}
                        initial={{ opacity: 0, y: 16, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{
                          duration: settings.introMode === 'minimal' ? 0.35 : 0.6,
                          delay:
                            settings.introMode === 'minimal'
                              ? 0.15 + globalIdx * 0.04
                              : 0.9 + globalIdx * 0.14,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className="inline-block font-display font-medium text-[#F2EFE9] tracking-[0.14em] sm:tracking-[0.18em] leading-[0.95] text-[clamp(2.4rem,8.5vw,7.4rem)]"
                        style={{ willChange: 'transform, opacity' }}
                      >
                        {char}
                      </motion.span>
                    );
                  })}
                </div>
              ))}
            </div>

            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{
                duration: 1.0,
                delay: settings.introMode === 'minimal' ? 0.6 : 3.4,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="mt-6 sm:mt-8 h-px w-52 sm:w-80 origin-center bg-gradient-to-r from-transparent via-[#B91C1C] to-transparent"
              style={{ willChange: 'transform, opacity' }}
            />

            {settings.tagline && (
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.8,
                  delay: settings.introMode === 'minimal' ? 0.9 : 4.0,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="mt-5 font-display italic text-lg sm:text-2xl md:text-3xl text-[#D6D3CD] tracking-wide"
                style={{ willChange: 'transform, opacity' }}
              >
                {settings.tagline}
              </motion.p>
            )}
          </div>

          <div className="fixed bottom-6 inset-x-6 sm:bottom-9 sm:inset-x-10 z-20 flex items-center justify-between gap-4">
            <div className="w-24 sm:w-36 h-[2px] rounded-sm bg-[#171820] overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: durationMs / 1000, ease: 'linear' }}
                className="h-full w-full origin-left bg-[#9E1B24]"
                style={{ willChange: 'transform' }}
              />
            </div>

            <motion.button
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => setVisible(false)}
              className="btn-obsidian group inline-flex items-center gap-2.5 px-5 py-2.5 text-xs font-medium tracking-[0.16em] uppercase text-[#F2EFE9] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E1B24]"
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
