import { BlogPostInput, SiteSettings, WorkInput } from '../types';

export const HERO_IMAGE_PATH = '/src/assets/images/hero_italo_silva_1797359856402.jpg';
export const AUTHOR_PHOTO_PATH = '/src/assets/images/author_italo_belmonte_1797424406183.jpg';
export const INSTAGRAM_URL =
  'https://www.instagram.com/italo.belmonte?hvrq=MTZ0Y2NuZTJiY3owaw==';
export const THREADS_URL = 'https://www.threads.com/@italo.belmonte';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  brandName: 'ITALO BELMONTE',
  tagline: 'Terror Psicológico · Drama Literário',
  logoUrl: '',
  headerAlignment: 'center',
  introEnabled: true,
  introMode: 'animation',
  introQuote: 'Cada silêncio guarda um nome',
  introImageUrl: '',
  authorPhotoUrl: AUTHOR_PHOTO_PATH,
  authorHeadline: 'Onde a lucidez falha, a história começa.',
  authorBio:
    'Italo Belmonte escreve ficção psicológica, terror atmosférico e drama de câmara. Sua prosa investiga o ponto exato em que a memória protege uma mentira necessária — e o medo surge não de monstros distantes, mas daquilo que reconhecemos dentro da própria casa.\n\nEntre romances de longa extensão e contos noturnos, suas histórias exploram culpa herdada, luto silencioso e relações humanas levadas ao limite.',
  backgroundImageUrl: '',
  scrollMotionEnabled: true,
  heroTickerMode: 'genres',
  heroTickerText: 'Terror Psicológico · Drama Sombrio · Suspense Literário · Contos Noturnos',
  newsletterName: 'Cartas da Meia-Noite',
  newsletterDescription:
    'Inscreva-se para receber gratuitamente nosso PDF exclusivo de contos sombrios, além de capítulos preliminares e avisos de pré-venda.',
  newsletterPdfUrl: '',
  newsletterPdfTitle: 'Contos da Madrugada — Edição Gratuita',
  newsletterEmailSubject: 'Bem-vindo(a) às Cartas da Meia-Noite — Seu PDF gratuito',
  newsletterEmailBody:
    'Obrigado por se juntar às Cartas da Meia-Noite!\n\nAbaixo está o link direto para confirmar sua inscrição e baixar gratuitamente nossa seleção de contos sombrios em PDF. Prepare o café e boa leitura.',
  preNewsletterQuote:
    'Algumas portas não deveriam lembrar quem as fechou — e certos silêncios só terminam quando alguém lê até a última página.',
  preNewsletterQuoteAuthor: 'Agonizante Victor — Italo Belmonte',
  preNewsletterBannerUrl: '/src/assets/images/blog_escada_sombras_1797359858364.jpg',
  launchSectionTitle: 'Bastidores do Lançamento: O Mundo de Agonizante Victor',
  launchWorldText:
    'Um casarão isolado do século passado onde o relógio da sala parou às 02h41. Os corredores mudam de proporção à noite, e o nevoeiro constante isola a propriedade de qualquer socorro imediato.',
  launchCharactersText:
    'Victor retorna à casa após o colapso de seu último trabalho, confrontado por cartas escritas em sua própria caligrafia e memórias divergentes mantidas por sua família.',
  launchCuriositiesText:
    'Inspirado na arquitetura de dramas psicológicos fechados e terror literário contemporâneo, o romance foi escrito quase integralmente durante madrugadas silenciosas para preservar a cadência sufocante de cada capítulo.',
  launchBanners: [
    {
      imageUrl: HERO_IMAGE_PATH,
      title: 'A Casa no Alto da Serra',
      caption: 'Corredores estreitos, papéis de parede descascados e um segundo andar que ecoa passos que ninguém deu.',
    },
    {
      imageUrl: '/src/assets/images/blog_manuscrito_noite_1797359858572.jpg',
      title: 'O Diário Sem Remetente',
      caption: 'Folhas dobradas na escrivaninha trazem confissões anteriores ao retorno de Victor.',
    },
    {
      imageUrl: '/src/assets/images/blog_escada_sombras_1797359858364.jpg',
      title: 'A Escada das 02h41',
      caption: 'O limite entre a lucidez cansada e a culpa herdada dentro de uma mesma família.',
    },
  ],
  noindex: true,
  instagramUrl: INSTAGRAM_URL,
  threadsUrl: THREADS_URL,
  heroBannerUrl: HERO_IMAGE_PATH,
  blogBannerUrl: '/src/assets/images/blog_manuscrito_noite_1797359858572.jpg',
  newsletterBannerUrl: '/src/assets/images/blog_escada_sombras_1797359858364.jpg',
};

