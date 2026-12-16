import { SiteSettings } from '../types';
import { ResilientImage } from './ResilientImage';

interface PreNewsletterQuoteSectionProps {
  settings: SiteSettings;
}

export function PreNewsletterQuoteSection({ settings }: PreNewsletterQuoteSectionProps) {
  const quote = settings.preNewsletterQuote?.trim();
  const banner = settings.preNewsletterBannerUrl?.trim();

  if (!quote && !banner) return null;

  return (
    <section
      aria-label="Epígrafe literária"
      className="relative z-20 w-full border-b border-[#1A1B22] bg-[#040406] py-16 sm:py-24 overflow-hidden"
    >
      {banner && (
        <div className="absolute inset-0 pointer-events-none opacity-25">
          <ResilientImage
            src={banner}
            alt="Atmosfera literária"
            fallbackTitle={settings.brandName}
            className="w-full h-full object-cover object-center"
            containerClassName="w-full h-full"
          />
        </div>
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#08090C] via-[#040406]/70 to-[#050507] pointer-events-none"
      />

      <div className="relative z-10 mx-auto max-w-3xl px-6 text-center space-y-5">
        <div className="mx-auto h-px w-16 bg-gradient-to-r from-transparent via-[#9E1B24] to-transparent" />
        {quote && (
          <blockquote className="font-display italic text-2xl sm:text-4xl leading-snug text-[#F2EFE9] [text-wrap:balance]">
            “{quote}”
          </blockquote>
        )}
        {settings.preNewsletterQuoteAuthor && (
          <p className="text-xs tracking-[0.22em] uppercase text-[#C8C4BC]">
            — {settings.preNewsletterQuoteAuthor}
          </p>
        )}
      </div>
    </section>
  );
}
