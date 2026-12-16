import { SiteSettings } from '../types';
import { AUTHOR_PHOTO_PATH } from '../data/showcaseDefaults';
import { ResilientImage } from './ResilientImage';

interface AuthorBioSectionProps {
  settings: SiteSettings;
}

export function AuthorBioSection({ settings }: AuthorBioSectionProps) {
  const photoUrl = settings.authorPhotoUrl || AUTHOR_PHOTO_PATH;

  return (
    <section
      id="sobre"
      className="relative z-20 w-full border-b border-[#1A1B22] bg-[#050507] overflow-hidden"
    >
      {/* Full-bleed wide editorial split: portrait on left, title & flowing prose on right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 relative min-h-[380px] sm:min-h-[460px] lg:min-h-[580px] overflow-hidden bg-[#0A0B0F]">
          <ResilientImage
            src={photoUrl}
            alt={`Retrato editorial de ${settings.brandName || 'Italo Belmonte'}`}
            fallbackTitle={settings.brandName || 'Italo Belmonte'}
            className="w-full h-full object-cover object-top"
            containerClassName="w-full h-full"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#050507] via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-transparent lg:to-[#050507]"
          />
        </div>

        <div className="lg:col-span-7 flex items-center py-14 sm:py-16 lg:py-24 px-5 sm:px-10 lg:px-16">
          <div className="w-full max-w-2xl space-y-6">
            <p className="text-xs tracking-[0.22em] uppercase text-[#D4404A] font-semibold">
              O Autor
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-semibold text-[#F2EFE9] leading-tight [text-wrap:balance]">
              {settings.authorHeadline}
            </h2>

            <div className="space-y-4 text-[15px] sm:text-base leading-[1.85] text-[#C8C4BC] whitespace-pre-line">
              {settings.authorBio}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
