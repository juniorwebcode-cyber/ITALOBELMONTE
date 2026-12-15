import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Work } from '../types';
import { ResilientImage } from './ResilientImage';

interface WorksSectionProps {
  works: Work[];
  loading: boolean;
  selectedWork: Work | null;
  onSelectWork: (work: Work | null) => void;
}

function getExcerptForWork(work: Work): string {
  const titleLower = work.title.toLowerCase();
  if (titleLower.includes('espelhos')) {
    return '“O vidro da sala de jantar não estava embaçado pelo frio da serra. Quando aproximei a lanterna, percebi que a cadeira refletida permanecia voltada para a janela — embora, às minhas costas, ela estivesse encostada na parede desde ontem à noite.”';
  }
  if (titleLower.includes('neblina')) {
    return '“Às quatro da tarde a represa desapareceu por completo sob a bruma. Só se ouvia o rangido regular do cais de madeira, como se alguém medisse passos do outro lado da margem esperando a água baixar.”';
  }
  if (titleLower.includes('carta')) {
    return '“A quarta folha não trazia assinatura, apenas um horário datilografado no canto inferior direito e o cheiro persistente de papel queimado antes mesmo de qualquer chama tocar o arquivo.”';
  }
  return `“${work.subtitle || work.synopsis.slice(0, 180)}”`;
}

