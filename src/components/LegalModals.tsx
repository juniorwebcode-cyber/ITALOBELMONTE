import { useEffect } from 'react';
import { ShieldCheck, FileText, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export type LegalDocType = 'privacy' | 'terms' | null;

interface LegalModalsProps {
  openType: LegalDocType;
  brandName: string;
  onClose: () => void;
}

export function LegalModals({ openType, brandName, onClose }: LegalModalsProps) {
  useEffect(() => {
    if (!openType) return;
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
  }, [openType, onClose]);

  return (
    <AnimatePresence>
      {openType && (
        <motion.div
          key="legal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-md p-0 sm:p-6"
        >
          <motion.div
            key="legal-dialog"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[#242632] bg-[#0B0C10] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.95)] overflow-hidden"
          >
            {/* Sticky Header */}
            <div className="shrink-0 flex items-center justify-between gap-4 px-5 py-4 border-b border-[#1A1B22] bg-[#0B0C10]">
              <div className="flex items-center gap-2.5 text-xs tracking-[0.16em] uppercase text-[#E5E2DC]">
                {openType === 'privacy' ? (
                  <ShieldCheck className="w-4 h-4 text-[#D4404A]" />
                ) : (
                  <FileText className="w-4 h-4 text-[#D4404A]" />
                )}
                <span>
                  {openType === 'privacy' ? 'Política de Privacidade (LGPD)' : 'Termos de Uso'}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar documento legal"
                className="btn-obsidian w-10 h-10 flex items-center justify-center text-[#F2EFE9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-8 space-y-5 text-sm leading-relaxed text-[#C8C4BC]">
              {openType === 'privacy' ? (
                <>
                  <h2 className="font-display text-2xl sm:text-3xl text-[#F2EFE9]">
                    Privacidade e Proteção de Dados — {brandName}
                  </h2>
                  <p>
                    Em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD), este site coleta exclusivamente o endereço de e-mail fornecido voluntariamente pelo visitante nos formulários de newsletter e avisos de lançamento.
                  </p>
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-[#F2EFE9]">1. Finalidade do uso</h3>
                    <p>
                      Seu e-mail é utilizado unicamente para enviar a confirmação de inscrição (double opt-in), liberar o PDF gratuito de contos, notificar sobre lançamentos e pré-vendas de livros solicitados por você e compartilhar atualizações literárias do autor.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-[#F2EFE9]">2. Compartilhamento</h3>
                    <p>
                      Seus dados não são vendidos, cedidos ou compartilhados com terceiros para fins publicitários. Os registros permanecem armazenados em infraestrutura segura em nuvem (Google Firebase).
                    </p>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-[#F2EFE9]">3. Direitos e Descadastro</h3>
                    <p>
                      Você pode confirmar, revisar ou cancelar sua inscrição a qualquer momento clicando na opção de descadastro na seção de Newsletter ou através do link enviado no ato da inscrição.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="font-display text-2xl sm:text-3xl text-[#F2EFE9]">
                    Termos de Uso — {brandName}
                  </h2>
                  <p>
                    Ao acessar este portal literário, você concorda com as diretrizes abaixo quanto ao uso dos conteúdos publicados.
                  </p>
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-[#F2EFE9]">1. Direitos Autorais</h3>
                    <p>
                      Todos os romances, contos, trechos de prévia, capas, sinopses, ensaios do diário e materiais em PDF distribuídos neste domínio são protegidos pela legislação de direitos autorais (Lei nº 9.610/1998). É proibida a reprodução comercial, redistribuição ou revenda sem autorização expressa do autor.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-[#F2EFE9]">2. Links Externos de Compra</h3>
                    <p>
                      As páginas de obras podem apontar para livrarias, lojas digitais e plataformas de venda parceiras. Preços, disponibilidade de estoque e condições de entrega são de responsabilidade das respectivas lojas.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-[#F2EFE9]">3. Atualizações</h3>
                    <p>
                      Estes termos podem ser atualizados conforme o lançamento de novas obras e serviços do autor.
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="shrink-0 px-5 py-3.5 border-t border-[#1A1B22] bg-[#0B0C10] flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="btn-crimson px-5 py-2.5 text-xs font-medium text-[#F2EFE9] cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
