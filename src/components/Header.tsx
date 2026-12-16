import { useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { INSTAGRAM_URL, THREADS_URL } from '../data/showcaseDefaults';
import { trackSiteEvent } from '../lib/analytics';
import { SiteSettings } from '../types';
import { InstagramOfficialIcon, ThreadsOfficialIcon } from './SocialIcons';

interface HeaderProps {
  settings: SiteSettings;
  currentPath: string;
  onNavigatePath: (path: string) => void;
  onNavigateSection: (hash: string) => void;
  onOpenFeatured: () => void;
  isAdminOpen: boolean;
  onExitAdmin?: () => void;
}

export function Header({
  settings,
  currentPath,
  onNavigatePath,
  onNavigateSection,
  onOpenFeatured,
  isAdminOpen,
  onExitAdmin,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'Lançamento', path: '/lancamento', hash: '#topo' },
    { label: 'Obras', path: '/obras', hash: '#obras' },
    { label: 'O Autor', path: '/', hash: '#sobre' },
    { label: 'Diário', path: '/diario', hash: '#diario' },
    { label: 'Newsletter', path: '/', hash: '#newsletter' },
  ];

  const igUrl = settings.instagramUrl || INSTAGRAM_URL;
  const thUrl = settings.threadsUrl || THREADS_URL;
  const alignment = settings.headerAlignment || 'center';

  const handleNavClick = (item: (typeof navItems)[number]) => {
    setMobileMenuOpen(false);
    if (isAdminOpen && onExitAdmin) {
      onExitAdmin();
    }
    if (item.path !== '/') {
      onNavigatePath(item.path);
    } else {
      onNavigateSection(item.hash);
    }
  };

  const BrandLockup = (
    <a
      href="/"
      onClick={(e) => {
        e.preventDefault();
        setMobileMenuOpen(false);
        if (isAdminOpen && onExitAdmin) {
          onExitAdmin();
        } else {
          onNavigatePath('/');
        }
      }}
      className="inline-flex items-center gap-2.5 text-[#F2EFE9] hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#9E1B24] rounded-lg px-1"
    >
      {settings.logoUrl && (
        <img
          src={settings.logoUrl}
          alt={settings.brandName}
          referrerPolicy="no-referrer"
          className="w-7 h-7 rounded-md object-cover border border-[#2A2C38]"
        />
      )}
      <div className={alignment === 'center' ? 'text-center' : 'text-left'}>
        <span className="block font-display text-lg sm:text-xl lg:text-2xl font-semibold tracking-[0.16em] leading-none">
          {settings.brandName || 'ITALO BELMONTE'}
        </span>
        {settings.tagline && (
          <span className="hidden xl:block mt-1 text-[10px] tracking-[0.22em] uppercase text-[#B5B2AA] leading-none">
            {settings.tagline}
          </span>
        )}
      </div>
    </a>
  );

  const SocialAndAction = (
    <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
      <div className="hidden sm:flex items-center gap-1.5">
        {igUrl && (
          <a
            href={igUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackSiteEvent('social_click', { workSlug: 'instagram' })}
            aria-label="Instagram oficial"
            title="Instagram"
            className="btn-obsidian w-9 h-9 flex items-center justify-center text-[#D6D3CD] hover:text-[#F2EFE9]"
          >
            <InstagramOfficialIcon className="w-4 h-4" />
          </a>
        )}
        {thUrl && (
          <a
            href={thUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackSiteEvent('social_click', { workSlug: 'threads' })}
            aria-label="Threads oficial"
            title="Threads"
            className="btn-obsidian w-9 h-9 flex items-center justify-center text-[#D6D3CD] hover:text-[#F2EFE9]"
          >
            <ThreadsOfficialIcon className="w-4 h-4" />
          </a>
        )}
      </div>

      {isAdminOpen && onExitAdmin ? (
        <button
          type="button"
          onClick={onExitAdmin}
          className="btn-obsidian px-4 py-2 text-xs font-medium text-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Voltar ao site
        </button>
      ) : (
        <button
          type="button"
          onClick={onOpenFeatured}
          className="btn-crimson group hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium tracking-wide text-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2EFE9]"
        >
          <span>Lançamento</span>
          <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </button>
      )}

      <button
        type="button"
        onClick={() => setMobileMenuOpen((prev) => !prev)}
        aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
        className="md:hidden btn-obsidian w-10 h-10 flex items-center justify-center text-[#F2EFE9] cursor-pointer"
      >
        {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
      </button>
    </div>
  );

  const NavLinks = (
    <nav
      aria-label="Navegação principal"
      className="hidden md:flex items-center gap-4 lg:gap-5 text-xs lg:text-sm font-medium text-[#B5B2AA]"
    >
      {navItems.map((item) => {
        const isActive = item.path !== '/' && currentPath.startsWith(item.path);
        return (
          <a
            key={item.label}
            href={item.path !== '/' ? item.path : item.hash}
            onClick={(e) => {
              e.preventDefault();
              handleNavClick(item);
            }}
            className={`relative py-1.5 transition-colors duration-200 whitespace-nowrap shrink-0 after:absolute after:bottom-0 after:left-1/2 after:-translate-x-1/2 after:h-[2px] after:bg-[#B91C1C] after:transition-all after:duration-200 focus-visible:outline-none focus-visible:text-[#F2EFE9] ${
              isActive
                ? 'text-[#F2EFE9] after:w-full'
                : 'hover:text-[#F2EFE9] after:w-0 hover:after:w-full'
            }`}
          >
            {item.label}
          </a>
        );
      })}
    </nav>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-[#1A1B22]/90 bg-[#050507]/85 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
        {alignment === 'center' ? (
          <>
            <div className="flex-1 flex items-center justify-start">
              {NavLinks}
            </div>
            <div className="flex items-center justify-center shrink-0">
              {BrandLockup}
            </div>
            <div className="flex-1 flex items-center justify-end">
              {SocialAndAction}
            </div>
          </>
        ) : alignment === 'split' ? (
          <>
            {BrandLockup}
            <div className="flex items-center gap-6">
              {NavLinks}
              {SocialAndAction}
            </div>
          </>
        ) : (
          <>
            {BrandLockup}
            {NavLinks}
            {SocialAndAction}
          </>
        )}
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden border-b border-[#1A1B22] bg-[#090A0E]/98 backdrop-blur-xl px-5 py-5 space-y-4"
          >
            <nav className="flex flex-col gap-1.5">
              {navItems.map((item) => (
                <a
                  key={item.label}
                  href={item.path !== '/' ? item.path : item.hash}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item);
                  }}
                  className="py-2.5 px-3 rounded-[10px] text-base text-[#E5E2DC] hover:text-[#F2EFE9] hover:bg-[#13141B] transition-colors"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="pt-2 border-t border-[#181920] flex items-center gap-2.5">
              {igUrl && (
                <a
                  href={igUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackSiteEvent('social_click', { workSlug: 'instagram' })}
                  className="btn-obsidian flex-1 py-2.5 px-3 inline-flex items-center justify-center gap-2 text-xs text-[#E5E2DC]"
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
                  className="btn-obsidian flex-1 py-2.5 px-3 inline-flex items-center justify-center gap-2 text-xs text-[#E5E2DC]"
                >
                  <ThreadsOfficialIcon className="w-4 h-4" />
                  <span>Threads</span>
                </a>
              )}
            </div>

            {!isAdminOpen && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenFeatured();
                }}
                className="btn-crimson w-full py-3 text-sm font-medium text-[#F2EFE9] cursor-pointer"
              >
                Ver Lançamento
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
