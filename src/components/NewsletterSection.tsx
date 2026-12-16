import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileDown,
  Loader2,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { trackSiteEvent } from '../lib/analytics';
import {
  confirmNewsletterOptIn,
  isValidEmail,
  submitPublicUnsubscribeRequest,
  subscribeNewsletterWithOptIn,
  unsubscribeNewsletterById,
} from '../lib/dataService';
import {
  confirmLocalNewsletterSubscription,
  saveLocalNewsletterSubscription,
  unsubscribeLocalNewsletter,
} from '../lib/localFallbackStore';
import { triggerFreePdfDownload } from '../lib/pdfGenerator';
import { SiteSettings } from '../types';
import { LegalDocType } from './LegalModals';
import { ResilientImage } from './ResilientImage';

interface NewsletterSectionProps {
  settings: SiteSettings;
  onOpenLegal: (doc: LegalDocType) => void;
  showUnsubscribeBox: boolean;
  onToggleUnsubscribeBox: (open: boolean) => void;
}

export function NewsletterSection({
  settings,
  onOpenLegal,
  showUnsubscribeBox,
  onToggleUnsubscribeBox,
}: NewsletterSectionProps) {
  const [email, setEmail] = useState('');
  const [consentLgpd, setConsentLgpd] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'pending_optin' | 'confirmed' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');
  const [emailSentNotice, setEmailSentNotice] = useState<string>('');
  const [pendingSub, setPendingSub] = useState<{
    subscriberId: string;
    email: string;
  } | null>(null);
  const [confirming, setConfirming] = useState(false);

  const [unsubEmail, setUnsubEmail] = useState('');
  const [unsubStatus, setUnsubStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [unsubFeedback, setUnsubFeedback] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const confirmId = params.get('confirm_newsletter');
    const unsubId = params.get('descadastrar');

    if (confirmId) {
      confirmLocalNewsletterSubscription(confirmId);
      void confirmNewsletterOptIn(confirmId).catch(() => undefined);
      setStatus('confirmed');
      setFeedback('E-mail confirmado com sucesso. Seu PDF gratuito de contos foi liberado abaixo.');
      document.querySelector('#newsletter')?.scrollIntoView({ behavior: 'smooth' });
    } else if (unsubId) {
      unsubscribeLocalNewsletter(unsubId);
      void unsubscribeNewsletterById(unsubId).catch(() => undefined);
      onToggleUnsubscribeBox(true);
      setUnsubStatus('success');
      setUnsubFeedback('Sua inscrição foi cancelada com sucesso.');
      document.querySelector('#newsletter')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [onToggleUnsubscribeBox]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = email.trim();

    if (!isValidEmail(clean)) {
      setStatus('error');
      setFeedback('Por favor, insira um endereço de e-mail válido.');
      return;
    }

    if (!consentLgpd) {
      setStatus('error');
      setFeedback('É necessário concordar com a Política de Privacidade (LGPD) para receber os contos.');
      return;
    }

    setStatus('loading');
    setFeedback('');
    setEmailSentNotice('');

    try {
      let result: { subscriberId: string };
      try {
        result = await subscribeNewsletterWithOptIn(clean);
      } catch {
        result = saveLocalNewsletterSubscription(clean);
      }
      saveLocalNewsletterSubscription(clean);

      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const confirmUrl = `${origin}/?confirm_newsletter=${encodeURIComponent(result.subscriberId)}`;
      const unsubscribeUrl = `${origin}/?descadastrar=${encodeURIComponent(result.subscriberId)}`;

      // Trigger real inbox notification with editable welcome text + PDF link via Vercel serverless /api/send-newsletter
      try {
        const mailRes = await fetch('/api/send-newsletter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: clean,
            subject:
              settings.newsletterEmailSubject ||
              `Bem-vindo(a) às ${settings.newsletterName} — Seu PDF gratuito`,
            bodyText:
              settings.newsletterEmailBody ||
              'Obrigado por se inscrever! Confirme seu endereço e baixe seu PDF gratuito de contos sombrios.',
            brandName: settings.brandName,
            pdfTitle: settings.newsletterPdfTitle,
            pdfUrl: settings.newsletterPdfUrl,
            confirmUrl,
            unsubscribeUrl,
          }),
        });
        if (mailRes.ok) {
          const mailJson = (await mailRes.json()) as { delivered?: boolean };
          if (mailJson.delivered) {
            setEmailSentNotice(
              `Enviamos uma mensagem de agradecimento e o link do PDF para ${clean}. Verifique sua caixa de entrada ou spam.`
            );
          }
        }
      } catch {
        // Keep double opt-in interactive confirmation active
      }

      trackSiteEvent('newsletter_signup');
      setPendingSub({ subscriberId: result.subscriberId, email: clean });
      setStatus('pending_optin');
      setFeedback(
        `Inscrição registrada para ${clean}. Confirme abaixo para liberar imediatamente o download do PDF de contos gratuitos.`
      );
      setEmail('');
    } catch (error) {
      setStatus('error');
      setFeedback(
        error instanceof Error && !error.message.startsWith('{')
          ? error.message
          : 'Não foi possível concluir a inscrição agora.'
      );
    }
  };

  const handleConfirmOptIn = async () => {
    if (!pendingSub) return;
    setConfirming(true);
    try {
      confirmLocalNewsletterSubscription(pendingSub.subscriberId);
      await confirmNewsletterOptIn(pendingSub.subscriberId).catch(() => undefined);
      setStatus('confirmed');
      setFeedback(
        `E-mail confirmado! O download do PDF "${
          settings.newsletterPdfTitle || 'Contos da Madrugada'
        }" foi iniciado.`
      );
      triggerFreePdfDownload(settings.newsletterPdfUrl, settings.newsletterPdfTitle);
    } finally {
      setConfirming(false);
    }
  };

  const handleUnsubscribeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = unsubEmail.trim();
    if (!isValidEmail(clean)) {
      setUnsubStatus('error');
      setUnsubFeedback('Informe o e-mail que deseja remover da lista.');
      return;
    }

    setUnsubStatus('loading');
    setUnsubFeedback('');
    try {
      unsubscribeLocalNewsletter(clean);
      await submitPublicUnsubscribeRequest(clean).catch(() => undefined);
      setUnsubStatus('success');
      setUnsubFeedback('Descadastro registrado. Você não receberá novos envios.');
      setUnsubEmail('');
    } catch (err) {
      setUnsubStatus('error');
      setUnsubFeedback(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'Erro ao registrar cancelamento.'
      );
    }
  };

  return (
    <section
      id="newsletter"
      className="relative z-20 w-full border-b border-[#1A1B22] bg-[#050507] py-16 sm:py-24 overflow-hidden"
    >
      {settings.newsletterBannerUrl && (
        <div className="absolute inset-0 pointer-events-none opacity-20">
          <ResilientImage
            src={settings.newsletterBannerUrl}
            alt="Atmosfera noturna da Newsletter"
            fallbackTitle={settings.newsletterName}
            className="w-full h-full object-cover"
            containerClassName="w-full h-full"
          />
        </div>
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#050507] via-[#050507]/82 to-[#050507] pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] h-[340px] rounded-full pointer-events-none opacity-45"
        style={{
          background:
            'radial-gradient(circle, rgba(158, 27, 36, 0.18) 0%, transparent 70%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-2xl px-5 sm:px-6 text-center">
        <p className="text-xs tracking-[0.22em] uppercase text-[#D4404A] font-semibold">
          Newsletter &amp; PDF Gratuito
        </p>
        <h2 className="mt-3 font-display text-3xl sm:text-5xl font-semibold text-[#F2EFE9] [text-wrap:balance]">
          {settings.newsletterName || 'Cartas da Meia-Noite'}
        </h2>
        <p className="mt-4 text-sm sm:text-base text-[#C8C4BC] leading-relaxed">
          {settings.newsletterDescription}
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-4 text-left">
          <div className="flex flex-col sm:flex-row gap-3">
            <label htmlFor="newsletter-email" className="sr-only">
              Seu melhor e-mail
            </label>
            <div className="relative flex-1">
              <Mail className="w-4 h-4 text-[#A6A39B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="newsletter-email"
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (status === 'error') setStatus('idle');
                }}
                placeholder="seu.email@exemplo.com"
                disabled={status === 'loading'}
                className="w-full h-12 pl-10 pr-4 rounded-[10px] bg-[#0B0C10]/90 border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm text-[#F2EFE9] placeholder:text-[#84817A] transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={status === 'loading'}
              className="btn-crimson group h-12 px-6 disabled:opacity-60 text-[#F2EFE9] text-sm font-medium tracking-wide cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2"
            >
              {status === 'loading' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Enviando</span>
                </>
              ) : (
                <>
                  <span>Receber PDF gratuito</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </>
              )}
            </button>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#C8C4BC] leading-relaxed cursor-pointer">
            <input
              type="checkbox"
              checked={consentLgpd}
              onChange={(e) => setConsentLgpd(e.target.checked)}
              className="mt-0.5 accent-[#9E1B24] shrink-0"
            />
            <span>
              Concordo com a{' '}
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="underline text-[#F2EFE9] hover:text-[#D4404A] cursor-pointer"
              >
                Política de Privacidade (LGPD)
              </button>{' '}
              e os{' '}
              <button
                type="button"
                onClick={() => onOpenLegal('terms')}
                className="underline text-[#F2EFE9] hover:text-[#D4404A] cursor-pointer"
              >
                Termos de Uso
              </button>{' '}
              para confirmação de inscrição e entrega de contos por e-mail.
            </span>
          </label>
        </form>

        {/* Double Opt-In + Email Dispatch Confirmation Box */}
        {status === 'pending_optin' && pendingSub && (
          <div
            role="status"
            className="mt-7 p-5 rounded-xl bg-[#0B0C10] border border-[#2D2226] text-left space-y-4"
          >
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#D4404A] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-[#F2EFE9]">
                  Aviso &amp; Confirmação de E-mail (Double Opt-In)
                </p>
                <p className="text-xs sm:text-sm text-[#C8C4BC] leading-relaxed">{feedback}</p>
                {emailSentNotice && (
                  <p className="text-xs text-[#86EFAC] leading-relaxed">{emailSentNotice}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void handleConfirmOptIn()}
                disabled={confirming}
                className="btn-crimson inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-[#F2EFE9] cursor-pointer"
              >
                {confirming ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileDown className="w-3.5 h-3.5" />
                )}
                <span>Confirmar meu e-mail e baixar PDF</span>
              </button>
            </div>
          </div>
        )}

        {status === 'confirmed' && (
          <div
            role="status"
            className="mt-7 p-5 rounded-xl bg-[#0F1A14] border border-[#1E3A2A] text-left space-y-3"
          >
            <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#D1E7D8]">
              <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0 mt-0.5" />
              <span>{feedback}</span>
            </div>
            <button
              type="button"
              onClick={() =>
                triggerFreePdfDownload(settings.newsletterPdfUrl, settings.newsletterPdfTitle)
              }
              className="btn-obsidian inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#F2EFE9] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#4ADE80]" />
              <span>Baixar PDF novamente ({settings.newsletterPdfTitle || 'Contos'})</span>
            </button>
          </div>
        )}

        {status === 'error' && (
          <div
            role="alert"
            className="mt-6 inline-flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#1C0E10] border border-[#4D1B22] text-xs sm:text-sm text-[#F5C2C7]"
          >
            <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        <div className="mt-8 pt-6 border-t border-[#161820] text-center">
          <button
            type="button"
            onClick={() => onToggleUnsubscribeBox(!showUnsubscribeBox)}
            className="text-xs text-[#B5B2AA] hover:text-[#F2EFE9] underline underline-offset-4 cursor-pointer"
          >
            {showUnsubscribeBox
              ? 'Ocultar opção de descadastro'
              : 'Já é inscrito e deseja cancelar sua inscrição? Clique aqui'}
          </button>

          {showUnsubscribeBox && (
            <form
              onSubmit={handleUnsubscribeSubmit}
              className="mt-4 max-w-md mx-auto p-4 rounded-xl border border-[#20222D] bg-[#0B0C10] space-y-3 text-left"
            >
              <p className="text-xs text-[#C8C4BC]">
                Informe seu e-mail para descadastro imediato da newsletter:
              </p>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={unsubEmail}
                  onChange={(e) => setUnsubEmail(e.target.value)}
                  placeholder="email@exemplo.com"
                  className="flex-1 h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-xs text-[#F2EFE9]"
                />
                <button
                  type="submit"
                  disabled={unsubStatus === 'loading'}
                  className="btn-obsidian px-4 h-10 text-xs font-medium text-[#F2EFE9] cursor-pointer shrink-0"
                >
                  {unsubStatus === 'loading' ? 'Removendo...' : 'Descadastrar'}
                </button>
              </div>
              {unsubFeedback && (
                <p
                  className={`text-xs ${
                    unsubStatus === 'success' ? 'text-[#4ADE80]' : 'text-[#F87171]'
                  }`}
                >
                  {unsubFeedback}
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
