import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  ShoppingBag,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { trackSiteEvent } from '../lib/analytics';
import { getPrimaryWorkPrice } from '../lib/dataService';
import { Work, WorkStatus, WorkType } from '../types';
import { ResilientImage } from './ResilientImage';

interface WorksSectionProps {
  works: Work[];
  loading: boolean;
  selectedWork: Work | null;
  onSelectWork: (work: Work | null) => void;
  onOpenWorkPage: (work: Work) => void;
  onOpenWaitlist: (work: Work) => void;
  isDedicatedPage?: boolean;
  onOpenCatalogPage?: () => void;
  onBackHome?: () => void;
}

const STATUS_LABELS: Record<WorkStatus, string> = {
  publicado: 'Publicado',
  pre_venda: 'Pré-venda',
  em_breve: 'Em breve',
};

const TYPE_LABELS: Record<WorkType, string> = {
  livro: 'Livro / Romance',
  conto: 'Conto',
};

function getWorkActionLabel(work: Work): string {
  const price = getPrimaryWorkPrice(work);
  if (work.status === 'em_breve') return 'Quero ser avisado do lançamento';
  if (work.status === 'pre_venda') return price ? `Reservar · ${price}` : 'Reservar';
  return price ? `Comprar · ${price}` : 'Comprar';
}

