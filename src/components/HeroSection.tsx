import { useRef } from 'react';
import { ArrowDownRight, ArrowRight, BookOpen } from 'lucide-react';
import { motion, useScroll, useTransform } from 'motion/react';
import { HERO_IMAGE_PATH } from '../data/showcaseDefaults';
import { Work } from '../types';
import { ResilientImage } from './ResilientImage';

interface HeroSectionProps {
  featuredWork: Work;
  onExploreWorks: () => void;
  onOpenWorkDetail: (work: Work) => void;
}

export function HeroSection({
  featuredWork,
  onExploreWorks,
  onOpenWorkDetail,
}: HeroSectionProps) {
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', '10%']);
  const imageScale = useTransform(scrollYProgress, [0, 1], [1.02, 1.09]);

  return (
    <section ref={heroRef} id="topo" className="relative border-b border-[#1A1B22] bg-[#050507] overflow-hidden">
      {/* Atmospheric subtle radial backdrop */}
      <div
        aria-hidden="true"
        className="absolute -top-32 left-1/4 w-[620px] h-[620px] rounded-full pointer-events-none opacity-40"
        style={{
          background:
            'radial-gradient(circle, rgba(158, 27, 36, 0.14) 0%, rgba(158, 27, 36, 0.02) 48%, transparent 72%)',
        }}
      />

      <div className="relative z-20 mx-auto max-w-6xl px-6 lg:px-8 pt-12 pb-12 lg:pt-16 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Typographic Column */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-between py-2"
          >
            <div>
              <p className="text-xs tracking-[0.24em] uppercase text-[#9C9A94] mb-5">
                Ficção · Terror Psicológico &amp; Drama
              </p>

              <h1 className="font-display text-[clamp(2.75rem,6vw,4.75rem)] font-semibold leading-[0.96] tracking-tight text-[#F2EFE9] [text-wrap:balance]">
                ITALO BELMONTE
              </h1>

              <p className="mt-6 font-display italic text-xl sm:text-[1.85rem] leading-snug text-[#D6D3CD] max-w-xl [text-wrap:balance]">
                “O medo não mora no escuro. Ele mora naquilo que você reconhece antes mesmo de acender a luz.”
              </p>

              <p className="mt-6 text-[15px] sm:text-base leading-relaxed text-[#9C9A94] max-w-lg">
                Romances e narrativas de alta tensão sobre memória distorcida, culpa familiar e os abismos silenciosos da mente humana.
              </p>
            </div>

            <div className="mt-10 pt-8 border-t border-[#1A1B22] space-y-6">
              <div className="flex flex-wrap items-center gap-3.5 sm:gap-4">
                <button
                  type="button"
                  onClick={onExploreWorks}
                  className="btn-crimson group inline-flex items-center gap-2.5 px-6 sm:px-7 py-3.5 text-sm font-medium tracking-wide text-[#F2EFE9] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2EFE9]"
                >
                  <span>Conheça as obras</span>
                  <ArrowDownRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onOpenWorkDetail(featuredWork)}
                  className="btn-obsidian group inline-flex items-center gap-2 px-5 sm:px-6 py-3.5 text-sm font-medium text-[#F2EFE9] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#9E1B24]"
                >
                  <BookOpen className="w-4 h-4 text-[#9E1B24]" />
                  <span>Leia o mais recente</span>
                  <ArrowRight className="w-4 h-4 text-[#9C9A94] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#F2EFE9]" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9C9A94]">
                <span className="text-[#F2EFE9] font-medium">Em destaque:</span>
                <span>{featuredWork.title}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{featuredWork.releaseYear}</span>
              </div>
            </div>
          </motion.div>

          {/* Right Atmospheric Visual Column with Scroll Parallax */}
          <motion.div
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.75, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 relative min-h-[380px] sm:min-h-[440px] lg:min-h-[550px] rounded-3xl border border-[#222430] overflow-hidden bg-[#0A0B0F] shadow-[0_24px_70px_-18px_rgba(0,0,0,0.9)]"
          >
            <motion.div style={{ y: imageY, scale: imageScale }} className="w-full h-full">
              <ResilientImage
                src={HERO_IMAGE_PATH}
                alt="Estúdio sombrio de escrita de Italo Belmonte sob luz fria de janela"
                fallbackTitle="Italo Belmonte"
                priority
                className="w-full h-full lg:h-full object-cover object-center contrast-[1.07]"
                containerClassName="w-full h-full min-h-[380px]"
              />
            </motion.div>

            <div className="absolute inset-0 bg-gradient-to-t from-[#050507] via-[#050507]/35 to-transparent pointer-events-none" />

            <div className="absolute bottom-4 inset-x-4 sm:bottom-6 sm:inset-x-6 p-5 sm:p-6 rounded-2xl bg-[#07080C]/80 backdrop-blur-md border border-[#242632] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs tracking-[0.18em] uppercase text-[#9C9A94]">
                  Lançamento em evidência · {featuredWork.releaseYear}
                </p>
                <p className="mt-1 font-display text-2xl sm:text-3xl text-[#F2EFE9]">
                  {featuredWork.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenWorkDetail(featuredWork)}
                className="btn-crimson px-5 py-2.5 text-xs font-medium text-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ver sinopse
              </button>
            </div>
          </motion.div>
        </div>

        {/* Full-Width Smooth Marquee Literary Ribbon */}
        <div className="mt-12 pt-5 border-t border-[#14151B] overflow-hidden">
          <div className="flex w-max animate-marquee-drift text-xs tracking-[0.22em] uppercase text-[#6D6B66]">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex items-center gap-8 pr-8 whitespace-nowrap">
                <span>Romances Psicológicos</span>
                <span aria-hidden="true">·</span>
                <span>Contos Sombrios</span>
                <span aria-hidden="true">·</span>
                <span>Suspense Literário</span>
                <span aria-hidden="true">·</span>
                <span>Drama de Câmara</span>
                <span aria-hidden="true">·</span>
                <span>Ensaios sobre a Mente Humana</span>
                <span aria-hidden="true">·</span>
                <span>Edições Digitais &amp; Impressas</span>
                <span aria-hidden="true">·</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