export const SHOWCASE_WORKS: (WorkInput & { id: string })[] = [
  {
    id: 'showcase-agonizante-victor',
    slug: 'agonizante-victor',
    title: 'Agonizante Victor',
    subtitle: 'Algumas portas não deveriam lembrar quem as fechou.',
    synopsis:
      'Isolado no casarão da família após o colapso de seu último trabalho, Victor passa a ouvir passos idênticos aos seus no corredor do segundo andar. Entre noites sem dormir, cartas sem remetente e lembranças que se contradizem, ele precisa descobrir se a casa está adoecendo sua mente ou revelando o crime que todos concordaram em esquecer.',
    samplePages: [
      'Página 1 — O corredor parecia três passos mais longo à noite.\n\nVictor manteve a mão encostada no papel de parede descascado enquanto contava as tábuas sob os pés descalços. Na infância, sabia exatamente qual delas rangia antes da porta do escritório. Agora, todas permaneciam mudas, como se o peso do seu corpo não fosse mais o mesmo.',
      'Página 2 — Na gaveta superior da escrivaninha havia apenas um relógio parado às 02h41 e uma folha dobrada ao meio. A caligrafia inclinada não pertencia ao pai, nem à mãe: era a sua própria letra, redigida com firmeza demais para alguém que jurava nunca ter entrado ali depois do velório.',
      'Página 3 — “Não desça quando o vento bater na vidraça da escada”, dizia a única frase no verso. Lá fora, o nevoeiro encostava no vidro como respiração antiga. Do andar de baixo subiu o som seco de uma cadeira sendo arrastada exatamente até o centro da sala.',
      'Página 4 — Victor não acendeu a lanterna. Sabia que a luz devolveria apenas poeira e móveis cobertos por lençóis cinzentos. O perigo real não morava no que estava escondido na penumbra, mas na certeza súbita de que ele próprio já havia respondido àquele chamado antes.',
    ],
    coverUrl: '/src/assets/images/cover_agonizante_victor_1797424404315.jpg',
    bannerUrl: HERO_IMAGE_PATH,
    externalLink: '',
    workType: 'livro',
    status: 'em_breve',
    seriesName: '',
    seriesVolume: '',
    publicationDateLabel: '2026',
    releaseYear: '2026',
    languages: ['Português (BR)'],
    genres: ['Terror Psicológico', 'Suspense', 'Drama Sombrio'],
    genre: 'Terror Psicológico',
    formats: [
      { format: 'E-book', retailer: 'Amazon Kindle (Em breve)', url: '' },
      { format: 'Impresso', retailer: 'Edição Nacional (Em breve)', url: '' },
    ],
    featured: true,
    order: 1,
  },
  {
    id: 'showcase-sequestro',
    slug: 'sequestro',
    title: 'Sequestro',
    subtitle: 'Na estrada sob chuva cerrada, nem toda testemunha quer ser encontrada.',
    synopsis:
      'Quando o último ônibus da serra sofre uma pane a quilômetros da cidade, uma passageira reconhece no banco da frente um rosto ligado a um desaparecimento arquivado há dez anos. Um conto sufocante sobre paranoia, memória culposa e decisões tomadas no escuro.',
    samplePages: [
      'Página 1 — A chuva batia oblíqua no para-brisa até transformar as luzes da pista em manchas vermelhas sem contorno. Ninguém no ônibus parecia disposto a olhar pela janela por mais de cinco segundos.',
      'Página 2 — O homem do assento 14 usava um casaco escuro encharcado nos ombros. Quando o motorista apagou as luzes internas para testar o alternador, o reflexo no vidro mostrou que ele observava o retrovisor central sem piscar.',
      'Página 3 — Não havia sinal de telefone no vale. Apenas o som constante do limpador de vidro arranhando a água e a certeza fria de que a próxima parada ficava atrás da mesma curva onde tudo começou.',
    ],
    coverUrl: '/src/assets/images/cover_sequestro_1797424404849.jpg',
    bannerUrl: '/src/assets/images/cover_sequestro_1797424404849.jpg',
    externalLink: '#newsletter',
    workType: 'conto',
    status: 'publicado',
    seriesName: 'Contos da Madrugada',
    seriesVolume: '1',
    publicationDateLabel: 'Novembro de 2025',
    releaseYear: '2025',
    languages: ['Português (BR)'],
    genres: ['Suspense', 'Terror Psicológico'],
    genre: 'Suspense',
    formats: [
      { format: 'E-book', retailer: 'PDF Gratuito na Newsletter', url: '#newsletter' },
    ],
    featured: false,
    order: 2,
  },
  {
    id: 'showcase-casa-dos-espelhos-frios',
    slug: 'a-casa-dos-espelhos-frios',
    title: 'A Casa dos Espelhos Frios',
    subtitle: 'Toda memória distorce o que você jurou ter visto.',
    synopsis:
      'Após herdar um casarão fechado há trinta anos no interior de Minas, a restauradora Clara Mendes descobre que cada espelho da propriedade devolve um cômodo ligeiramente diferente do real — e que o último morador não desapareceu sozinho.',
    samplePages: [
      'Página 1 — O vidro da sala de jantar não estava embaçado pelo frio da serra. Quando aproximei a lanterna, percebi que a cadeira refletida permanecia voltada para a janela — embora, às minhas costas, ela estivesse encostada na parede.',
      'Página 2 — Cada moldura trazia uma pequena inscrição atrás da madeira úmida, datada no mesmo inverno em que meu avô fechou as portas e proibiu qualquer visita.',
      'Página 3 — Ao atravessar a galeria do segundo andar, percebi que meu próprio reflexo atrasava meio segundo antes de virar o rosto comigo.',
    ],
    coverUrl: '/src/assets/images/cover_casa_espelhos_1797359856245.jpg',
    bannerUrl: '/src/assets/images/cover_casa_espelhos_1797359856245.jpg',
    externalLink: '#newsletter',
    workType: 'livro',
    status: 'publicado',
    seriesName: 'Trilogia dos Espelhos',
    seriesVolume: '1',
    publicationDateLabel: 'Agosto de 2025',
    releaseYear: '2025',
    languages: ['Português (BR)', 'Espanhol'],
    genres: ['Terror Psicológico', 'Drama Sombrio'],
    genre: 'Terror Psicológico',
    formats: [
      { format: 'E-book', retailer: 'Amazon Kindle', url: '#newsletter' },
      { format: 'Impresso', retailer: 'Edição Física', url: '#newsletter' },
    ],
    featured: false,
    order: 3,
  },
  {
    id: 'showcase-o-que-ficou-na-neblina',
    slug: 'o-que-ficou-na-neblina',
    title: 'O Que Ficou na Neblina',
    subtitle: 'O lago devolve os nomes que ninguém ousa pronunciar.',
    synopsis:
      'Durante o inverno mais silencioso da década, dois irmãos se reencontram na casa de concreto erguida às margens de uma represa artificial. Quando a neblina fecha a única estrada, segredos enterrados sob a água antiga exigem confissão.',
    samplePages: [
      'Página 1 — Às quatro da tarde a represa desapareceu por completo sob a bruma. Só se ouvia o rangido regular do cais de madeira, como se alguém medisse passos do outro lado da margem.',
      'Página 2 — O nível da água havia descido quatro metros desde o último verão, revelando os alicerces antigos que ninguém mencionava na cidade.',
      'Página 3 — Quando acendemos a lareira, a fumaça desenhou a silhueta exata de quem jurávamos ter partido anos atrás.',
    ],
    coverUrl: '/src/assets/images/cover_neblina_lago_1797359857668.jpg',
    bannerUrl: '/src/assets/images/cover_neblina_lago_1797359857668.jpg',
    externalLink: '#newsletter',
    workType: 'livro',
    status: 'publicado',
    seriesName: 'Trilogia dos Espelhos',
    seriesVolume: '2',
    publicationDateLabel: 'Março de 2025',
    releaseYear: '2025',
    languages: ['Português (BR)'],
    genres: ['Drama Sombrio', 'Suspense'],
    genre: 'Drama Sombrio',
    formats: [
      { format: 'E-book', retailer: 'Amazon Kindle', url: '#newsletter' },
    ],
    featured: false,
    order: 4,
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
      'O medo raramente precisa de monstros visíveis para se instalar. Na maioria das vezes, ele se esconde na hesitação antes de abrir uma porta conhecida, no intervalo entre uma pergunta e uma resposta que demora dois segundos a mais.\n\nQuando comecei a rascunhar Agonizante Victor, minha obsessão não era criar uma criatura atrás da parede, mas investigar o momento exato em que alguém percebe que sua própria memória foi editada pela culpa.\n\nNo terror psicológico e no drama sombrio, o espaço físico funciona como extensão da mente do protagonista. Paredes descascadas, iluminação oblíqua e silêncios prolongados permitem que o leitor preencha as lacunas com suas próprias inquietações. É nessa colaboração silenciosa entre página e sombra que a literatura realmente acontece.',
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