export function WorksSection({
  works,
  loading,
  selectedWork,
  onSelectWork,
  onOpenWorkPage,
  onOpenWaitlist,
  isDedicatedPage = false,
  onOpenCatalogPage,
  onBackHome,
}: WorksSectionProps) {
  const [typeFilter, setTypeFilter] = useState<'todos' | WorkType>('todos');
  const [statusFilter, setStatusFilter] = useState<'todos' | WorkStatus>('todos');
  const [activeGenre, setActiveGenre] = useState<string>('Todos');
  const [viewMode, setViewMode] = useState<'grid' | 'carousel'>('grid');
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [modalTab, setModalTab] = useState<'synopsis' | 'excerpt'>('synopsis');

  useEffect(() => {
    if (!selectedWork) return;
    setModalTab('synopsis');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSelectWork(null);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedWork, onSelectWork]);

  const genres = useMemo(() => {
    const set = new Set<string>(['Todos']);
    works.forEach((w) => {
      if (w.genre) set.add(w.genre);
      w.genres?.forEach((g) => {
        if (g) set.add(g);
      });
    });
    return Array.from(set);
  }, [works]);

  const filteredWorks = useMemo(() => {
    return works.filter((w) => {
      if (typeFilter !== 'todos' && w.workType !== typeFilter) return false;
      if (statusFilter !== 'todos' && w.status !== statusFilter) return false;
      if (activeGenre !== 'Todos') {
        const matchesPrimary = w.genre === activeGenre;
        const matchesList = w.genres?.includes(activeGenre);
        if (!matchesPrimary && !matchesList) return false;
      }
      return true;
    });
  }, [works, typeFilter, statusFilter, activeGenre]);

  const safeCarouselIndex =
    filteredWorks.length > 0 ? Math.min(carouselIndex, filteredWorks.length - 1) : 0;

  const handlePrimaryWorkAction = (work: Work) => {
    if (work.status === 'em_breve') {
      onSelectWork(null);
      onOpenWaitlist(work);
      return;
    }

    const firstBuyUrl =
      work.externalLink || work.formats?.find((f) => f.url?.trim())?.url || '';

    if (!firstBuyUrl) {
      onSelectWork(null);
      onOpenWorkPage(work);
      return;
    }

    trackSiteEvent('purchase_click', { workSlug: work.slug });

    if (firstBuyUrl.startsWith('#')) {
      onSelectWork(null);
      document.querySelector(firstBuyUrl)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.open(firstBuyUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <section
      id="obras"
      className="relative z-20 border-b border-[#1A1B22] bg-[#07080B] py-14 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        {/* Topic Navigation Menu on Dedicated /obras Page */}
        {isDedicatedPage && (
          <nav
            aria-label="Navegação do catálogo"
            className="mb-10 pb-4 border-b border-[#1A1B22] flex flex-wrap items-center justify-between gap-3"
          >
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="btn-obsidian inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#E5E2DC] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Início</span>
              </button>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('todos');
                  setStatusFilter('todos');
                  setActiveGenre('Todos');
                }}
                className={`px-3.5 py-1.5 rounded-[8px] border cursor-pointer transition-colors ${
                  typeFilter === 'todos' && statusFilter === 'todos'
                    ? 'bg-[#9E1B24] border-[#9E1B24] text-[#F2EFE9]'
                    : 'bg-[#0C0D12] border-[#20222D] text-[#C8C4BC] hover:text-[#F2EFE9]'
                }`}
              >
                Catálogo Completo
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('livro')}
                className={`px-3.5 py-1.5 rounded-[8px] border cursor-pointer transition-colors ${
                  typeFilter === 'livro'
                    ? 'bg-[#9E1B24] border-[#9E1B24] text-[#F2EFE9]'
                    : 'bg-[#0C0D12] border-[#20222D] text-[#C8C4BC] hover:text-[#F2EFE9]'
                }`}
              >
                Livros &amp; Romances
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('conto')}
                className={`px-3.5 py-1.5 rounded-[8px] border cursor-pointer transition-colors ${
                  typeFilter === 'conto'
                    ? 'bg-[#9E1B24] border-[#9E1B24] text-[#F2EFE9]'
                    : 'bg-[#0C0D12] border-[#20222D] text-[#C8C4BC] hover:text-[#F2EFE9]'
                }`}
              >
                Contos
              </button>
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('todos');
                  setStatusFilter('em_breve');
                }}
                className={`px-3.5 py-1.5 rounded-[8px] border cursor-pointer transition-colors ${
                  statusFilter === 'em_breve'
                    ? 'bg-[#9E1B24] border-[#9E1B24] text-[#F2EFE9]'
                    : 'bg-[#0C0D12] border-[#20222D] text-[#C8C4BC] hover:text-[#F2EFE9]'
                }`}
              >
                Em Breve
              </button>
            </div>
          </nav>
        )}

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#1A1B22]">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#D4404A] font-semibold">
              Catálogo Editorial
            </p>
            <h2 className="mt-2 font-display text-4xl sm:text-5xl font-semibold text-[#F2EFE9] tracking-tight">
              Obras &amp; Contos
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Type Filter: Todos | Livros | Contos */}
            <div
              role="group"
              aria-label="Filtrar por formato literário"
              className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[#0C0D12] border border-[#20222D]"
            >
              {(
                [
                  { id: 'todos', label: 'Todos' },
                  { id: 'livro', label: 'Livros' },
                  { id: 'conto', label: 'Contos' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTypeFilter(item.id);
                    setCarouselIndex(0);
                  }}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    typeFilter === item.id
                      ? 'bg-[#9E1B24] text-[#F2EFE9]'
                      : 'text-[#C8C4BC] hover:text-[#F2EFE9]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Status Filter: Todos | Publicados | Pré-venda | Em breve */}
            <div
              role="group"
              aria-label="Filtrar por status"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[10px] bg-[#0C0D12] border border-[#20222D]"
            >
              {(
                [
                  { id: 'todos', label: 'Todos' },
                  { id: 'publicado', label: 'Publicados' },
                  { id: 'pre_venda', label: 'Pré-venda' },
                  { id: 'em_breve', label: 'Em breve' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(item.id);
                    setCarouselIndex(0);
                  }}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === item.id
                      ? 'bg-[#1D1F29] text-[#F2EFE9]'
                      : 'text-[#B5B2AA] hover:text-[#F2EFE9]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* View Switcher */}
            <div
              role="group"
              aria-label="Modo de exibição"
              className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[#0C0D12] border border-[#20222D]"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Exibir em grade lado a lado"
                className={`p-2 rounded-[8px] transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#1D1F29] text-[#F2EFE9]'
                    : 'text-[#A6A39B] hover:text-[#F2EFE9]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('carousel')}
                aria-label="Exibir em vitrine"
                className={`p-2 rounded-[8px] transition-colors cursor-pointer ${
                  viewMode === 'carousel'
                    ? 'bg-[#1D1F29] text-[#F2EFE9]'
                    : 'text-[#A6A39B] hover:text-[#F2EFE9]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Genre Filter Strip & Dedicated Page Link */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {genres.map((genre) => {
              const active = activeGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => {
                    setActiveGenre(genre);
                    setCarouselIndex(0);
                  }}
                  className={`px-3.5 py-1.5 rounded-[8px] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#9E1B24] text-[#F2EFE9]'
                      : 'bg-[#0D0E14] border border-[#1E2029] text-[#C8C4BC] hover:text-[#F2EFE9]'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>

          {!isDedicatedPage && onOpenCatalogPage && (
            <button
              type="button"
              onClick={onOpenCatalogPage}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F3A6AC] hover:text-[#F2EFE9] cursor-pointer whitespace-nowrap"
            >
              <span>Abrir página dedicada de Obras</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {loading ? (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="rounded-xl border border-[#1A1B22] bg-[#0B0C10] p-4 animate-pulse space-y-4"
              >
                <div className="aspect-[3/4] rounded-lg bg-[#14151C]" />
                <div className="h-4 w-1/3 bg-[#171820] rounded" />
                <div className="h-7 w-4/5 bg-[#1A1B24] rounded" />
              </div>
            ))}
          </div>
        ) : filteredWorks.length === 0 ? (
          <div className="mt-10 rounded-xl border border-[#1A1B22] bg-[#0B0C10] p-12 text-center">
            <BookOpen className="w-8 h-8 text-[#A6A39B] mx-auto mb-3" strokeWidth={1.25} />
            <p className="font-display text-2xl text-[#F2EFE9]">
              Nenhuma obra corresponde a este filtro
            </p>
            <button
              type="button"
              onClick={() => {
                setTypeFilter('todos');
                setStatusFilter('todos');
                setActiveGenre('Todos');
              }}
              className="btn-obsidian mt-4 px-4 py-2 text-xs text-[#F2EFE9] cursor-pointer"
            >
              Limpar filtros
            </button>
          </div>
        ) : viewMode === 'carousel' ? (
          <div className="mt-10">
            <AnimatePresence mode="wait">
              {filteredWorks[safeCarouselIndex] && (
                <motion.div
                  key={filteredWorks[safeCarouselIndex].id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="rounded-xl border border-[#222430] bg-[#0B0C10] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
                >
                  <div className="lg:col-span-5">
                    <button
                      type="button"
                      onClick={() => onOpenWorkPage(filteredWorks[safeCarouselIndex])}
                      className="group block relative aspect-[3/4] max-w-sm mx-auto rounded-lg overflow-hidden border border-[#242632] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.95)] cursor-pointer"
                    >
                      <ResilientImage
                        src={filteredWorks[safeCarouselIndex].coverUrl}
                        alt={`Capa de ${filteredWorks[safeCarouselIndex].title}`}
                        fallbackTitle={filteredWorks[safeCarouselIndex].title}
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                        containerClassName="w-full h-full"
                      />
                      <div className="book-spine-shadow absolute inset-0 pointer-events-none" />
                    </button>
                  </div>

                  <div className="lg:col-span-7 space-y-5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#C8C4BC]">
                      <span className="font-medium text-[#F2EFE9]">
                        {TYPE_LABELS[filteredWorks[safeCarouselIndex].workType]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#D4404A] font-medium">
                        {STATUS_LABELS[filteredWorks[safeCarouselIndex].status]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {filteredWorks[safeCarouselIndex].publicationDateLabel ||
                          filteredWorks[safeCarouselIndex].releaseYear}
                      </span>
                      {filteredWorks[safeCarouselIndex].seriesName ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {filteredWorks[safeCarouselIndex].seriesName}
                            {filteredWorks[safeCarouselIndex].seriesVolume
                              ? ` · Vol. ${filteredWorks[safeCarouselIndex].seriesVolume}`
                              : ''}
                          </span>
                        </>
                      ) : null}
                    </div>

                    <h3 className="font-display text-4xl sm:text-5xl font-semibold text-[#F2EFE9] leading-tight">
                      {filteredWorks[safeCarouselIndex].title}
                    </h3>

                    {filteredWorks[safeCarouselIndex].subtitle && (
                      <p className="font-display italic text-xl text-[#D6D3CD]">
                        {filteredWorks[safeCarouselIndex].subtitle}
                      </p>
                    )}

                    <p className="text-[15px] sm:text-base leading-relaxed text-[#C8C4BC]">
                      {filteredWorks[safeCarouselIndex].synopsis}
                    </p>

                    <div className="pt-4 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handlePrimaryWorkAction(filteredWorks[safeCarouselIndex])}
                        className="btn-crimson px-5 py-3 text-xs font-medium text-[#F2EFE9] cursor-pointer"
                      >
                        {getWorkActionLabel(filteredWorks[safeCarouselIndex])}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenWorkPage(filteredWorks[safeCarouselIndex])}
                        className="btn-obsidian px-5 py-3 text-xs font-medium text-[#F2EFE9] cursor-pointer"
                      >
                        Página completa &amp; ficha
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {filteredWorks.length > 1 && (
              <div className="mt-6 flex items-center justify-between">
                <span className="text-xs text-[#C8C4BC] font-mono-tabular">
                  {String(safeCarouselIndex + 1).padStart(2, '0')} /{' '}
                  {String(filteredWorks.length).padStart(2, '0')}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setCarouselIndex(
                        (prev) => (prev - 1 + filteredWorks.length) % filteredWorks.length
                      )
                    }
                    aria-label="Obra anterior"
                    className="btn-obsidian p-2.5 text-[#F2EFE9] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCarouselIndex((prev) => (prev + 1) % filteredWorks.length)
                    }
                    aria-label="Próxima obra"
                    className="btn-obsidian p-2.5 text-[#F2EFE9] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* All works (books & short stories) displayed side by side cleanly */
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredWorks.map((work) => (
              <article
                key={work.id}
                className="group flex flex-col rounded-xl border border-[#1E2029] bg-[#0B0C10] p-3 transition-colors duration-200 hover:border-[#3A3D4D]"
              >
                <button
                  type="button"
                  onClick={() => {
                    trackSiteEvent('work_click', { workSlug: work.slug });
                    onSelectWork(work);
                  }}
                  className="relative aspect-[3/4] w-full rounded-lg overflow-hidden bg-[#060709] cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E1B24]"
                >
                  <ResilientImage
                    src={work.coverUrl}
                    alt={`Capa de ${work.title}`}
                    fallbackTitle={work.title}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                    containerClassName="w-full h-full"
                  />
                  <div className="book-spine-shadow absolute inset-0 pointer-events-none" />
                </button>

                <div className="flex flex-1 flex-col justify-between p-3 pt-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#C8C4BC]">
                      <span className="font-medium text-[#F2EFE9]">
                        {work.workType === 'conto' ? 'Conto' : 'Livro'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          work.status === 'em_breve'
                            ? 'text-[#F3A6AC] font-medium'
                            : work.status === 'pre_venda'
                            ? 'text-[#FBBF24] font-medium'
                            : 'text-[#86EFAC] font-medium'
                        }
                      >
                        {STATUS_LABELS[work.status]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{work.releaseYear}</span>
                    </div>

                    {work.seriesName && (
                      <p className="mt-1 text-[11px] text-[#B5B2AA] truncate">
                        {work.seriesName}
                        {work.seriesVolume ? ` · Vol. ${work.seriesVolume}` : ''}
                      </p>
                    )}

                    <h3 className="mt-1.5 font-display text-xl sm:text-2xl font-semibold leading-tight text-[#F2EFE9]">
                      <button
                        type="button"
                        onClick={() => onOpenWorkPage(work)}
                        className="text-left hover:underline decoration-[#9E1B24] underline-offset-4 cursor-pointer"
                      >
                        {work.title}
                      </button>
                    </h3>

                    <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#B8B4AC] line-clamp-3">
                      {work.synopsis}
                    </p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-[#161820] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectWork(work)}
                        className="btn-obsidian px-3 py-1.5 text-xs font-medium text-[#F2EFE9] cursor-pointer whitespace-nowrap"
                      >
                        Sinopse
                      </button>

                      {getPrimaryWorkPrice(work) && (
                        <span className="text-xs font-mono-tabular font-semibold text-[#F2EFE9]">
                          {getPrimaryWorkPrice(work)}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenWorkPage(work)}
                      className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#D6D3CD] hover:text-[#F2EFE9] cursor-pointer whitespace-nowrap"
                    >
                      <span>Ficha</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Mobile-Safe Internally Scrollable Quick View Dialog */}
      <AnimatePresence>
        {selectedWork && (
          <motion.div
            key="work-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => onSelectWork(null)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-md p-0 sm:p-6"
          >
            <motion.div
              key="work-modal-card"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 14 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="work-modal-title"
              className="w-full max-w-3xl max-h-[92dvh] sm:max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[#242632] bg-[#0B0C10] overflow-hidden shadow-[0_32px_90px_-20px_rgba(0,0,0,0.96)]"
            >
              <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#1A1B22] bg-[#0B0C10]">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#C8C4BC] min-w-0">
                  <span className="font-medium text-[#F2EFE9]">
                    {TYPE_LABELS[selectedWork.workType]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#F3A6AC]">{STATUS_LABELS[selectedWork.status]}</span>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectWork(null)}
                  aria-label="Fechar detalhes da obra"
                  className="btn-obsidian w-10 h-10 flex items-center justify-center text-[#F2EFE9] shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-8">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-start">
                  <div className="md:col-span-5">
                    <div className="relative aspect-[3/4] max-w-[220px] md:max-w-none mx-auto rounded-lg overflow-hidden border border-[#242632] bg-[#050507]">
                      <ResilientImage
                        src={selectedWork.coverUrl}
                        alt={`Capa de ${selectedWork.title}`}
                        fallbackTitle={selectedWork.title}
                        className="w-full h-full object-cover"
                        containerClassName="w-full h-full"
                      />
                      <div className="book-spine-shadow absolute inset-0 pointer-events-none" />
                    </div>
                  </div>

                  <div className="md:col-span-7 flex flex-col">
                    <h3
                      id="work-modal-title"
                      className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EFE9] leading-tight"
                    >
                      {selectedWork.title}
                    </h3>

                    {selectedWork.subtitle && (
                      <p className="mt-2 font-display italic text-lg text-[#D6D3CD]">
                        “{selectedWork.subtitle}”
                      </p>
                    )}

                    <p className="mt-2 text-xs text-[#B5B2AA]">
                      {selectedWork.seriesName
                        ? `${selectedWork.seriesName}${
                            selectedWork.seriesVolume
                              ? ` · Volume ${selectedWork.seriesVolume}`
                              : ''
                          }`
                        : 'Obra solo'}{' '}
                      · {selectedWork.publicationDateLabel || selectedWork.releaseYear} ·{' '}
                      {selectedWork.genres?.join(', ') || selectedWork.genre}
                    </p>

                    <div className="mt-5 inline-flex items-center gap-1 p-1 rounded-[10px] bg-[#060709] border border-[#1D1F28] self-start">
                      <button
                        type="button"
                        onClick={() => setModalTab('synopsis')}
                        className={`px-4 py-1.5 rounded-[8px] text-xs font-medium transition-colors cursor-pointer ${
                          modalTab === 'synopsis'
                            ? 'bg-[#9E1B24] text-[#F2EFE9]'
                            : 'text-[#C8C4BC] hover:text-[#F2EFE9]'
                        }`}
                      >
                        Sinopse
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setModalTab('excerpt');
                          trackSiteEvent('sample_read', { workSlug: selectedWork.slug });
                        }}
                        className={`px-4 py-1.5 rounded-[8px] text-xs font-medium transition-colors cursor-pointer ${
                          modalTab === 'excerpt'
                            ? 'bg-[#9E1B24] text-[#F2EFE9]'
                            : 'text-[#C8C4BC] hover:text-[#F2EFE9]'
                        }`}
                      >
                        Prévia de Leitura
                      </button>
                    </div>

                    {modalTab === 'synopsis' ? (
                      <p className="mt-5 text-sm sm:text-[15px] leading-relaxed text-[#D6D3CD] whitespace-pre-line">
                        {selectedWork.synopsis}
                      </p>
                    ) : (
                      <div className="mt-5 p-4 sm:p-5 rounded-xl bg-[#07080C] border border-[#1E202A] space-y-3">
                        <p className="font-display italic text-lg leading-relaxed text-[#EFECE6] whitespace-pre-line">
                          {selectedWork.samplePages?.[0] ||
                            `“${selectedWork.subtitle || selectedWork.synopsis}”`}
                        </p>
                        {selectedWork.samplePages && selectedWork.samplePages.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const target = selectedWork;
                              onSelectWork(null);
                              onOpenWorkPage(target);
                            }}
                            className="text-xs text-[#F3A6AC] hover:text-[#F2EFE9] underline underline-offset-4 cursor-pointer"
                          >
                            Continuar lendo todas as {selectedWork.samplePages.length} páginas da prévia →
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="shrink-0 px-4 sm:px-6 py-3.5 border-t border-[#1A1B22] bg-[#0B0C10] flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => handlePrimaryWorkAction(selectedWork)}
                  className="btn-crimson inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-[#F2EFE9] cursor-pointer"
                >
                  {selectedWork.status === 'em_breve' ? (
                    <BellRing className="w-3.5 h-3.5" />
                  ) : (
                    <ShoppingBag className="w-3.5 h-3.5" />
                  )}
                  <span>{getWorkActionLabel(selectedWork)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const target = selectedWork;
                    onSelectWork(null);
                    onOpenWorkPage(target);
                  }}
                  className="btn-obsidian inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#F2EFE9] cursor-pointer"
                >
                  <span>Abrir página da obra</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
