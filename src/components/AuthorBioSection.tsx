import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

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

export function AuthorBioSection() {
  const [activePillar, setActivePillar] = useState(LITERARY_PILLARS[0]);

  return (
    <section id="sobre" className="relative z-20 border-b border-[#1A1B22] bg-[#050507] py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5"
          >
            <p className="text-xs tracking-[0.2em] uppercase text-[#9E1B24] font-medium">
              O Autor
            </p>
            <h2 className="mt-2 font-display text-4xl sm:text-5xl font-semibold text-[#F2EFE9] leading-tight [text-wrap:balance]">
              Onde a lucidez falha, a história começa.
            </h2>

            <p className="mt-6 text-[15px] leading-relaxed text-[#9C9A94]">
              <strong className="text-[#F2EFE9] font-medium">Italo Belmonte</strong> escreve ficção psicológica, terror atmosférico e drama de câmara. Sua prosa investiga o ponto exato em que o afeto se confunde com ameaça.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 rounded-3xl border border-[#1E2029] bg-[#0A0B0F] p-6 sm:p-8 space-y-6"
          >
            {/* Interactive Pillars */}
            <div className="flex flex-wrap gap-2">
              {LITERARY_PILLARS.map((pillar) => {
                const active = activePillar.id === pillar.id;
                return (
                  <button
                    key={pillar.id}
                    type="button"
                    onClick={() => setActivePillar(pillar)}
                    className={`px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#9E1B24] text-[#F2EFE9] shadow-[0_6px_20px_-4px_rgba(158,27,36,0.55)]'
                        : 'bg-[#12131A] text-[#9C9A94] hover:text-[#F2EFE9] border border-[#20222D]'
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
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="pt-2 space-y-3 min-h-[120px]"
              >
                <h3 className="font-display text-2xl sm:text-3xl text-[#F2EFE9] leading-snug">
                  {activePillar.headline}
                </h3>
                <p className="text-[15px] leading-relaxed text-[#B8B4AC]">
                  {activePillar.body}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="pt-5 border-t border-[#171820] grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-xs text-[#6D6B66] uppercase tracking-wider">Foco Literário</p>
                <p className="mt-1 font-display text-xl text-[#F2EFE9]">Terror Psicológico</p>
              </div>
              <div>
                <p className="text-xs text-[#6D6B66] uppercase tracking-wider">Atmosfera</p>
                <p className="mt-1 font-display text-xl text-[#F2EFE9]">Drama &amp; Noir</p>
              </div>
              <div>
                <p className="text-xs text-[#6D6B66] uppercase tracking-wider">Publicação</p>
                <p className="mt-1 font-display text-xl text-[#F2EFE9]">Romances &amp; Ensaios</p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
