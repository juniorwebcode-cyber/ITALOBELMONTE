import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_SITE_SETTINGS,
  SHOWCASE_POSTS,
  SHOWCASE_WORKS,
} from '../data/showcaseDefaults';
import {
  BlogPost,
  BlogPostInput,
  MediaAsset,
  NewsletterSubscriber,
  SiteSettings,
  TrafficEvent,
  TrafficEventInput,
  UnsubscribeRequest,
  Work,
  WorkFormatLink,
  WorkInput,
  WorkWaitlistEntry,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

export function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160);
  return slug || `item-${Date.now()}`;
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return (
    trimmed.length >= 5 &&
    trimmed.length <= 254 &&
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)
  );
}

export function generateSafeToken(prefix = 'tok'): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

export function formatWorkPrice(rawPrice?: string): string {
  const clean = (rawPrice || '').trim().slice(0, 40);
  if (!clean) return '';
  if (/^\d+([.,]\d{1,2})?$/.test(clean)) {
    const normalized = clean.replace(',', '.');
    const numeric = Number.parseFloat(normalized);
    if (Number.isFinite(numeric)) {
      return `R$ ${numeric.toFixed(2).replace('.', ',')}`;
    }
  }
  return clean;
}

export function getPrimaryWorkPrice(work: Pick<Work, 'price' | 'formats'>): string {
  const direct = formatWorkPrice(work.price);
  if (direct) return direct;
  const fromFormat = work.formats?.find((f) => Boolean(f.price?.trim()))?.price;
  return formatWorkPrice(fromFormat);
}

