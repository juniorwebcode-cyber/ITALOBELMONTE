import { ArrowUp } from 'lucide-react';
import { INSTAGRAM_URL, THREADS_URL } from '../data/showcaseDefaults';
import { trackSiteEvent } from '../lib/analytics';
import { SiteSettings } from '../types';
import { LegalDocType } from './LegalModals';
import { InstagramOfficialIcon, ThreadsOfficialIcon } from './SocialIcons';

interface FooterProps {
  settings: SiteSettings;
  onNavigatePath: (path: string) => void;
  onNavigateSection: (hash: string) => void;
  onOpenLegal: (doc: LegalDocType) => void;
  onOpenUnsubscribe: () => void;
  onOpenAdmin: () => void;
  isAdminLoggedIn?: boolean;
}

export function Footer({
  settings,
  onNavigatePath,
  onNavigateSection,
  onOpenLegal,
  onOpenUnsubscribe,
  onOpenAdmin,
  isAdminLoggedIn = false,
}: FooterProps) {
  const igUrl = settings.instagramUrl || INSTAGRAM_URL;
  const thUrl = settings.threadsUrl || THREADS_URL;

  return (
    <footer className="relative z-20 bg-[#050507] py-12 sm:py-14 border-t border-[#1A1B22]">
      <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="text-center md:text-left">
            <span className="font-display text-lg tracking-[0.16em] text-[#F2EFE9]">
              {settings.brandName || 'ITALO BELMONTE'}
            </span>
            {settings.tagline && (
              <p className="mt-1 text-xs text-[#B5B2AA]">{settings.tagline}</p>
            )}
          </div>

          <nav aria-label="Links do rodapé" className="flex flex-wrap items-center justify-center gap-6 text-xs text-[#C8C4BC]">
            <a
              href="/lancamento"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePath('/lancamento');
              }}
              className="hover:text-[#F2EFE9] transition-colors"
            >
              Lançamento
            </a>
            <a
              href="/obras"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePath('/obras');
              }}
              className="hover:text-[#F2EFE9] transition-colors"
            >
              Obras
            </a>
            <a
              href="/#sobre"
              onClick={(e) => {
                e.preventDefault();
                onNavigateSection('#sobre');
              }}
              className="hover:text-[#F2EFE9] transition-colors"
            >
              O Autor
            </a>
            <a
              href="/diario"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePath('/diario');
              }}
              className="hover:text-[#F2EFE9] transition-colors"
            >
              Diário
            </a>
            <a
              href="/#newsletter"
              onClick={(e) => {
                e.preventDefault();
                onNavigateSection('#newsletter');
              }}
              className="hover:text-[#F2EFE9] transition-colors"
            >
              Newsletter
            </a>
          </nav>

          {/* Official Instagram, Threads & Back to Top */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {igUrl && (
              <a
                href={igUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackSiteEvent('social_click', { workSlug: 'instagram' })}
                className="btn-obsidian inline-flex items-center gap-2 px-3.5 py-2 text-xs text-[#E5E2DC] hover:text-[#F2EFE9]"
              >
                <InstagramOfficialIcon className="w-4 h-4" />
                <span>Instagram</span>
              </a>
            )}
            {thUrl && (
              <a
                href={thUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackSiteEvent('social_click', { workSlug: 'threads' })}
                className="btn-obsidian inline-flex items-center gap-2 px-3.5 py-2 text-xs text-[#E5E2DC] hover:text-[#F2EFE9]"
              >
                <ThreadsOfficialIcon className="w-4 h-4" />
                <span>Threads</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="btn-obsidian inline-flex items-center gap-1.5 px-3.5 py-2 text-xs text-[#F2EFE9] cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5 text-[#D4404A]" />
              <span>Voltar ao topo</span>
            </button>
          </div>
        </div>

        <div className="pt-6 border-t border-[#14151B] flex flex-col lg:flex-row items-center justify-between gap-4 text-xs text-[#A6A39B]">
          <span className="text-center lg:text-left">
            © {new Date().getFullYear()} {settings.brandName || 'Italo Belmonte'}. Todos os direitos reservados.
          </span>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="btn-obsidian px-3.5 py-1.5 text-xs tracking-wider uppercase text-[#B5B2AA] hover:text-[#F2EFE9] cursor-pointer"
          >
            {isAdminLoggedIn ? 'Painel Admin' : 'Admin'}
          </button>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:text-[#F2EFE9] underline underline-offset-4 cursor-pointer"
            >
              Política de Privacidade (LGPD)
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:text-[#F2EFE9] underline underline-offset-4 cursor-pointer"
            >
              Termos de Uso
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenUnsubscribe}
              className="hover:text-[#F2EFE9] underline underline-offset-4 cursor-pointer"
            >
              Descadastrar e-mail
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
