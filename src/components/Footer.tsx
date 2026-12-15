interface FooterProps {
  onOpenAdmin: () => void;
  isAdminLoggedIn: boolean;
}

export function Footer({ onOpenAdmin, isAdminLoggedIn }: FooterProps) {
  return (
    <footer className="relative z-20 bg-[#050507] pt-12 pb-24 sm:py-14 border-t border-[#14151B]">
      <div className="mx-auto max-w-6xl px-6 lg:px-8 flex flex-col items-center text-center gap-6">
        <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6D6B66]">
          <span className="font-display text-base tracking-[0.16em] text-[#D6D3CD]">
            ITALO BELMONTE
          </span>

          <div className="flex items-center gap-6">
            <a href="#obras" className="hover:text-[#F2EFE9] transition-colors">
              Obras
            </a>
            <a href="#diario" className="hover:text-[#F2EFE9] transition-colors">
              Diário
            </a>
            <a href="#sobre" className="hover:text-[#F2EFE9] transition-colors">
              Sobre
            </a>
            <a href="#newsletter" className="hover:text-[#F2EFE9] transition-colors">
              Newsletter
            </a>
          </div>

          <span>© {new Date().getFullYear()} Italo Belmonte. Todos os direitos reservados.</span>
        </div>

        {/* Centered discreet Admin trigger */}
        <div className="pt-2">
          <button
            type="button"
            onClick={onOpenAdmin}
            className="btn-obsidian text-[11px] tracking-[0.22em] uppercase text-[#6D6B66] hover:text-[#F2EFE9] px-5 py-2 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#9E1B24]"
          >
            {isAdminLoggedIn ? 'Painel Admin' : 'Admin'}
          </button>
        </div>
      </div>
    </footer>
  );
}