export function normalizeWork(id: string, raw: Record<string, unknown>): Work {
  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title : 'Sem título';
  const genre = typeof raw.genre === 'string' && raw.genre.trim() ? raw.genre : 'Terror Psicológico';
  const genresRaw = Array.isArray(raw.genres)
    ? raw.genres.filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
    : [genre];
  const languagesRaw = Array.isArray(raw.languages)
    ? raw.languages.filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
    : ['Português (BR)'];
  const samplePagesRaw = Array.isArray(raw.samplePages)
    ? raw.samplePages.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    : [];
  const formatsRaw: WorkFormatLink[] = Array.isArray(raw.formats)
    ? raw.formats
        .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
        .map((f) => ({
          format: typeof f.format === 'string' ? f.format : 'E-book',
          retailer: typeof f.retailer === 'string' ? f.retailer : '',
          url: typeof f.url === 'string' ? f.url : '',
          price: typeof f.price === 'string' ? f.price : '',
        }))
    : [];

  return {
    id,
    slug: typeof raw.slug === 'string' && raw.slug.trim() ? raw.slug : slugify(title),
    title,
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : '',
    synopsis: typeof raw.synopsis === 'string' ? raw.synopsis : '',
    samplePages: samplePagesRaw.slice(0, 100),
    coverUrl: typeof raw.coverUrl === 'string' ? raw.coverUrl : '',
    bannerUrl: typeof raw.bannerUrl === 'string' ? raw.bannerUrl : '',
    externalLink: typeof raw.externalLink === 'string' ? raw.externalLink : '',
    price: typeof raw.price === 'string' ? raw.price : '',
    workType: raw.workType === 'conto' ? 'conto' : 'livro',
    status:
      raw.status === 'em_breve' || raw.status === 'pre_venda' || raw.status === 'publicado'
        ? raw.status
        : 'publicado',
    seriesName: typeof raw.seriesName === 'string' ? raw.seriesName : '',
    seriesVolume: typeof raw.seriesVolume === 'string' ? raw.seriesVolume : '',
    publicationDateLabel:
      typeof raw.publicationDateLabel === 'string' && raw.publicationDateLabel.trim()
        ? raw.publicationDateLabel
        : typeof raw.releaseYear === 'string'
        ? raw.releaseYear
        : '2026',
    releaseYear:
      typeof raw.releaseYear === 'string' && raw.releaseYear.trim() ? raw.releaseYear : '2026',
    languages: languagesRaw.length > 0 ? languagesRaw : ['Português (BR)'],
    genres: genresRaw.length > 0 ? genresRaw : [genre],
    genre,
    formats: formatsRaw,
    featured: Boolean(raw.featured),
    order: typeof raw.order === 'number' ? raw.order : 0,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function sanitizeWorkPayload(input: WorkInput) {
  const title = input.title.trim().slice(0, 140) || 'Sem título';
  const cleanGenres = (input.genres || [])
    .map((g) => g.trim().slice(0, 50))
    .filter(Boolean)
    .slice(0, 10);
  const primaryGenre =
    input.genre?.trim().slice(0, 80) || cleanGenres[0] || 'Terror Psicológico';
  if (cleanGenres.length === 0) cleanGenres.push(primaryGenre);

  const cleanLanguages = (input.languages || [])
    .map((l) => l.trim().slice(0, 50))
    .filter(Boolean)
    .slice(0, 10);
  if (cleanLanguages.length === 0) cleanLanguages.push('Português (BR)');

  const cleanSamplePages = (input.samplePages || [])
    .map((p) => p.trim().slice(0, 4000))
    .filter(Boolean)
    .slice(0, 100);

  const cleanFormats = (input.formats || [])
    .filter((f) => f && f.format.trim())
    .slice(0, 8)
    .map((f) => ({
      format: f.format.trim().slice(0, 40),
      retailer: f.retailer.trim().slice(0, 80),
      url: f.url.trim().slice(0, 500),
      price: (f.price || '').trim().slice(0, 40),
    }));

  return {
    slug: slugify(input.slug || title),
    title,
    subtitle: (input.subtitle || '').trim().slice(0, 180),
    synopsis: (input.synopsis || '').trim().slice(0, 3000) || 'Sinopse em breve.',
    samplePages: cleanSamplePages,
    coverUrl: (input.coverUrl || '').trim().slice(0, 450000),
    bannerUrl: (input.bannerUrl || '').trim().slice(0, 450000),
    externalLink: (input.externalLink || '').trim().slice(0, 500),
    price: (input.price || '').trim().slice(0, 40),
    workType: input.workType === 'conto' ? 'conto' : ('livro' as const),
    status:
      input.status === 'em_breve' || input.status === 'pre_venda'
        ? input.status
        : ('publicado' as const),
    seriesName: (input.seriesName || '').trim().slice(0, 120),
    seriesVolume: (input.seriesVolume || '').trim().slice(0, 30),
    publicationDateLabel:
      (input.publicationDateLabel || '').trim().slice(0, 60) ||
      (input.releaseYear || '').trim().slice(0, 20) ||
      '2026',
    releaseYear:
      (input.releaseYear || '').trim().slice(0, 20) || String(new Date().getFullYear()),
    languages: cleanLanguages,
    genres: cleanGenres,
    genre: primaryGenre,
    formats: cleanFormats,
    featured: Boolean(input.featured),
    order: Math.max(0, Math.min(10000, Math.round(Number(input.order) || 0))),
  };
}

function sanitizePostPayload(input: BlogPostInput) {
  const cleanSlug = slugify(input.slug || input.title);
  return {
    title: input.title.trim().slice(0, 160) || 'Sem título',
    slug: cleanSlug,
    excerpt: input.excerpt.trim().slice(0, 400) || 'Resumo em breve.',
    content: input.content.trim().slice(0, 25000) || 'Conteúdo em elaboração.',
    coverUrl: (input.coverUrl || '').trim().slice(0, 450000),
    publishedAt: input.publishedAt.trim().slice(0, 40) || new Date().toISOString().slice(0, 10),
    readingTime: input.readingTime.trim().slice(0, 30) || '4 min',
    published: Boolean(input.published),
  };
}

function sanitizeSiteSettings(input: SiteSettings): Omit<SiteSettings, 'updatedAt'> {
  const cleanBanners = (input.launchBanners || [])
    .filter((b) => b && (b.imageUrl || b.title || b.caption))
    .slice(0, 3)
    .map((b) => ({
      imageUrl: (b.imageUrl || '').trim().slice(0, 450000),
      title: (b.title || '').trim().slice(0, 120),
      caption: (b.caption || '').trim().slice(0, 400),
    }));

  return {
    brandName: input.brandName.trim().slice(0, 100) || DEFAULT_SITE_SETTINGS.brandName,
    tagline: (input.tagline || '').trim().slice(0, 180),
    logoUrl: (input.logoUrl || '').trim().slice(0, 450000),
    headerAlignment:
      input.headerAlignment === 'left' || input.headerAlignment === 'split'
        ? input.headerAlignment
        : 'center',
    introEnabled: Boolean(input.introEnabled),
    introMode:
      input.introMode === 'photo' || input.introMode === 'minimal'
        ? input.introMode
        : 'animation',
    introQuote: (input.introQuote || '').trim().slice(0, 220),
    introImageUrl: (input.introImageUrl || '').trim().slice(0, 450000),
    authorPhotoUrl: (input.authorPhotoUrl || '').trim().slice(0, 450000),
    authorHeadline:
      input.authorHeadline.trim().slice(0, 200) || DEFAULT_SITE_SETTINGS.authorHeadline,
    authorBio: input.authorBio.trim().slice(0, 4000) || DEFAULT_SITE_SETTINGS.authorBio,
    backgroundImageUrl: (input.backgroundImageUrl || '').trim().slice(0, 450000),
    scrollMotionEnabled: Boolean(input.scrollMotionEnabled),
    heroTickerMode: input.heroTickerMode === 'custom' ? 'custom' : 'genres',
    heroTickerText: (input.heroTickerText || '').trim().slice(0, 400),
    newsletterName:
      input.newsletterName.trim().slice(0, 120) || DEFAULT_SITE_SETTINGS.newsletterName,
    newsletterDescription:
      input.newsletterDescription.trim().slice(0, 600) ||
      DEFAULT_SITE_SETTINGS.newsletterDescription,
    newsletterPdfUrl: (input.newsletterPdfUrl || '').trim().slice(0, 1000),
    newsletterPdfTitle: (input.newsletterPdfTitle || '').trim().slice(0, 140),
    newsletterEmailSubject: (input.newsletterEmailSubject || '').trim().slice(0, 160),
    newsletterEmailBody: (input.newsletterEmailBody || '').trim().slice(0, 3000),
    preNewsletterQuote: (input.preNewsletterQuote || '').trim().slice(0, 500),
    preNewsletterQuoteAuthor: (input.preNewsletterQuoteAuthor || '').trim().slice(0, 140),
    preNewsletterBannerUrl: (input.preNewsletterBannerUrl || '').trim().slice(0, 450000),
    launchSectionTitle: (input.launchSectionTitle || '').trim().slice(0, 160),
    launchWorldText: (input.launchWorldText || '').trim().slice(0, 4000),
    launchCharactersText: (input.launchCharactersText || '').trim().slice(0, 4000),
    launchCuriositiesText: (input.launchCuriositiesText || '').trim().slice(0, 4000),
    launchBanners: cleanBanners,
    noindex: Boolean(input.noindex),
    instagramUrl: (input.instagramUrl || '').trim().slice(0, 500),
    threadsUrl: (input.threadsUrl || '').trim().slice(0, 500),
    heroBannerUrl: (input.heroBannerUrl || '').trim().slice(0, 450000),
    blogBannerUrl: (input.blogBannerUrl || '').trim().slice(0, 450000),
    newsletterBannerUrl: (input.newsletterBannerUrl || '').trim().slice(0, 450000),
  };
}

export async function fetchWorks(): Promise<Work[]> {
  try {
    const q = query(collection(db, 'works'), orderBy('order', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeWork(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'works');
  }
}

export async function createWork(input: WorkInput): Promise<string> {
  const payload = sanitizeWorkPayload(input);
  try {
    const ref = await addDoc(collection(db, 'works'), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'works');
  }
}

export async function updateWork(id: string, input: WorkInput): Promise<void> {
  const payload = sanitizeWorkPayload(input);
  try {
    await updateDoc(doc(db, 'works', id), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `works/${id}`);
  }
}

export async function deleteWork(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'works', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `works/${id}`);
  }
}

export async function fetchPublishedPosts(): Promise<BlogPost[]> {
  try {
    const q = query(collection(db, 'posts'), where('published', '==', true), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BlogPost, 'id'>),
    }));
    return list.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'posts');
  }
}

