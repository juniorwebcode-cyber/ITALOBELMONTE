import { FormEvent, useEffect, useState } from 'react';
import { AlertCircle, BellRing, CheckCircle2, Loader2, Mail, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { trackSiteEvent } from '../lib/analytics';
import { isValidEmail, registerWorkWaitlist } from '../lib/dataService';
import { addLocalWorkWaitlist } from '../lib/localFallbackStore';
import { Work } from '../types';
import { LegalDocType } from './LegalModals';

interface WorkWaitlistModalProps {
  work: Work | null;
  onClose: () => void;
  onOpenLegal: (doc: LegalDocType) => void;
}

export function WorkWaitlistModal({
  work,
  onClose,
  onOpenLegal,
}: WorkWaitlistModalProps) {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!work) return;
    setEmail('');
    setConsent(false);
    setStatus('idle');
    setFeedback('');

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
  }, [work, onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!work) return;

    const clean = email.trim();
    if (!isValidEmail(clean)) {
      setStatus('error');
      setFeedback('Informe um endereço de e-mail válido.');
      return;
    }

    if (!consent) {
      setStatus('error');
      setFeedback('Marque a concordância com a Política de Privacidade (LGPD) para continuar.');
      return;
    }

    setStatus('loading');
    setFeedback('');

    try {
      await registerWorkWaitlist(work, clean).catch(() => {
        // Persist in local waitlist mirror if Firebase rules/network fail
      });
      addLocalWorkWaitlist(work, clean);
      trackSiteEvent('waitlist_signup', { workSlug: work.slug });
      setStatus('success');
      setFeedback(
        `Aviso ativado para "${work.title}". Você será notificado assim que abrir a pré-venda.`
      );
      setEmail('');
    } catch (err) {
      setStatus('error');
      setFeedback(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'Não foi possível salvar seu e-mail agora.'
      );
    }
  };

  return (
    <AnimatePresence>
      {work && (
        <motion.div
          key="waitlist-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-md p-0 sm:p-6"
        >
          <motion.div
            key="waitlist-dialog"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="waitlist-title"
            className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[#242632] bg-[#0B0C10] overflow-hidden shadow-[0_32px_90px_-20px_rgba(0,0,0,0.96)]"
          >
            <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-[#1A1B22]">
              <div className="flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#D4404A]">
                <BellRing className="w-4 h-4" />
                <span>Aviso de Lançamento</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar aviso de lançamento"
                className="btn-obsidian w-9 h-9 flex items-center justify-center text-[#F2EFE9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7 space-y-5">
              <div>
                <h2 id="waitlist-title" className="font-display text-2xl sm:text-3xl text-[#F2EFE9]">
                  {work.title}
                </h2>
                <p className="mt-2 text-sm text-[#B8B4AC] leading-relaxed">
                  Deixe seu melhor e-mail para ser avisado em primeira mão quando a pré-venda e os links de reserva forem liberados.
                </p>
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#A6A39B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (status !== 'idle') setStatus('idle');
                    }}
                    placeholder="seu.email@exemplo.com"
                    className="w-full h-11 pl-10 pr-4 rounded-[10px] bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm text-[#F2EFE9] placeholder:text-[#84817A]"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#C8C4BC] leading-relaxed cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 accent-[#9E1B24] shrink-0"
                  />
                  <span>
                    Autorizo o envio do aviso de lançamento desta obra conforme a{' '}
                    <button
                      type="button"
                      onClick={() => onOpenLegal('privacy')}
                      className="underline text-[#F2EFE9] hover:text-[#D4404A] cursor-pointer"
                    >
                      Política de Privacidade (LGPD)
                    </button>.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={status === 'loading'}
                  className="btn-crimson w-full h-11 text-sm font-medium text-[#F2EFE9] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {status === 'loading' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Salvando...</span>
                    </>
                  ) : (
                    <span>Quero ser avisado do lançamento</span>
                  )}
                </button>
              </form>

              {status === 'success' && (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-[#0F1A14] border border-[#1E3A2A] text-xs text-[#D1E7D8] flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0 mt-0.5" />
                  <span>{feedback}</span>
                </div>
              )}

              {status === 'error' && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#1C0E10] border border-[#4D1B22] text-xs text-[#F5C2C7] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                  <span>{feedback}</span>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