export function WorksSection({
  works,
  loading,
  selectedWork,
  onSelectWork,
}: WorksSectionProps) {
  const [activeGenre, setActiveGenre] = useState<string>('Todas');
  const [viewMode, setViewMode] = useState<'grid' | 'carousel'>('grid');
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [modalTab, setModalTab] = useState<'synopsis' | 'excerpt'>('synopsis');

  const genres = useMemo(() => {
    const set = new Set<string>(['Todas']);
    works.forEach((w) => {
      if (w.genre) set.add(w.genre);
    });
    return Array.from(set);
  }, [works]);

  const filteredWorks = useMemo(() => {
    if (activeGenre === 'Todas') return works;
    return works.filter((w) => w.genre === activeGenre);
  }, [works, activeGenre]);

  const safeCarouselIndex =
    filteredWorks.length > 0 ? Math.min(carouselIndex, filteredWorks.length - 1) : 0;

  const handleOpenWork = (work: Work) => {
    setModalTab('synopsis');
    onSelectWork(work);
  };

  const handleExternalClick = (link: string) => {
    if (!link) return;
    if (link.startsWith('#')) {
      document.querySelector(link)?.scrollIntoView({ behavior: 'smooth' });
      onSelectWork(null);
    } else {
      window.location.assign(link);
    }
  };

  return (
    <section id="obras" className="relative z-20 border-b border-[#1A1B22] bg-[#07080B] py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-[#1A1B22]">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#9E1B24] font-medium">
              Bibliografia Selecionada
            </p>
            <h2 className="mt-2 font-display text-4xl sm:text-5xl font-semibold text-[#F2EFE9] tracking-tight">
              Obras Publicadas
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Interactive Genre Filter Tabs */}
            <div
              role="tablist"
              aria-label="Filtrar obras por gênero"
              className="flex flex-wrap items-center gap-1 p-1.5 rounded-full bg-[#0C0D12] border border-[#1E2029]"
            >
              {genres.map((genre) => {
                const active = activeGenre === genre;
                return (
                  <button
                    key={genre}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActiveGenre(genre);
                      setCarouselIndex(0);
                    }}
                    className={`relative px-4 py-2 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active ? 'text-[#F2EFE9]' : 'text-[#9C9A94] hover:text-[#F2EFE9]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="genre-active-pill"
                        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                        className="absolute inset-0 rounded-full bg-[#9E1B24] shadow-[0_4px_16px_rgba(158,27,36,0.5)]"
                      />
                    )}
                    <span className="relative z-10">{genre}</span>
                  </button>
                );
              })}
            </div>

            {/* Grid / Carousel View Switcher */}
            <div
              role="group"
              aria-label="Modo de exibição"
              className="flex items-center gap-1 p-1.5 rounded-full bg-[#0C0D12] border border-[#1E2029]"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Exibir em grade"
                className={`p-2 rounded-full transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#1D1F29] text-[#F2EFE9]'
                    : 'text-[#6D6B66] hover:text-[#F2EFE9]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('carousel')}
                aria-label="Exibir em vitrine cinemática"
                className={`p-2 rounded-full transition-colors cursor-pointer ${
                  viewMode === 'carousel'
                    ? 'bg-[#1D1F29] text-[#F2EFE9]'
                    : 'text-[#6D6B66] hover:text-[#F2EFE9]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-2xl border border-[#1A1B22] bg-[#0B0C10] p-5 animate-pulse space-y-4"
              >
                <div className="aspect-[3/4] rounded-xl bg-[#14151C]" />
                <div className="h-4 w-1/3 bg-[#171820] rounded-full" />
                <div className="h-7 w-4/5 bg-[#1A1B24] rounded-lg" />
                <div className="h-14 w-full bg-[#14151C] rounded-lg" />
              </div>
            ))}
          </div>
        ) : filteredWorks.length === 0 ? (
          <div className="mt-12 rounded-3xl border border-[#1A1B22] bg-[#0B0C10] p-12 text-center">
            <BookOpen className="w-8 h-8 text-[#6D6B66] mx-auto mb-3" strokeWidth={1.25} />
            <p className="font-display text-2xl text-[#F2EFE9]">
              Nenhuma obra encontrada neste gênero
            </p>
            <p className="mt-2 text-sm text-[#9C9A94]">
              Selecione outra categoria acima para explorar o catálogo.
            </p>
          </div>
        ) : viewMode === 'carousel' ? (
          <div className="mt-12">
            <AnimatePresence mode="wait">
              {filteredWorks[safeCarouselIndex] && (
                <motion.div
                  key={filteredWorks[safeCarouselIndex].id}
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="rounded-3xl border border-[#222430] bg-[#0B0C10] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]"
                >
                  <div className="lg:col-span-5">
                    <div className="relative aspect-[3/4] max-w-sm mx-auto rounded-2xl overflow-hidden border border-[#242632] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.95)]">
                      <ResilientImage
                        src={filteredWorks[safeCarouselIndex].coverUrl}
                        alt={`Capa de ${filteredWorks[safeCarouselIndex].title}`}
                        fallbackTitle={filteredWorks[safeCarouselIndex].title}
                        className="w-full h-full object-cover"
                        containerClassName="w-full h-full"
                      />
                      <div className="book-spine-shadow absolute inset-0 pointer-events-none" />
                    </div>
                  </div>

                  <div className="lg:col-span-7 space-y-5">
                    <div className="flex items-center gap-2 text-xs text-[#9C9A94]">
                      <span className="font-mono-tabular">
                        {filteredWorks[safeCarouselIndex].releaseYear}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{filteredWorks[safeCarouselIndex].genre}</span>
                    </div>

                    <h3 className="font-display text-4xl sm:text-5xl font-semibold text-[#F2EFE9] leading-tight">
                      {filteredWorks[safeCarouselIndex].title}
                    </h3>

                    {filteredWorks[safeCarouselIndex].subtitle && (
                      <p className="font-display italic text-xl text-[#D6D3CD]">
                        {filteredWorks[safeCarouselIndex].subtitle}
                      </p>
                    )}

                    <p className="text-[15px] sm:text-base leading-relaxed text-[#9C9A94]">
                      {filteredWorks[safeCarouselIndex].synopsis}
                    </p>

                    <div className="pt-4 flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => handleOpenWork(filteredWorks[safeCarouselIndex])}
                        className="btn-crimson px-6 py-3 text-xs font-medium tracking-wide text-[#F2EFE9] cursor-pointer"
                      >
                        Ler sinopse e trecho
                      </button>

                      {filteredWorks[safeCarouselIndex].externalLink &&
                        (filteredWorks[safeCarouselIndex].externalLink.startsWith('#') ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleExternalClick(filteredWorks[safeCarouselIndex].externalLink)
                            }
                            className="btn-obsidian inline-flex items-center gap-2 px-5 py-3 text-xs font-medium text-[#F2EFE9] cursor-pointer"
                          >
                            <span>Acessar</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <a
                            href={filteredWorks[safeCarouselIndex].externalLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-obsidian inline-flex items-center gap-2 px-5 py-3 text-xs font-medium text-[#F2EFE9]"
                          >
                            <span>Adquirir</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </a>
                        ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {filteredWorks.length > 1 && (
              <div className="mt-6 flex items-center justify-between">
                <span className="text-xs text-[#9C9A94] font-mono-tabular">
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
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredWorks.map((work, idx) => (
              <motion.article
                key={work.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{ y: -5 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                className="group flex flex-col rounded-2xl border border-[#1E2029] bg-[#0B0C10] hover:border-[#9E1B24]/60 hover:shadow-[0_22px_50px_-16px_rgba(158,27,36,0.28)] transition-all duration-300 overflow-hidden p-3"
              >
                <button
                  type="button"
                  onClick={() => handleOpenWork(work)}
                  className="relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-[#060709] cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E1B24]"
                >
                  <ResilientImage
                    src={work.coverUrl}
                    alt={`Capa do livro ${work.title}`}
                    fallbackTitle={work.title}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                    containerClassName="w-full h-full"
                  />
                  <div className="book-spine-shadow absolute inset-0 pointer-events-none" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C10]/90 via-transparent to-transparent opacity-70 group-hover:opacity-90 transition-opacity" />

                  <span className="btn-crimson absolute bottom-4 right-4 px-4 py-2 text-[11px] font-medium text-[#F2EFE9] opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
                    Explorar obra
                  </span>
                </button>

                <div className="flex flex-1 flex-col justify-between p-4 pt-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#9C9A94]">
                      <span className="font-mono-tabular">{work.releaseYear}</span>
                      <span aria-hidden="true">·</span>
                      <span>{work.genre}</span>
                    </div>

                    <h3 className="mt-2.5 font-display text-2xl sm:text-[1.75rem] font-semibold leading-tight text-[#F2EFE9]">
                      {work.title}
                    </h3>

                    {work.subtitle && (
                      <p className="mt-1.5 font-display italic text-base text-[#B8B4AC]">
                        {work.subtitle}
                      </p>
                    )}

                    <p className="mt-3 text-sm leading-relaxed text-[#9C9A94] line-clamp-3">
                      {work.synopsis}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#161820] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => handleOpenWork(work)}
                      className="btn-obsidian px-4 py-2 text-xs font-medium text-[#F2EFE9] cursor-pointer whitespace-nowrap"
                    >
                      Ler sinopse
                    </button>

                    {work.externalLink &&
                      (work.externalLink.startsWith('#') ? (
                        <button
                          type="button"
                          onClick={() => handleExternalClick(work.externalLink)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium text-[#9C9A94] hover:text-[#F2EFE9] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span>Acessar</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <a
                          href={work.externalLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium text-[#9C9A94] hover:text-[#F2EFE9] transition-colors whitespace-nowrap"
                        >
                          <span>Adquirir</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      ))}
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>

      {/* Upgraded Book Detail & Reading Excerpt Modal */}
      <AnimatePresence>
        {selectedWork && (
          <motion.div
            key="work-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => onSelectWork(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 sm:p-6 overflow-y-auto"
          >
            <motion.div
              key="work-modal-card"
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="work-modal-title"
              className="relative w-full max-w-3xl rounded-3xl border border-[#242632] bg-[#0B0C10] overflow-hidden my-auto shadow-[0_32px_90px_-20px_rgba(0,0,0,0.95)]"
            >
              <button
                type="button"
                onClick={() => onSelectWork(null)}
                aria-label="Fechar detalhes da obra"
                className="btn-obsidian absolute top-4 right-4 z-10 p-2.5 text-[#F2EFE9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
                <div className="md:col-span-5 relative aspect-[3/4] md:aspect-auto bg-[#050507]">
                  <ResilientImage
                    src={selectedWork.coverUrl}
                    alt={`Capa de ${selectedWork.title}`}
                    fallbackTitle={selectedWork.title}
                    className="w-full h-full object-cover"
                    containerClassName="w-full h-full min-h-[280px]"
                  />
                  <div className="book-spine-shadow absolute inset-0 pointer-events-none" />
                </div>

                <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#9C9A94]">
                      <span className="font-mono-tabular">{selectedWork.releaseYear}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedWork.genre}</span>
                    </div>

                    <h3
                      id="work-modal-title"
                      className="mt-3 font-display text-3xl sm:text-4xl font-semibold text-[#F2EFE9] leading-tight"
                    >
                      {selectedWork.title}
                    </h3>

                    {selectedWork.subtitle && (
                      <p className="mt-2 font-display italic text-lg text-[#D6D3CD]">
                        {selectedWork.subtitle}
                      </p>
                    )}

                    {/* Synopsis / Excerpt Switcher */}
                    <div className="mt-6 inline-flex items-center gap-1 p-1 rounded-full bg-[#060709] border border-[#1D1F28]">
                      <button
                        type="button"
                        onClick={() => setModalTab('synopsis')}
                        className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                          modalTab === 'synopsis'
                            ? 'bg-[#9E1B24] text-[#F2EFE9]'
                            : 'text-[#9C9A94] hover:text-[#F2EFE9]'
                        }`}
                      >
                        Sinopse
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalTab('excerpt')}
                        className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                          modalTab === 'excerpt'
                            ? 'bg-[#9E1B24] text-[#F2EFE9]'
                            : 'text-[#9C9A94] hover:text-[#F2EFE9]'
                        }`}
                      >
                        Trecho Exclusivo
                      </button>
                    </div>

                    <AnimatePresence mode="wait">
                      {modalTab === 'synopsis' ? (
                        <motion.p
                          key="tab-synopsis"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2 }}
                          className="mt-5 text-sm sm:text-[15px] leading-relaxed text-[#B8B4AC] whitespace-pre-line"
                        >
                          {selectedWork.synopsis}
                        </motion.p>
                      ) : (
                        <motion.blockquote
                          key="tab-excerpt"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2 }}
                          className="mt-5 p-5 rounded-2xl bg-[#07080C] border border-[#1E202A] font-display italic text-lg leading-relaxed text-[#E3DFD7]"
                        >
                          {getExcerptForWork(selectedWork)}
                        </motion.blockquote>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="mt-8 pt-6 border-t border-[#1A1B22] flex flex-wrap items-center gap-3">
                    {selectedWork.externalLink &&
                      (selectedWork.externalLink.startsWith('#') ? (
                        <button
                          type="button"
                          onClick={() => handleExternalClick(selectedWork.externalLink)}
                          className="btn-crimson inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium tracking-wide text-[#F2EFE9] cursor-pointer"
                        >
                          <span>Receber novidades desta obra</span>
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                      ) : (
                        <a
                          href={selectedWork.externalLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-crimson inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium tracking-wide text-[#F2EFE9]"
                        >
                          <span>Acessar / Adquirir obra</span>
                          <ArrowUpRight className="w-4 h-4" />
                        </a>
                      ))}

                    <button
                      type="button"
                      onClick={() => onSelectWork(null)}
                      className="btn-obsidian px-5 py-2.5 text-xs text-[#D6D3CD] cursor-pointer"
                    >
                      Fechar
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