export async function fetchAllPostsAdmin(): Promise<BlogPost[]> {
  try {
    const q = query(collection(db, 'posts'), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BlogPost, 'id'>),
    }));
    return list.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'posts');
  }
}

export async function createPost(input: BlogPostInput): Promise<string> {
  const payload = sanitizePostPayload(input);
  try {
    const ref = await addDoc(collection(db, 'posts'), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'posts');
  }
}

export async function updatePost(id: string, input: BlogPostInput): Promise<void> {
  const payload = sanitizePostPayload(input);
  try {
    await updateDoc(doc(db, 'posts', id), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `posts/${id}`);
  }
}

export async function deletePost(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'posts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `posts/${id}`);
  }
}

export async function fetchSiteSettings(): Promise<SiteSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'site'));
    if (!snap.exists()) return null;
    return {
      ...DEFAULT_SITE_SETTINGS,
      ...(snap.data() as Partial<SiteSettings>),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/site');
  }
}

export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  const payload = sanitizeSiteSettings(settings);
  try {
    await setDoc(doc(db, 'settings', 'site'), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/site');
  }
}

export async function subscribeNewsletterWithOptIn(email: string): Promise<{
  subscriberId: string;
  confirmToken: string;
  unsubscribeToken: string;
}> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 254);
  if (!isValidEmail(cleanEmail)) {
    throw new Error('Informe um endereço de e-mail válido.');
  }

  const subscriberId = generateSafeToken('sub');
  const confirmToken = generateSafeToken('conf');
  const unsubscribeToken = generateSafeToken('unsub');

  try {
    await setDoc(doc(db, 'newsletter', subscriberId), {
      email: cleanEmail,
      status: 'pendente',
      confirmToken,
      unsubscribeToken,
      consentLgpd: true,
      createdAt: serverTimestamp(),
    });
    return { subscriberId, confirmToken, unsubscribeToken };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `newsletter/${subscriberId}`);
  }
}

