import { BlogPostInput, WorkInput } from '../types';

export const HERO_IMAGE_PATH = '/src/assets/images/hero_italo_silva_1797359856402.jpg';
export const ASSISTANT_AVATAR_PATH = '/src/assets/images/assistant_helena_moura_1797362252461.jpg';
export const INSTAGRAM_URL =
  'https://www.instagram.com/italo.belmonte?hvrq=MTZ0Y2NuZTJiY3owaw==';
export const THREADS_URL = 'https://www.threads.com/@italo.belmonte';

export const SHOWCASE_WORKS: (WorkInput & { id: string })[] = [
  {
    id: 'showcase-casa-dos-espelhos-frios',
    title: 'A Casa dos Espelhos Frios',
    subtitle: 'Toda memória distorce o que você jurou ter visto.',
    synopsis:
      'Após herdar um casarão fechado há trinta anos no interior de Minas, a restauradora Clara Mendes descobre que cada espelho da propriedade devolve um cômodo ligeiramente diferente do real — e que o último morador não desapareceu sozinho. Um romance claustrofóbico sobre culpa herdada, luto não resolvido e a fragilidade da percepção.',
    coverUrl: '/src/assets/images/cover_casa_espelhos_1797359856245.jpg',
    externalLink: '#newsletter',
    genre: 'Terror Psicológico',
    releaseYear: '2026',
    featured: true,
    order: 1,
  },
  {
    id: 'showcase-o-que-ficou-na-neblina',
    title: 'O Que Ficou na Neblina',
    subtitle: 'O lago devolve os nomes que ninguém ousa pronunciar.',
    synopsis:
      'Durante o inverno mais silencioso da década, dois irmãos se reencontram na casa de concreto erguida às margens de uma represa artificial. Quando a neblina fecha a única estrada de acesso, segredos enterrados sob a água antiga exigem uma confissão antes do amanhecer.',
    coverUrl: '/src/assets/images/cover_neblina_lago_1797359857668.jpg',
    externalLink: '#newsletter',
    genre: 'Drama Sombrio',
    releaseYear: '2025',
    featured: false,
    order: 2,
  },
  {
    id: 'showcase-ultima-carta-meia-noite',
    title: 'Última Carta Antes da Meia-Noite',
    subtitle: 'Algumas palavras sobrevivem ao fogo.',
    synopsis:
      'Um revisor literário noturno encontra três páginas datilografadas dentro de um arquivo condenado de 1984. À medida que reconstitui os fragmentos carbonizados, percebe que o autor desconhecido descrevia crimes que ainda estão sendo cometidos na cidade.',
    coverUrl: '/src/assets/images/cover_ultima_carta_1797359857098.jpg',
    externalLink: '#newsletter',
    genre: 'Terror Psicológico',
    releaseYear: '2024',
    featured: false,
    order: 3,
  },
];

export const SHOWCASE_POSTS: (BlogPostInput & { id: string })[] = [
  {
    id: 'showcase-arquitetura-da-culpa',
    title: 'A arquitetura da culpa: por que o terror mais profundo nasce no silêncio doméstico',
    slug: 'arquitetura-da-culpa-silencio-domestico',
    excerpt:
      'Notas sobre ritmo, corredores estreitos e a recusa do susto fácil na construção do suspense psicológico contemporâneo.',
    content:
      'O medo raramente precisa de monstros visíveis para se instalar. Na maioria das vezes, ele se esconde na hesitação antes de abrir uma porta conhecida, no intervalo entre uma pergunta e uma resposta que demora dois segundos a mais.\n\nQuando comecei a rascunhar A Casa dos Espelhos Frios, minha obsessão não era criar uma criatura atrás do vidro, mas investigar o momento exato em que alguém percebe que sua própria memória foi editada pela culpa.\n\nNo terror psicológico e no drama sombrio, o espaço físico funciona como extensão da mente do protagonista. Paredes descascadas, iluminação oblíqua e silêncios prolongados permitem que o leitor preencha as lacunas com suas próprias inquietações. É nessa colaboração silenciosa entre página e sombra que a literatura realmente acontece.',
    coverUrl: '/src/assets/images/blog_manuscrito_noite_1797359858572.jpg',
    publishedAt: '2026-12-08',
    readingTime: '4 min',
    published: true,
  },
  {
    id: 'showcase-diario-de-revisao-noturna',
    title: 'Caderno de madrugada: escrevendo sob tensão controlada',
    slug: 'caderno-de-madrugada-tensao-controlada',
    excerpt:
      'Como estruturo cenas de confronto emocional usando apenas subtexto, objetos cotidianos e ritmo de respiração.',
    content:
      'Escrevo quase sempre entre a meia-noite e as três da manhã, quando a cidade reduz seu ruído a um zumbido distante. Nesse horário, cada frase precisa justificar sua existência na página.\n\nUm exercício constante durante minhas revisões é cortar adjetivos que explicam o medo. Se um personagem sente pavor, a palavra pavor raramente deve aparecer; prefiro descrever o peso da xícara na mão direita, o som seco de uma fechadura ou a luz fria recortando a escada.\n\nO drama humano é o motor de todo terror duradouro. Sem vínculos quebrados, promessas traídas e afetos ambíguos, a escuridão é apenas cenário. Com eles, cada sombra carrega um nome.',
    coverUrl: '/src/assets/images/blog_escada_sombras_1797359858364.jpg',
    publishedAt: '2026-11-22',
    readingTime: '5 min',
    published: true,
  },
];
