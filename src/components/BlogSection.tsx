import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookText,
  Calendar,
  Check,
  Clock,
  Share2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { formatFirestoreDate, formatReadingTime } from '../lib/dataService';
import { BlogPost, SiteSettings } from '../types';
import { ResilientImage } from './ResilientImage';

interface BlogSectionProps {
  posts: BlogPost[];
  loading: boolean;
  settings: SiteSettings;
  selectedPost: BlogPost | null;
  onSelectPost: (post: BlogPost | null) => void;
  isDedicatedPage?: boolean;
  onOpenBlogPage?: () => void;
  onBackHome?: () => void;
  onNavigateNewsletter?: () => void;
}

function ArticleReaderOverlay({
  post,
  brandName,
  onClose,
}: {
  post: BlogPost;
  brandName: string;
  onClose: () => void;
}) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ container: scrollContainerRef });
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 32 });

  const [fontScale, setFontScale] = useState<'normal' | 'large'>('normal');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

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
    <motion.div
      key="post-reader-overlay"
      ref={scrollContainerRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-[#050507]/96 backdrop-blur-xl"
    >
      <div className="sticky top-0 z-20 border-b border-[#1A1B22] bg-[#050507]/92 backdrop-blur-md">
        <motion.div
          style={{ scaleX }}
          className="h-[2px] origin-left bg-gradient-to-r from-[#86141C] via-[#DC2626] to-[#F2EFE9]"
        />
        <div className="mx-auto max-w-4xl px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <span className="font-display text-base sm:text-lg tracking-[0.14em] text-[#C8C4BC] whitespace-nowrap truncate">
            {brandName || 'ITALO BELMONTE'} · DIÁRIO
          </span>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setFontScale((s) => (s === 'normal' ? 'large' : 'normal'))}
              className="btn-obsidian px-3 py-1.5 text-xs font-medium text-[#E5E2DC] cursor-pointer"
              title="Alternar tamanho do texto"
            >
              {fontScale === 'normal' ? 'A+' : 'A-'}
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="btn-obsidian inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E5E2DC] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Compartilhar</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar artigo"
              className="btn-crimson inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#F2EFE9] cursor-pointer"
            >
              <span>Fechar</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <article className="mx-auto max-w-3xl px-5 sm:px-6 py-10 sm:py-16">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#C8C4BC]">
          <span className="inline-flex items-center gap-1.5 font-mono-tabular">
            <Calendar className="w-3.5 h-3.5 text-[#D4404A]" />
            {formatFirestoreDate(post.publishedAt)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#D4404A]" />
            <span>{formatReadingTime(post.readingTime)}</span>
          </span>
        </div>

        <h1 className="mt-4 font-display text-3xl sm:text-5xl font-semibold leading-tight text-[#F2EFE9] [text-wrap:balance]">
          {post.title}
        </h1>

        <p className="mt-4 font-display italic text-xl text-[#D6D3CD] leading-relaxed">
          {post.excerpt}
        </p>

        {post.coverUrl && (
          <div className="mt-8 aspect-[16/9] w-full rounded-xl overflow-hidden border border-[#1E2029] bg-[#0B0C10]">
            <ResilientImage
              src={post.coverUrl}
              alt={post.title}
              fallbackTitle={post.title}
              className="w-full h-full object-cover"
              containerClassName="w-full h-full"
            />
          </div>
        )}

        <div
          className={`mt-10 space-y-6 leading-[1.85] text-[#E5E2DC] transition-all ${
            fontScale === 'large' ? 'text-lg sm:text-[19px]' : 'text-base sm:text-[17px]'
          }`}
        >
          {post.content
            .split(/\n{2,}/)
            .filter((p) => p.trim().length > 0)
            .map((paragraph, i) => (
              <p key={i} className="whitespace-pre-line">
                {paragraph.trim()}
              </p>
            ))}
        </div>

        <div className="mt-14 pt-8 border-t border-[#1A1B22] flex items-center justify-between">
          <span className="text-xs text-[#B5B2AA]">Por {brandName || 'Italo Belmonte'}</span>
          <button
            type="button"
            onClick={onClose}
            className="btn-crimson px-5 py-2.5 text-xs font-medium text-[#F2EFE9] cursor-pointer"
          >
            Voltar ao Diário
          </button>
        </div>
      </article>
    </motion.div>
  );
}

export function BlogSection({
  posts,
  loading,
  settings,
  selectedPost,
  onSelectPost,
  isDedicatedPage = false,
  onOpenBlogPage,
  onBackHome,
  onNavigateNewsletter,
}: BlogSectionProps) {
  return (
    <section
      id="diario"
      className="relative z-20 w-full border-b border-[#1A1B22] bg-[#08090C] overflow-hidden"
    >
      {settings.blogBannerUrl && (
        <>
          <div className="absolute inset-0 pointer-events-none opacity-12">
            <ResilientImage
              src={settings.blogBannerUrl}
              alt="Fundo editorial do Diário"
              fallbackTitle="Diário"
              className="w-full h-full object-cover"
              containerClassName="w-full h-full"
            />
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#08090C] via-[#08090C]/85 to-[#08090C] pointer-events-none"
          />
        </>
      )}

      {/* Dedicated /diario Topic Navigation Bar */}
      {isDedicatedPage && (
        <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6 lg:px-8 pt-8">
          <nav
            aria-label="Navegação do Diário"
            className="pb-4 border-b border-[#1A1B22] flex flex-wrap items-center justify-between gap-3"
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
              <a
                href="#lista-artigos"
                onClick={(e) => {
                  e.preventDefault();
                  document.querySelector('#lista-artigos')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-3.5 py-1.5 rounded-[8px] bg-[#9E1B24] text-[#F2EFE9]"
              >
                Todos os Artigos ({posts.length})
              </a>
              {onNavigateNewsletter && (
                <button
                  type="button"
                  onClick={onNavigateNewsletter}
                  className="px-3.5 py-1.5 rounded-[8px] bg-[#0C0D12] border border-[#20222D] text-[#C8C4BC] hover:text-[#F2EFE9] cursor-pointer"
                >
                  Receber no E-mail
                </button>
              )}
            </div>
          </nav>
        </div>
      )}

      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6 lg:px-8 pt-14 sm:pt-18 pb-10 border-b border-[#1A1B22]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#D4404A] font-semibold">
              Blog &amp; Atualizações
            </p>
            <h2 className="mt-2 font-display text-4xl sm:text-5xl font-semibold text-[#F2EFE9] tracking-tight">
              Diário de Sombras
            </h2>
          </div>

          <div className="flex flex-col items-start md:items-end gap-3">
            <p className="text-sm text-[#C8C4BC] max-w-md leading-relaxed md:text-right">
              Bastidores de escrita, notas de pesquisa, reflexões sobre suspense e anúncios de novos lançamentos.
            </p>
            {!isDedicatedPage && onOpenBlogPage && (
              <button
                type="button"
                onClick={onOpenBlogPage}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F3A6AC] hover:text-[#F2EFE9] cursor-pointer"
              >
                <span>Abrir página completa do Diário</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Full-Width Edge-Bleed Editorial Rows */}
      <div id="lista-artigos">
        {loading ? (
          <div className="relative z-10 mx-auto max-w-5xl px-5 sm:px-6 py-16 space-y-6 animate-pulse">
            <div className="h-32 bg-[#12131A] rounded-lg" />
            <div className="h-32 bg-[#12131A] rounded-lg" />
          </div>
        ) : posts.length === 0 ? (
          <div className="relative z-10 mx-auto max-w-4xl px-5 sm:px-6 py-16 text-center">
            <BookText className="w-8 h-8 text-[#A6A39B] mx-auto mb-3" strokeWidth={1.25} />
            <p className="font-display text-2xl text-[#F2EFE9]">Nenhum artigo publicado ainda</p>
            <p className="mt-2 text-sm text-[#B5B2AA]">
              Novas notas e ensaios serão publicados em breve.
            </p>
          </div>
        ) : (
          <div className="relative z-10 divide-y divide-[#1A1B22]">
            {posts.map((post, idx) => {
              const reverse = idx % 2 === 1;
              return (
                <article key={post.id} className="group w-full">
                  <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                    <button
                      type="button"
                      onClick={() => onSelectPost(post)}
                      className={`lg:col-span-5 relative min-h-[260px] sm:min-h-[340px] overflow-hidden bg-[#050507] cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E1B24] ${
                        reverse ? 'lg:order-2' : 'lg:order-1'
                      }`}
                    >
                      <ResilientImage
                        src={post.coverUrl}
                        alt={post.title}
                        fallbackTitle={post.title}
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                        containerClassName="w-full h-full"
                      />
                      <div
                        aria-hidden="true"
                        className={`absolute inset-0 bg-gradient-to-t from-[#08090C]/80 via-transparent to-transparent ${
                          reverse
                            ? 'lg:bg-gradient-to-l lg:from-transparent lg:to-[#08090C]'
                            : 'lg:bg-gradient-to-r lg:from-transparent lg:to-[#08090C]'
                        }`}
                      />
                    </button>

                    <div
                      className={`lg:col-span-7 flex items-center py-10 sm:py-14 px-5 sm:px-10 lg:px-16 ${
                        reverse ? 'lg:order-1 lg:justify-end' : 'lg:order-2'
                      }`}
                    >
                      <div className="w-full max-w-xl space-y-4">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#C8C4BC]">
                          <span className="font-mono-tabular">
                            {formatFirestoreDate(post.publishedAt)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatReadingTime(post.readingTime)}</span>
                        </div>

                        <h3 className="font-display text-2xl sm:text-4xl font-semibold leading-snug text-[#F2EFE9]">
                          <button
                            type="button"
                            onClick={() => onSelectPost(post)}
                            className="text-left cursor-pointer hover:underline decoration-[#9E1B24] underline-offset-4"
                          >
                            {post.title}
                          </button>
                        </h3>

                        <p className="text-[15px] leading-relaxed text-[#B8B4AC]">
                          {post.excerpt}
                        </p>

                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={() => onSelectPost(post)}
                            className="btn-obsidian group/btn inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-[#F2EFE9] cursor-pointer"
                          >
                            <span>Ler artigo completo</span>
                            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:translate-x-1" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <AnimatePresence>
        {selectedPost && (
          <ArticleReaderOverlay
            post={selectedPost}
            brandName={settings.brandName}
            onClose={() => onSelectPost(null)}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