export async function confirmNewsletterOptIn(subscriberId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'newsletter', subscriberId), {
      status: 'confirmado',
      confirmedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `newsletter/${subscriberId}`);
  }
}

export async function unsubscribeNewsletterById(subscriberId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'newsletter', subscriberId), {
      status: 'descadastrado',
      unsubscribedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `newsletter/${subscriberId}`);
  }
}

export async function submitPublicUnsubscribeRequest(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 254);
  if (!isValidEmail(cleanEmail)) {
    throw new Error('Informe um endereço de e-mail válido.');
  }
  try {
    await addDoc(collection(db, 'unsubscribeRequests'), {
      email: cleanEmail,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'unsubscribeRequests');
  }
}

export async function fetchNewsletterSubscribers(): Promise<NewsletterSubscriber[]> {
  try {
    const q = query(collection(db, 'newsletter'), orderBy('createdAt', 'desc'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        email: String(data.email || ''),
        status:
          data.status === 'confirmado' || data.status === 'descadastrado'
            ? data.status
            : 'pendente',
        confirmToken: String(data.confirmToken || ''),
        unsubscribeToken: String(data.unsubscribeToken || ''),
        consentLgpd: Boolean(data.consentLgpd ?? true),
        createdAt: data.createdAt,
        confirmedAt: data.confirmedAt,
        unsubscribedAt: data.unsubscribedAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'newsletter');
  }
}

export async function deleteNewsletterSubscriber(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'newsletter', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `newsletter/${id}`);
  }
}

