import { useMemo, useRef } from 'react';
import { ArrowRight, BellRing, BookOpen, ShoppingBag } from 'lucide-react';
import { motion, useScroll, useTransform } from 'motion/react';
import { HERO_IMAGE_PATH } from '../data/showcaseDefaults';
import { trackSiteEvent } from '../lib/analytics';
import { getPrimaryWorkPrice } from '../lib/dataService';
import { SiteSettings, Work } from '../types';
import { ResilientImage } from './ResilientImage';

interface HeroSectionProps {
  featuredWork: Work;
  works: Work[];
  settings: SiteSettings;
  onOpenWorkPage: (work: Work) => void;
  onOpenLaunchPage: () => void;
  onOpenWaitlist: (work: Work) => void;
}

export function HeroSection({
  featuredWork,
  works,
  settings,
  onOpenWorkPage,
  onOpenLaunchPage,
  onOpenWaitlist,
}: HeroSectionProps) {
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '12%']);
  const bannerSrc = featuredWork.bannerUrl || settings.heroBannerUrl || HERO_IMAGE_PATH;

  const isComingSoon = featuredWork.status === 'em_breve';
  const isPreOrder = featuredWork.status === 'pre_venda';

  const statusLabel = isComingSoon
    ? 'Em breve'
    : isPreOrder
    ? 'Pré-venda'
    : 'Disponível';

  const workPrice = getPrimaryWorkPrice(featuredWork);

  const primaryCtaLabel = isComingSoon
    ? 'Quero ser avisado do lançamento'
    : isPreOrder
    ? workPrice
      ? `Reservar · ${workPrice}`
      : 'Reservar'
    : workPrice
    ? `Comprar · ${workPrice}`
    : 'Comprar';

  const tickerItems = useMemo(() => {
    if (settings.heroTickerMode === 'custom' && settings.heroTickerText.trim()) {
      const parsed = settings.heroTickerText
        .split(/[·,|]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parsed.length > 0) return parsed;
    }

    const genreSet = new Set<string>();
    works.forEach((w) => {
      if (w.genre) genreSet.add(w.genre);
      w.genres?.forEach((g) => {
        if (g) genreSet.add(g);
      });
    });
    const genreList = Array.from(genreSet);
    return genreList.length > 0
      ? genreList
      : ['Terror Psicológico', 'Drama Sombrio', 'Suspense Literário'];
  }, [settings.heroTickerMode, settings.heroTickerText, works]);

  const handlePrimaryAction = () => {
    if (isComingSoon || !featuredWork.externalLink) {
      if (isComingSoon) {
        onOpenWaitlist(featuredWork);
        return;
      }
      onOpenWorkPage(featuredWork);
      return;
    }

    trackSiteEvent('purchase_click', { workSlug: featuredWork.slug });

    if (featuredWork.externalLink.startsWith('#')) {
      document.querySelector(featuredWork.externalLink)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.open(featuredWork.externalLink, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <section
      ref={heroRef}
      id="topo"
      className="relative w-full border-b border-[#1A1B22] bg-[#050507] overflow-hidden"
    >
      {/* Full-bleed atmospheric background banner */}
      <motion.div
        style={settings.scrollMotionEnabled ? { y: bgY } : undefined}
        className="absolute inset-0 pointer-events-none"
      >
        <ResilientImage
          src={bannerSrc}
          alt={`Cenário de ${featuredWork.title}`}
          fallbackTitle={featuredWork.title}
          priority
          className="w-full h-full object-cover object-center opacity-35 contrast-[1.08]"
          containerClassName="w-full h-full"
        />
      </motion.div>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#050507]/85 via-[#050507]/75 to-[#050507] pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#050507] via-[#050507]/60 to-[#050507]/80 pointer-events-none"
      />

      <div className="relative z-20 mx-auto max-w-6xl px-5 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          {/* Official Featured Book Cover */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 flex justify-center lg:justify-start"
          >
            <button
              type="button"
              onClick={onOpenLaunchPage}
              className="group relative w-full max-w-[300px] sm:max-w-[340px] aspect-[3/4] rounded-xl overflow-hidden border border-[#2B2D3A] bg-[#0A0B0F] shadow-[0_32px_80px_-16px_rgba(0,0,0,0.95)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E1B24]"
            >
              <ResilientImage
                src={featuredWork.coverUrl}
                alt={`Capa oficial de ${featuredWork.title}`}
                fallbackTitle={featuredWork.title}
                priority
                className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                containerClassName="w-full h-full"
              />
              <div className="book-spine-shadow absolute inset-0 pointer-events-none" />
            </button>
          </motion.div>

          {/* Editorial Launch Details */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 flex flex-col justify-center"
          >
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="tracking-[0.24em] uppercase text-[#D4404A] font-semibold">
                Lançamento
              </span>
              <span aria-hidden="true" className="text-[#84817A]">
                ·
              </span>
              <span className="px-2.5 py-1 rounded-[8px] border border-[#5D1C22] bg-[#1C0B0E]/90 text-[#F6D5D8] font-medium tracking-wide">
                {statusLabel}
              </span>
              {featuredWork.seriesName ? (
                <>
                  <span aria-hidden="true" className="text-[#84817A]">
                    ·
                  </span>
                  <span className="text-[#C8C4BC]">
                    {featuredWork.seriesName}
                    {featuredWork.seriesVolume ? ` · Vol. ${featuredWork.seriesVolume}` : ''}
                  </span>
                </>
              ) : null}
            </div>

            <h1 className="mt-4 font-display text-[clamp(2.6rem,5.5vw,4.5rem)] font-semibold leading-[0.98] tracking-tight text-[#F2EFE9] [text-wrap:balance]">
              {featuredWork.title}
            </h1>

            {featuredWork.subtitle && (
              <p className="mt-4 font-display italic text-xl sm:text-2xl leading-snug text-[#E5E2DC] max-w-2xl [text-wrap:balance]">
                “{featuredWork.subtitle}”
              </p>
            )}

            <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-[#C8C4BC] max-w-2xl">
              {featuredWork.synopsis}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="btn-crimson group inline-flex items-center gap-2.5 px-6 py-3.5 text-xs sm:text-sm font-medium tracking-wide text-[#F2EFE9] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2EFE9]"
              >
                {isComingSoon ? (
                  <BellRing className="w-4 h-4 shrink-0" />
                ) : (
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                )}
                <span>{primaryCtaLabel}</span>
              </button>

              <button
                type="button"
                onClick={onOpenLaunchPage}
                className="btn-obsidian group inline-flex items-center gap-2 px-5 py-3.5 text-xs sm:text-sm font-medium text-[#F2EFE9] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#9E1B24]"
              >
                <BookOpen className="w-4 h-4 text-[#D4404A]" />
                <span>Página do Lançamento</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#B5B2AA] transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </div>
          </motion.div>
        </div>

        {/* Constrained Compact Marquee Ribbon (Editable or Pulled from Genres) */}
        <div className="mt-12 pt-5 border-t border-[#181922] flex justify-center">
          <div className="w-full max-w-md sm:max-w-lg overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)]">
            <div className="flex w-max animate-marquee-drift text-[11px] tracking-[0.22em] uppercase text-[#B5B2AA]">
              {[0, 1].map((dup) => (
                <div key={dup} className="flex items-center gap-6 pr-6 whitespace-nowrap">
                  {tickerItems.map((item, idx) => (
                    <span key={`${dup}-${idx}`} className="inline-flex items-center gap-6">
                      <span>{item}</span>
                      <span aria-hidden="true" className="text-[#9E1B24]">
                        ·
                      </span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
