import { useRef, useState } from 'react';
import {
  ArrowRight,
  BookText,
  Calendar,
  Check,
  Clock,
  Share2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { formatFirestoreDate } from '../lib/dataService';
import { BlogPost } from '../types';
import { ResilientImage } from './ResilientImage';

interface BlogSectionProps {
  posts: BlogPost[];
  loading: boolean;
  selectedPost: BlogPost | null;
  onSelectPost: (post: BlogPost | null) => void;
}

function ArticleReaderOverlay({
  post,
  onClose,
}: {
  post: BlogPost;
  onClose: () => void;
}) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ container: scrollContainerRef });
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 32 });

  const [fontScale, setFontScale] = useState<'normal' | 'large'>('normal');
  const [copied, setCopied] = useState(false);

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
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-50 overflow-y-auto bg-[#050507]/95 backdrop-blur-xl"
    >
      <div className="sticky top-0 z-20 border-b border-[#1A1B22] bg-[#050507]/90 backdrop-blur-md">
        <motion.div
          style={{ scaleX }}
          className="h-[2px] origin-left bg-gradient-to-r from-[#86141C] via-[#DC2626] to-[#F2EFE9]"
        />
        <div className="mx-auto max-w-4xl px-6 py-3.5 flex items-center justify-between gap-4">
          <span className="font-display text-lg tracking-[0.14em] text-[#9C9A94] whitespace-nowrap">
            ITALO BELMONTE · DIÁRIO
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFontScale((s) => (s === 'normal' ? 'large' : 'normal'))}
              className="btn-obsidian px-3.5 py-1.5 text-xs font-medium text-[#D6D3CD] cursor-pointer"
              title="Alternar tamanho do texto"
            >
              {fontScale === 'normal' ? 'A+' : 'A-'}
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="btn-obsidian inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#D6D3CD] cursor-pointer"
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
              className="btn-crimson inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-[#F2EFE9] cursor-pointer"
            >
              <span>Fechar</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <motion.article
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 10 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto max-w-3xl px-6 py-12 sm:py-16"
      >
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#9C9A94]">
          <span className="inline-flex items-center gap-1.5 font-mono-tabular">
            <Calendar className="w-3.5 h-3.5 text-[#9E1B24]" />
            {formatFirestoreDate(post.publishedAt)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#9E1B24]" />
            {post.readingTime} de leitura
          </span>
        </div>

        <h1 className="mt-4 font-display text-3xl sm:text-5xl font-semibold leading-tight text-[#F2EFE9] [text-wrap:balance]">
          {post.title}
        </h1>

        <p className="mt-4 font-display italic text-xl text-[#B8B4AC] leading-relaxed">
          {post.excerpt}
        </p>

        {post.coverUrl && (
          <div className="mt-8 aspect-[16/9] w-full rounded-3xl overflow-hidden border border-[#1E2029] bg-[#0B0C10]">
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
          className={`mt-10 space-y-6 leading-[1.85] text-[#D6D3CD] transition-all ${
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
          <span className="text-xs text-[#6D6B66]">Por Italo Belmonte</span>
          <button
            type="button"
            onClick={onClose}
            className="btn-crimson px-6 py-2.5 text-xs font-medium text-[#F2EFE9] cursor-pointer"
          >
            Voltar ao Diário
          </button>
        </div>
      </motion.article>
    </motion.div>
  );
}

export function BlogSection({
  posts,
  loading,
  selectedPost,
  onSelectPost,
}: BlogSectionProps) {
  return (
    <section id="diario" className="relative z-20 border-b border-[#1A1B22] bg-[#08090C] py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-10 border-b border-[#1A1B22]">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#9E1B24] font-medium">
              Blog &amp; Atualizações
            </p>
            <h2 className="mt-2 font-display text-4xl sm:text-5xl font-semibold text-[#F2EFE9] tracking-tight">
              Diário de Sombras
            </h2>
          </div>
          <p className="text-sm text-[#9C9A94] max-w-md">
            Bastidores de escrita, anotações de pesquisa, reflexões sobre suspense e anúncios de novos lançamentos.
          </p>
        </div>

        {loading ? (
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-8">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="rounded-2xl border border-[#1A1B22] bg-[#0C0D12] p-6 animate-pulse space-y-4"
              >
                <div className="aspect-[4/3] rounded-xl bg-[#14151C]" />
                <div className="h-4 w-1/3 bg-[#171820] rounded-full" />
                <div className="h-7 w-5/6 bg-[#1A1B24] rounded-lg" />
                <div className="h-12 w-full bg-[#14151C] rounded-lg" />
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="mt-12 rounded-3xl border border-[#1A1B22] bg-[#0B0C10] p-12 text-center">
            <BookText className="w-8 h-8 text-[#6D6B66] mx-auto mb-3" strokeWidth={1.25} />
            <p className="font-display text-2xl text-[#F2EFE9]">Nenhum artigo publicado ainda</p>
            <p className="mt-2 text-sm text-[#9C9A94]">
              Novas notas e ensaios serão publicados em breve.
            </p>
          </div>
        ) : (
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-8">
            {posts.map((post, idx) => (
              <motion.article
                key={post.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{ y: -4 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                className="group flex flex-col rounded-2xl border border-[#1E2029] bg-[#0B0C10] hover:border-[#9E1B24]/60 hover:shadow-[0_22px_50px_-16px_rgba(158,27,36,0.25)] transition-all duration-300 p-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectPost(post)}
                  className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#050507] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E1B24]"
                >
                  <ResilientImage
                    src={post.coverUrl}
                    alt={post.title}
                    fallbackTitle={post.title}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    containerClassName="w-full h-full"
                  />
                </button>

                <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#9C9A94]">
                      <span className="font-mono-tabular">{formatFirestoreDate(post.publishedAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.readingTime} de leitura</span>
                    </div>

                    <h3 className="mt-3 font-display text-2xl sm:text-3xl font-semibold leading-snug text-[#F2EFE9] group-hover:text-white">
                      <button
                        type="button"
                        onClick={() => onSelectPost(post)}
                        className="text-left cursor-pointer hover:underline decoration-[#9E1B24] underline-offset-4"
                      >
                        {post.title}
                      </button>
                    </h3>

                    <p className="mt-3 text-sm leading-relaxed text-[#9C9A94] line-clamp-3">
                      {post.excerpt}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#161820]">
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
              </motion.article>
            ))}
          </div>
        )}
      </div>

      <AnimatePresence>
        {selectedPost && (
          <ArticleReaderOverlay post={selectedPost} onClose={() => onSelectPost(null)} />
        )}
      </AnimatePresence>
    </section>
  );
}