export async function fetchUnsubscribeRequests(): Promise<UnsubscribeRequest[]> {
  try {
    const q = query(
      collection(db, 'unsubscribeRequests'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<UnsubscribeRequest, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'unsubscribeRequests');
  }
}

export async function deleteUnsubscribeRequest(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'unsubscribeRequests', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `unsubscribeRequests/${id}`);
  }
}

export async function registerWorkWaitlist(
  work: Pick<Work, 'id' | 'slug' | 'title'>,
  email: string
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 254);
  if (!isValidEmail(cleanEmail)) {
    throw new Error('Informe um endereço de e-mail válido.');
  }
  try {
    await addDoc(collection(db, 'waitlist'), {
      workId: work.id.slice(0, 128),
      workSlug: (work.slug || slugify(work.title)).slice(0, 160),
      workTitle: work.title.slice(0, 140),
      email: cleanEmail,
      consentLgpd: true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'waitlist');
  }
}

export async function fetchWorkWaitlist(): Promise<WorkWaitlistEntry[]> {
  try {
    const q = query(collection(db, 'waitlist'), orderBy('createdAt', 'desc'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<WorkWaitlistEntry, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'waitlist');
  }
}

export async function deleteWorkWaitlistEntry(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'waitlist', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `waitlist/${id}`);
  }
}

export async function fetchMediaAssets(): Promise<MediaAsset[]> {
  try {
    const q = query(collection(db, 'mediaAssets'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MediaAsset, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'mediaAssets');
  }
}

export async function deleteMediaAssetRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'mediaAssets', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `mediaAssets/${id}`);
  }
}

