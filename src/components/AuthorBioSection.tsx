import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AUTHOR_PHOTO_PATH } from '../data/showcaseDefaults';
import { SiteSettings } from '../types';
import { ResilientImage } from './ResilientImage';

interface AuthorBioSectionProps {
  settings: SiteSettings;
}

const LITERARY_PILLARS = [
  {
    id: 'tensao',
    label: '01. Tensão Silenciosa',
    headline: 'O suspense nasce daquilo que não foi dito.',
    body: 'Em vez de recorrer a sustos fáceis, cada capítulo constrói desconforto pela cadência das pausas, objetos deslocados e diálogos carregados de subtexto.',
  },
  {
    id: 'culpa',
    label: '02. Memória & Culpa',
    headline: 'Todo narrador protege uma versão conveniente do passado.',
    body: 'Personagens comuns enfrentam lembranças fragmentadas, segredos familiares e pactos antigos que retornam quando a solidão se torna inevitável.',
  },
  {
    id: 'arquitetura',
    label: '03. Arquitetura do Medo',
    headline: 'Casas fechadas, espelhos frios e neblina como estado mental.',
    body: 'Os cenários funcionam como extensões psicológicas de quem os habita — corredores estreitos, lagos turvos e quartos trancados refletem fissuras internas.',
  },
];

export function AuthorBioSection({ settings }: AuthorBioSectionProps) {
  const [activePillar, setActivePillar] = useState(LITERARY_PILLARS[0]);
  const photoUrl = settings.authorPhotoUrl || AUTHOR_PHOTO_PATH;

  return (
    <section
      id="sobre"
      className="relative z-20 w-full border-b border-[#1A1B22] bg-[#050507] overflow-hidden"
    >
      {/* Full-bleed wide editorial split: image bleeds edge-to-edge on left while keeping comfortable reading column on right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 relative min-h-[380px] sm:min-h-[460px] lg:min-h-[620px] overflow-hidden bg-[#0A0B0F]">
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
          <div className="w-full max-w-2xl space-y-8">
            <div>
              <p className="text-xs tracking-[0.22em] uppercase text-[#D4404A] font-semibold">
                O Autor
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-5xl font-semibold text-[#F2EFE9] leading-tight [text-wrap:balance]">
                {settings.authorHeadline}
              </h2>

              <div className="mt-5 space-y-4 text-[15px] sm:text-base leading-relaxed text-[#C8C4BC] whitespace-pre-line">
                {settings.authorBio}
              </div>
            </div>

            <div className="pt-6 border-t border-[#1A1B22] space-y-5">
              <div className="flex flex-wrap gap-2">
                {LITERARY_PILLARS.map((pillar) => {
                  const active = activePillar.id === pillar.id;
                  return (
                    <button
                      key={pillar.id}
                      type="button"
                      onClick={() => setActivePillar(pillar)}
                      className={`px-3.5 py-2 rounded-[10px] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#9E1B24] text-[#F2EFE9]'
                          : 'bg-[#0D0E14] text-[#C8C4BC] hover:text-[#F2EFE9] border border-[#20222D]'
                      }`}
                    >
                      {pillar.label}
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activePillar.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-2 min-h-[100px]"
                >
                  <h3 className="font-display text-2xl sm:text-3xl text-[#F2EFE9] leading-snug">
                    {activePillar.headline}
                  </h3>
                  <p className="text-[15px] leading-relaxed text-[#B8B4AC]">
                    {activePillar.body}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
