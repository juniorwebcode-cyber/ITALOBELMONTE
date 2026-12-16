import { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BellRing,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Globe,
  Layers,
  Share2,
  ShoppingBag,
} from 'lucide-react';
import { Work } from '../types';
import { ResilientImage } from './ResilientImage';

interface WorkDetailPageProps {
  work: Work;
  relatedSeriesWorks: Work[];
  onBack: () => void;
  onOpenWorkPage: (work: Work) => void;
  onOpenWaitlist: (work: Work) => void;
}

export function WorkDetailPage({
  work,
  relatedSeriesWorks,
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

  const statusLabel =
    work.status === 'em_breve'
      ? 'Em breve'
      : work.status === 'pre_venda'
      ? 'Pré-venda'
      : 'Publicado';

  const typeLabel = work.workType === 'conto' ? 'Conto' : 'Livro / Romance';

  const ctaLabel =
    work.status === 'em_breve'
      ? 'Quero ser avisado do lançamento'
      : work.status === 'pre_venda'
      ? 'Reservar'
      : 'Comprar';

  const handlePrimaryAction = () => {
    if (work.status === 'em_breve') {
      onOpenWaitlist(work);
      return;
    }

    const link =
      work.externalLink || work.formats?.find((f) => f.url?.trim())?.url || '';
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
      {/* Full-bleed atmospheric top backdrop */}
      <section className="relative w-full border-b border-[#1A1B22] overflow-hidden">
        {(work.bannerUrl || work.coverUrl) && (
          <div className="absolute inset-0 pointer-events-none">
            <ResilientImage
              src={work.bannerUrl || work.coverUrl}
              alt={work.title}
              fallbackTitle={work.title}
              priority
              className="w-full h-full object-cover opacity-20 blur-[2px]"
              containerClassName="w-full h-full"
            />
          </div>
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#050507]/85 via-[#050507]/80 to-[#050507]"
        />

        <div className="relative z-10 mx-auto max-w-5xl px-5 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
            <button
              type="button"
              onClick={onBack}
              className="btn-obsidian inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#E5E2DC] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar ao catálogo</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="btn-obsidian inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#E5E2DC] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                  <span>Link da obra copiado</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Compartilhar página</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Book Cover */}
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

            {/* Book Summary & Primary Action */}
            <div className="md:col-span-8 space-y-5">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="tracking-[0.2em] uppercase text-[#D4404A] font-semibold">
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

                <a
                  href="#previa-leitura"
                  onClick={(e) => {
                    e.preventDefault();
                    document.querySelector('#previa-leitura')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="btn-obsidian inline-flex items-center gap-2 px-5 py-3.5 text-xs sm:text-sm font-medium text-[#F2EFE9]"
                >
                  <BookOpen className="w-4 h-4 text-[#D4404A]" />
                  <span>Ler prévia ({samplePages.length} páginas)</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Ficha do Livro (Book Fact Sheet) & Where to Find Each Format */}
      <section className="w-full border-b border-[#1A1B22] bg-[#07080B] py-14 sm:py-16">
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

          {/* Formats & Direct Links */}
          <div className="space-y-4">
            <h3 className="font-display text-2xl text-[#F2EFE9]">
              Formatos e onde encontrar
            </h3>
            {work.formats && work.formats.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {work.formats.map((fmt, idx) => (
                  <div
                    key={`${fmt.format}-${idx}`}
                    className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[#20222D] bg-[#0B0C10]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F2EFE9]">{fmt.format}</p>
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
                          Acessar no site
                        </button>
                      ) : (
                        <a
                          href={fmt.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-crimson inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#F2EFE9] shrink-0"
                        >
                          <span>{work.status === 'pre_venda' ? 'Reservar' : 'Comprar'}</span>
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
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#B5B2AA]">
                Os formatos (E-book, Impresso, Audiobook) e links diretos serão liberados conforme a janela de lançamento.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Multi-Page Reading Preview (3-5 pages) */}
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

      {/* Related Series Books if Applicable */}
      {relatedSeriesWorks.length > 0 && (
        <section className="w-full bg-[#07080B] py-14">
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
