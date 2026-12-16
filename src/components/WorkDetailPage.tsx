import { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BellRing,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Feather,
  Globe,
  Layers,
  Share2,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { trackSiteEvent } from '../lib/analytics';
import { formatWorkPrice, getPrimaryWorkPrice } from '../lib/dataService';
import { SiteSettings, Work } from '../types';
import { ResilientImage } from './ResilientImage';

interface WorkDetailPageProps {
  work: Work;
  relatedSeriesWorks: Work[];
  settings: SiteSettings;
  isLaunchView?: boolean;
  onBack: () => void;
  onOpenWorkPage: (work: Work) => void;
  onOpenWaitlist: (work: Work) => void;
}

export function WorkDetailPage({
  work,
  relatedSeriesWorks,
  settings,
  isLaunchView = false,
  onBack,
  onOpenWorkPage,
  onOpenWaitlist,
}: WorkDetailPageProps) {
  const [pageIndex, setPageIndex] = useState(0);
  const [fontScale, setFontScale] = useState<'normal' | 'large'>('normal');
  const [copied, setCopied] = useState(false);

  const samplePages =
    work.samplePages && work.samplePages.length > 0
      ? work.samplePages
      : [work.synopsis];
  const safePageIndex = Math.min(pageIndex, samplePages.length - 1);

  const showLaunchExtras = isLaunchView || work.featured;
  const hasLaunchContent = Boolean(
    showLaunchExtras &&
      (settings.launchBanners?.length > 0 ||
        settings.launchWorldText?.trim() ||
        settings.launchCharactersText?.trim() ||
        settings.launchCuriositiesText?.trim())
  );

  const statusLabel =
    work.status === 'em_breve'
      ? 'Em breve'
      : work.status === 'pre_venda'
      ? 'Pré-venda'
      : 'Publicado';

  const typeLabel = work.workType === 'conto' ? 'Conto' : 'Livro / Romance';

  const primaryPrice = getPrimaryWorkPrice(work);

  const ctaLabel =
    work.status === 'em_breve'
      ? 'Quero ser avisado do lançamento'
      : work.status === 'pre_venda'
      ? primaryPrice
        ? `Reservar · ${primaryPrice}`
        : 'Reservar'
      : primaryPrice
      ? `Comprar · ${primaryPrice}`
      : 'Comprar';

  const scrollToTopic = (selector: string) => {
    document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePrimaryAction = () => {
    if (work.status === 'em_breve') {
      onOpenWaitlist(work);
      return;
    }

    const link =
      work.externalLink || work.formats?.find((f) => f.url?.trim())?.url || '';
    if (link) {
      trackSiteEvent('purchase_click', { workSlug: work.slug });
    }
    if (link.startsWith('#')) {
      onBack();
      window.setTimeout(() => {
        document.querySelector(link)?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else if (link) {
      window.open(link, '_blank', 'noopener,noreferrer');
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050507] text-[#F2EFE9]">
      {/* Sticky Topic Navigation Bar */}
      <div className="border-b border-[#1A1B22] bg-[#08090D]">
        <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={onBack}
              className="btn-obsidian inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#E5E2DC] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar</span>
            </button>

            <span aria-hidden="true" className="text-[#4A4B55] hidden sm:inline">
              |
            </span>

            <button
              type="button"
              onClick={() => scrollToTopic('#sinopse')}
              className="px-3 py-1.5 rounded-[8px] text-[#C8C4BC] hover:text-[#F2EFE9] hover:bg-[#13141C] cursor-pointer"
            >
              Sinopse
            </button>
            <button
              type="button"
              onClick={() => scrollToTopic('#ficha-livro')}
              className="px-3 py-1.5 rounded-[8px] text-[#C8C4BC] hover:text-[#F2EFE9] hover:bg-[#13141C] cursor-pointer"
            >
              Ficha do Livro
            </button>
            <button
              type="button"
              onClick={() => scrollToTopic('#previa-leitura')}
              className="px-3 py-1.5 rounded-[8px] text-[#C8C4BC] hover:text-[#F2EFE9] hover:bg-[#13141C] cursor-pointer"
            >
              Prévia Gratuita ({samplePages.length})
            </button>
            {hasLaunchContent && (
              <button
                type="button"
                onClick={() => scrollToTopic('#universo-lancamento')}
                className="px-3 py-1.5 rounded-[8px] text-[#F3A6AC] hover:text-[#F2EFE9] hover:bg-[#1A0D10] cursor-pointer"
              >
                Universo &amp; Curiosidades
              </button>
            )}
            {relatedSeriesWorks.length > 0 && (
              <button
                type="button"
                onClick={() => scrollToTopic('#serie-relacionada')}
                className="px-3 py-1.5 rounded-[8px] text-[#C8C4BC] hover:text-[#F2EFE9] hover:bg-[#13141C] cursor-pointer"
              >
                Série
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => void handleShare()}
            className="btn-obsidian inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#E5E2DC] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                <span>Link copiado</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>Compartilhar</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Full-bleed atmospheric hero */}
      <section id="sinopse" className="relative w-full border-b border-[#1A1B22] overflow-hidden">
        {(work.bannerUrl || work.coverUrl) && (
          <div className="absolute inset-0 pointer-events-none">
            <ResilientImage
              src={work.bannerUrl || work.coverUrl}
              alt={work.title}
              fallbackTitle={work.title}
              priority
              className="w-full h-full object-cover opacity-25 blur-[1px]"
              containerClassName="w-full h-full"
            />
          </div>
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#050507]/85 via-[#050507]/80 to-[#050507]"
        />

        <div className="relative z-10 mx-auto max-w-5xl px-5 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="md:col-span-4">
              <div className="relative aspect-[3/4] max-w-[280px] mx-auto md:max-w-none rounded-xl overflow-hidden border border-[#2A2C38] bg-[#0B0C10] shadow-[0_28px_70px_-16px_rgba(0,0,0,0.95)]">
                <ResilientImage
                  src={work.coverUrl}
                  alt={`Capa de ${work.title}`}
                  fallbackTitle={work.title}
                  priority
                  className="w-full h-full object-cover"
                  containerClassName="w-full h-full"
                />
                <div className="book-spine-shadow absolute inset-0 pointer-events-none" />
              </div>
            </div>

            <div className="md:col-span-8 space-y-5">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="tracking-[0.2em] uppercase text-[#D4404A] font-semibold">
                  {showLaunchExtras ? 'Lançamento · ' : ''}
                  {typeLabel}
                </span>
                <span aria-hidden="true" className="text-[#84817A]">
                  ·
                </span>
                <span className="px-2.5 py-1 rounded-[8px] border border-[#5D1C22] bg-[#1C0B0E] text-[#F6D5D8] font-medium">
                  {statusLabel}
                </span>
                {work.seriesName ? (
                  <>
                    <span aria-hidden="true" className="text-[#84817A]">
                      ·
                    </span>
                    <span className="text-[#D6D3CD]">
                      {work.seriesName}
                      {work.seriesVolume ? ` · Volume ${work.seriesVolume}` : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <span aria-hidden="true" className="text-[#84817A]">
                      ·
                    </span>
                    <span className="text-[#B5B2AA]">Obra solo</span>
                  </>
                )}
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-[#F2EFE9] leading-[1.02]">
                {work.title}
              </h1>

              {work.subtitle && (
                <p className="font-display italic text-xl sm:text-2xl text-[#E5E2DC]">
                  “{work.subtitle}”
                </p>
              )}

              <p className="text-[15px] sm:text-base leading-relaxed text-[#C8C4BC] whitespace-pre-line">
                {work.synopsis}
              </p>

              <div className="pt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="btn-crimson inline-flex items-center gap-2.5 px-6 py-3.5 text-xs sm:text-sm font-medium text-[#F2EFE9] cursor-pointer"
                >
                  {work.status === 'em_breve' ? (
                    <BellRing className="w-4 h-4" />
                  ) : (
                    <ShoppingBag className="w-4 h-4" />
                  )}
                  <span>{ctaLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    trackSiteEvent('sample_read', { workSlug: work.slug });
                    scrollToTopic('#previa-leitura');
                  }}
                  className="btn-obsidian inline-flex items-center gap-2 px-5 py-3.5 text-xs sm:text-sm font-medium text-[#F2EFE9] cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-[#D4404A]" />
                  <span>Ler prévia ({samplePages.length} páginas)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Ficha do Livro */}
      <section id="ficha-livro" className="w-full border-b border-[#1A1B22] bg-[#07080B] py-14 sm:py-16">
        <div className="mx-auto max-w-5xl px-5 sm:px-6 lg:px-8 space-y-10">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#D4404A] font-semibold">
              Dados Técnicos
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl text-[#F2EFE9]">
              Ficha do Livro
            </h2>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 border-y border-[#1A1B22] py-8">
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#A6A39B]">Série</dt>
              <dd className="mt-1.5 text-base font-medium text-[#F2EFE9] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#D4404A] shrink-0" />
                <span>{work.seriesName || 'Obra solo'}</span>
              </dd>
            </div>

            <div>
              <dt className="text-xs uppercase tracking-wider text-[#A6A39B]">Volume</dt>
              <dd className="mt-1.5 text-base font-medium text-[#F2EFE9] font-mono-tabular">
                {work.seriesName
                  ? work.seriesVolume
                    ? `Volume ${work.seriesVolume}`
                    : 'Ordem não especificada'
                  : 'Volume único'}
              </dd>
            </div>

            <div>
              <dt className="text-xs uppercase tracking-wider text-[#A6A39B]">Publicação</dt>
              <dd className="mt-1.5 text-base font-medium text-[#F2EFE9]">
                {work.publicationDateLabel || work.releaseYear}
              </dd>
            </div>

            <div>
              <dt className="text-xs uppercase tracking-wider text-[#A6A39B]">Idiomas</dt>
              <dd className="mt-1.5 text-base font-medium text-[#F2EFE9] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#D4404A] shrink-0" />
                <span>{(work.languages || ['Português (BR)']).join(', ')}</span>
              </dd>
            </div>

            <div>
              <dt className="text-xs uppercase tracking-wider text-[#A6A39B]">Gêneros</dt>
              <dd className="mt-1.5 text-base font-medium text-[#F2EFE9]">
                {(work.genres && work.genres.length > 0 ? work.genres : [work.genre]).join(' · ')}
              </dd>
            </div>

            <div>
              <dt className="text-xs uppercase tracking-wider text-[#A6A39B]">Categoria</dt>
              <dd className="mt-1.5 text-base font-medium text-[#F2EFE9]">
                {typeLabel} · {statusLabel}
              </dd>
            </div>
          </dl>

          <div className="space-y-4">
            <h3 className="font-display text-2xl text-[#F2EFE9]">
              Formatos e onde encontrar
            </h3>
            {work.formats && work.formats.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {work.formats.map((fmt, idx) => {
                  const fmtPrice = formatWorkPrice(fmt.price) || primaryPrice;
                  return (
                    <div
                      key={`${fmt.format}-${idx}`}
                      className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[#20222D] bg-[#0B0C10]"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-[#F2EFE9]">{fmt.format}</p>
                          {fmtPrice && (
                            <span className="text-xs font-mono-tabular font-semibold text-[#F3A6AC]">
                              {fmtPrice}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#B5B2AA] truncate">
                          {fmt.retailer || 'Loja oficial / Distribuição'}
                        </p>
                      </div>
                      {fmt.url ? (
                        fmt.url.startsWith('#') ? (
                          <button
                            type="button"
                            onClick={onBack}
                            className="btn-obsidian px-3.5 py-2 text-xs text-[#F2EFE9] shrink-0 cursor-pointer"
                          >
                            {fmtPrice ? `Acessar · ${fmtPrice}` : 'Acessar no site'}
                          </button>
                        ) : (
                          <a
                            href={fmt.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackSiteEvent('purchase_click', { workSlug: work.slug })}
                            className="btn-crimson inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#F2EFE9] shrink-0"
                          >
                            <span>
                              {work.status === 'pre_venda'
                                ? fmtPrice
                                  ? `Reservar · ${fmtPrice}`
                                  : 'Reservar'
                                : fmtPrice
                                ? `Comprar · ${fmtPrice}`
                                : 'Comprar'}
                            </span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </a>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenWaitlist(work)}
                          className="btn-obsidian px-3.5 py-2 text-xs text-[#D6D3CD] shrink-0 cursor-pointer"
                        >
                          Avise-me
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-[#B5B2AA]">
                Os formatos (E-book, Impresso, Audiobook) e links diretos serão liberados conforme a janela de lançamento.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Unlimited Pages Reading Preview */}
      <section id="previa-leitura" className="w-full border-b border-[#1A1B22] bg-[#050507] py-14 sm:py-20">
        <div className="mx-auto max-w-3xl px-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#1A1B22]">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-[#D4404A] font-semibold">
                Prévia de Leitura
              </p>
              <h2 className="mt-1 font-display text-3xl text-[#F2EFE9]">
                Leia os primeiros trechos
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFontScale((s) => (s === 'normal' ? 'large' : 'normal'))}
                className="btn-obsidian px-3.5 py-2 text-xs font-medium text-[#E5E2DC] cursor-pointer"
              >
                {fontScale === 'normal' ? 'Texto A+' : 'Texto A-'}
              </button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-1.5">
            {samplePages.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPageIndex(idx)}
                className={`px-3.5 py-1.5 rounded-[8px] text-xs font-medium font-mono-tabular cursor-pointer transition-colors ${
                  safePageIndex === idx
                    ? 'bg-[#9E1B24] text-[#F2EFE9]'
                    : 'bg-[#0D0E14] border border-[#20222D] text-[#C8C4BC] hover:text-[#F2EFE9]'
                }`}
              >
                Página {idx + 1}
              </button>
            ))}
          </div>

          <article
            className={`mt-8 leading-[1.9] text-[#E5E2DC] whitespace-pre-line font-display ${
              fontScale === 'large' ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'
            }`}
          >
            {samplePages[safePageIndex]}
          </article>

          <div className="mt-10 pt-6 border-t border-[#1A1B22] flex items-center justify-between gap-4">
            <button
              type="button"
              disabled={safePageIndex === 0}
              onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
              className="btn-obsidian inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[#F2EFE9] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Página anterior</span>
            </button>

            <span className="text-xs text-[#B5B2AA] font-mono-tabular">
              {safePageIndex + 1} / {samplePages.length}
            </span>

            <button
              type="button"
              disabled={safePageIndex >= samplePages.length - 1}
              onClick={() => setPageIndex((p) => Math.min(samplePages.length - 1, p + 1))}
              className="btn-obsidian inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[#F2EFE9] disabled:opacity-40 cursor-pointer"
            >
              <span>Próxima página</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Dedicated Launch Extras Section right after the free preview (2-3 Banners + World / Characters / Curiosities) */}
      {hasLaunchContent && (
        <section
          id="universo-lancamento"
          className="w-full border-b border-[#1A1B22] bg-[#07080B] py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8 space-y-14">
            <div className="max-w-3xl">
              <p className="text-xs tracking-[0.22em] uppercase text-[#D4404A] font-semibold">
                Conteúdo Extra · Universo da Obra
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-5xl font-semibold text-[#F2EFE9] leading-tight">
                {settings.launchSectionTitle || `Bastidores de ${work.title}`}
              </h2>
            </div>

            {/* 2 to 3 Atmospheric Banners */}
            {settings.launchBanners && settings.launchBanners.length > 0 && (
              <div className="space-y-8">
                {settings.launchBanners.map((banner, bIdx) => (
                  <div
                    key={bIdx}
                    className="relative w-full min-h-[260px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-[#222430] bg-[#0B0C10] flex items-end"
                  >
                    {banner.imageUrl && (
                      <div className="absolute inset-0">
                        <ResilientImage
                          src={banner.imageUrl}
                          alt={banner.title || `Cenário ${bIdx + 1}`}
                          fallbackTitle={banner.title || work.title}
                          className="w-full h-full object-cover opacity-50"
                          containerClassName="w-full h-full"
                        />
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#050507] via-[#050507]/60 to-transparent"
                    />
                    <div className="relative z-10 p-6 sm:p-10 max-w-2xl space-y-2">
                      <span className="text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-[#F3A6AC]">
                        Cena 0{bIdx + 1}
                      </span>
                      {banner.title && (
                        <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2EFE9]">
                          {banner.title}
                        </h3>
                      )}
                      {banner.caption && (
                        <p className="text-sm sm:text-base text-[#D6D3CD] leading-relaxed">
                          {banner.caption}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Editorial Lore Columns: World, Characters, Curiosities */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-6 border-t border-[#1A1B22]">
              {settings.launchWorldText && (
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#D4404A]">
                    <Compass className="w-4 h-4" />
                    <span>Mundo &amp; Atmosfera</span>
                  </div>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#C8C4BC] whitespace-pre-line">
                    {settings.launchWorldText}
                  </p>
                </div>
              )}

              {settings.launchCharactersText && (
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#D4404A]">
                    <Users className="w-4 h-4" />
                    <span>Personagens</span>
                  </div>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#C8C4BC] whitespace-pre-line">
                    {settings.launchCharactersText}
                  </p>
                </div>
              )}

              {settings.launchCuriositiesText && (
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#D4404A]">
                    <Feather className="w-4 h-4" />
                    <span>Temas &amp; Curiosidades</span>
                  </div>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#C8C4BC] whitespace-pre-line">
                    {settings.launchCuriositiesText}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Related Series Books if Applicable */}
      {relatedSeriesWorks.length > 0 && (
        <section id="serie-relacionada" className="w-full bg-[#050507] py-14">
          <div className="mx-auto max-w-5xl px-5 sm:px-6 lg:px-8 space-y-6">
            <h2 className="font-display text-3xl text-[#F2EFE9]">
              Outros títulos da série {work.seriesName}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {relatedSeriesWorks.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onOpenWorkPage(rel)}
                  className="group text-left rounded-xl border border-[#20222D] bg-[#0B0C10] p-4 flex gap-4 items-center cursor-pointer"
                >
                  <div className="w-16 aspect-[3/4] shrink-0 rounded-md overflow-hidden bg-[#050507]">
                    <ResilientImage
                      src={rel.coverUrl}
                      alt={rel.title}
                      fallbackTitle={rel.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      containerClassName="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-[#D4404A]">
                      {rel.seriesVolume ? `Volume ${rel.seriesVolume}` : rel.releaseYear}
                    </p>
                    <p className="mt-1 font-display text-xl text-[#F2EFE9] truncate">{rel.title}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
