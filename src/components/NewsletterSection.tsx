import { FormEvent, useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { motion } from 'motion/react';
import { isValidEmail, subscribeNewsletter } from '../lib/dataService';

export function NewsletterSection() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = email.trim();

    if (!isValidEmail(clean)) {
      setStatus('error');
      setFeedback('Por favor, insira um endereço de e-mail válido.');
      return;
    }

    setStatus('loading');
    setFeedback('');

    try {
      await subscribeNewsletter(clean);
      setStatus('success');
      setFeedback('Sua assinatura foi confirmada. Você receberá as próximas cartas da meia-noite.');
      setEmail('');
    } catch (error) {
      setStatus('error');
      setFeedback(
        error instanceof Error && !error.message.startsWith('{')
          ? error.message
          : 'Não foi possível concluir a inscrição agora. Tente novamente em instantes.'
      );
    }
  };

  return (
    <section id="newsletter" className="relative z-20 border-b border-[#1A1B22] bg-[#050507] py-20 lg:py-28">
      <div className="mx-auto max-w-4xl px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-3xl border border-[#222430] bg-[#0B0C10] p-8 sm:p-12 lg:p-14 text-center shadow-[0_28px_70px_-24px_rgba(0,0,0,0.9)]"
        >
          <div
            aria-hidden="true"
            className="absolute -top-24 left-1/2 -translate-x-1/2 w-[420px] h-[260px] rounded-full pointer-events-none opacity-60"
            style={{
              background:
                'radial-gradient(circle, rgba(158, 27, 36, 0.16) 0%, transparent 70%)',
            }}
          />

          <div className="relative z-10">
            <p className="text-xs tracking-[0.22em] uppercase text-[#9E1B24] font-medium">
              Newsletter Exclusiva
            </p>
            <h2 className="mt-3 font-display text-3xl sm:text-5xl font-semibold text-[#F2EFE9] [text-wrap:balance]">
              Cartas da Meia-Noite
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#9C9A94] max-w-xl mx-auto leading-relaxed">
              Receba contos inéditos, capítulos preliminares, bastidores de criação e avisos de pré-venda diretamente na sua caixa de entrada. Sem excessos — apenas quando houver algo que mereça ser lido no escuro.
            </p>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="mt-8 max-w-lg mx-auto flex flex-col sm:flex-row gap-3"
            >
              <label htmlFor="newsletter-email" className="sr-only">
                Seu melhor e-mail
              </label>
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-[#6D6B66] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="newsletter-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (status !== 'idle') setStatus('idle');
                  }}
                  placeholder="seu.email@exemplo.com"
                  disabled={status === 'loading'}
                  className="w-full h-12 pl-11 pr-5 rounded-full bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm text-[#F2EFE9] placeholder:text-[#6D6B66] transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={status === 'loading'}
                className="btn-crimson group h-12 px-7 disabled:opacity-60 text-[#F2EFE9] text-sm font-medium tracking-wide cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2EFE9]"
              >
                {status === 'loading' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Enviando</span>
                  </>
                ) : (
                  <>
                    <span>Inscrever-se</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>

            {status === 'success' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                role="status"
                className="mt-6 inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-[#0F1A14] border border-[#1E3A2A] text-xs sm:text-sm text-[#D1E7D8]"
              >
                <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
                <span>{feedback}</span>
              </motion.div>
            )}

            {status === 'error' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                role="alert"
                className="mt-6 inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-[#1C0E10] border border-[#4D1B22] text-xs sm:text-sm text-[#F5C2C7]"
              >
                <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0" />
                <span>{feedback}</span>
              </motion.div>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