export function subscribeWorks(
  onData: (works: Work[]) => void,
  onError?: (error: unknown) => void
): () => void {
  const q = query(collection(db, 'works'), orderBy('order', 'asc'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        normalizeWork(d.id, d.data() as Record<string, unknown>)
      );
      onData(list);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export function subscribePublishedPosts(
  onData: (posts: BlogPost[]) => void,
  onError?: (error: unknown) => void
): () => void {
  const q = query(collection(db, 'posts'), where('published', '==', true), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BlogPost, 'id'>),
        }))
        .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
      onData(list);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export function subscribeSiteSettings(
  onData: (settings: SiteSettings | null, existsInCloud: boolean) => void,
  onError?: (error: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, 'settings', 'site'),
    (snap) => {
      if (!snap.exists()) {
        onData(null, false);
        return;
      }
      onData(
        {
          ...DEFAULT_SITE_SETTINGS,
          ...(snap.data() as Partial<SiteSettings>),
        },
        true
      );
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function importShowcaseCatalogToFirestore(
  customWorks?: WorkInput[],
  customPosts?: BlogPostInput[],
  customSettings?: SiteSettings
): Promise<{
  worksCreated: number;
  postsCreated: number;
}> {
  let worksCreated = 0;
  let postsCreated = 0;

  const existingSettings = await fetchSiteSettings().catch(() => null);
  const existingWorks = await fetchWorks();
  if (existingWorks.length === 0) {
    const sourceWorks =
      customWorks && customWorks.length > 0 ? customWorks : SHOWCASE_WORKS;
    for (let i = 0; i < sourceWorks.length; i += 1) {
      const w = sourceWorks[i];
      const payload = sanitizeWorkPayload(w);
      const maybeId =
        'id' in w && typeof w.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(w.id)
          ? w.id
          : `work-${i + 1}-${payload.slug.slice(0, 60)}`;
      await setDoc(doc(db, 'works', maybeId), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      worksCreated += 1;
    }
  }

  const existingPosts = await fetchAllPostsAdmin();
  if (existingPosts.length === 0) {
    const sourcePosts =
      customPosts && customPosts.length > 0 ? customPosts : SHOWCASE_POSTS;
    for (let i = 0; i < sourcePosts.length; i += 1) {
      const p = sourcePosts[i];
      const payload = sanitizePostPayload(p);
      const maybeId =
        'id' in p && typeof p.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(p.id)
          ? p.id
          : `post-${i + 1}-${payload.slug.slice(0, 60)}`;
      await setDoc(doc(db, 'posts', maybeId), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      postsCreated += 1;
    }
  }

  if (!existingSettings) {
    await saveSiteSettings(customSettings || DEFAULT_SITE_SETTINGS);
  }

  return { worksCreated, postsCreated };
}

export async function createTrafficEvent(input: TrafficEventInput): Promise<void> {
  const eventId = generateSafeToken('tr');
  const sanitizeStr = (val: string, max: number) => val.trim().slice(0, max);
  const cleanDevice =
    input.deviceType === 'mobile' || input.deviceType === 'tablet'
      ? input.deviceType
      : 'desktop';
  const cleanHour = Math.max(0, Math.min(23, Math.floor(Number(input.hour) || 0)));
  const dateKey = /^20\d{2}-\d{2}-\d{2}$/.test(input.dateKey)
    ? input.dateKey
    : new Date().toISOString().slice(0, 10);

  const safeSessionId = /^[a-zA-Z0-9_-]{8,64}$/.test(input.sessionId)
    ? input.sessionId
    : generateSafeToken('sess');
  const safeVisitorId = /^[a-zA-Z0-9_-]{8,64}$/.test(input.visitorId)
    ? input.visitorId
    : generateSafeToken('vis');

  await setDoc(doc(db, 'trafficEvents', eventId), {
    sessionId: safeSessionId,
    visitorId: safeVisitorId,
    eventType: input.eventType,
    path: sanitizeStr(input.path || '/', 200) || '/',
    pageTitle: sanitizeStr(input.pageTitle || '', 160),
    referrer: sanitizeStr(input.referrer || 'Direto', 200),
    utmSource: sanitizeStr(input.utmSource || '', 100),
    deviceType: cleanDevice,
    browser: sanitizeStr(input.browser || 'Outro', 40) || 'Outro',
    os: sanitizeStr(input.os || 'Outro', 40) || 'Outro',
    locale: sanitizeStr(input.locale || 'pt-BR', 24) || 'pt-BR',
    screenSize: sanitizeStr(input.screenSize || '0x0', 24) || '0x0',
    workSlug: sanitizeStr(input.workSlug || '', 160),
    dateKey,
    hour: cleanHour,
    createdAt: serverTimestamp(),
  });
}

export async function fetchTrafficEvents(maxCount = 500): Promise<TrafficEvent[]> {
  try {
    const q = query(
      collection(db, 'trafficEvents'),
      orderBy('createdAt', 'desc'),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TrafficEvent, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'trafficEvents');
  }
}

export function subscribeTrafficEvents(
  onData: (events: TrafficEvent[]) => void,
  onError?: (error: unknown) => void,
  maxCount = 500
): () => void {
  const q = query(
    collection(db, 'trafficEvents'),
    orderBy('createdAt', 'desc'),
    limit(maxCount)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<TrafficEvent, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function clearTrafficEvents(ids: string[]): Promise<void> {
  try {
    await Promise.all(
      ids.map((id) => deleteDoc(doc(db, 'trafficEvents', id)).catch(() => undefined))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'trafficEvents');
  }
}

export function formatFirestoreDate(value: unknown): string {
  if (!value) return '—';
  if (value instanceof Timestamp) {
    return value.toDate().toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  if (typeof value === 'string') {
    const parsed = value.includes('T') ? new Date(value) : new Date(`${value}T12:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
    return value;
  }
  return '—';
}

export function parseEventDate(value: unknown, fallbackDateKey?: string): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate();
  }
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  if (fallbackDateKey && /^20\d{2}-\d{2}-\d{2}$/.test(fallbackDateKey)) {
    const parsed = new Date(`${fallbackDateKey}T12:00:00`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

export function formatReadingTime(value: string): string {
  const clean = (value || '4 min').trim();
  const normalized = clean.replace(/(\d)(min)/i, '$1 $2');
  if (/leitura/i.test(normalized)) return normalized;
  return `${normalized} de leitura`;
}
