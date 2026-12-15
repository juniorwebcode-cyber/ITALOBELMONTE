import { useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface HeaderProps {
  onOpenFeatured: () => void;
  isAdminOpen: boolean;
  onExitAdmin?: () => void;
}

export function Header({ onOpenFeatured, isAdminOpen, onExitAdmin }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'Obras', href: '#obras' },
    { label: 'Diário', href: '#diario' },
    { label: 'Sobre', href: '#sobre' },
    { label: 'Newsletter', href: '#newsletter' },
  ];

  const handleNavClick = (href: string) => {
    setMobileMenuOpen(false);
    if (isAdminOpen && onExitAdmin) {
      onExitAdmin();
      window.setTimeout(() => {
        document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
      return;
    }
    document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#1A1B22]/90 bg-[#050507]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6 lg:px-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#topo"
          onClick={(e) => {
            e.preventDefault();
            if (isAdminOpen && onExitAdmin) {
              onExitAdmin();
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          className="font-display text-xl sm:text-2xl font-semibold tracking-[0.16em] text-[#F2EFE9] hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#9E1B24] rounded-full px-1"
        >
          ITALO BELMONTE
        </a>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9C9A94]"
        >
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(item.href);
              }}
              className="relative py-1.5 hover:text-[#F2EFE9] transition-colors duration-200 whitespace-nowrap shrink-0 after:absolute after:bottom-0 after:left-1/2 after:-translate-x-1/2 after:h-[2px] after:w-0 after:rounded-full after:bg-[#B91C1C] hover:after:w-full after:transition-all after:duration-200 focus-visible:outline-none focus-visible:text-[#F2EFE9]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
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
              className="btn-crimson group hidden sm:inline-flex items-center gap-1.5 px-5 py-2 text-xs font-medium tracking-wide text-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2EFE9]"
            >
              <span>Última Obra</span>
              <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            className="md:hidden btn-obsidian p-2.5 text-[#F2EFE9] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden border-b border-[#1A1B22] bg-[#090A0E]/95 backdrop-blur-xl px-6 py-5 space-y-4"
          >
            <nav className="flex flex-col gap-2">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item.href);
                  }}
                  className="py-2.5 px-3 rounded-xl text-base text-[#D6D3CD] hover:text-[#F2EFE9] hover:bg-[#13141B] transition-colors"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            {!isAdminOpen && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenFeatured();
                }}
                className="btn-crimson w-full py-3 text-sm font-medium text-[#F2EFE9] cursor-pointer"
              >
                Última Obra
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
