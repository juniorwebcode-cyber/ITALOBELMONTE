import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { SHOWCASE_POSTS, SHOWCASE_WORKS } from '../data/showcaseDefaults';
import { BlogPost, BlogPostInput, MediaAsset, NewsletterSubscriber, Work, WorkInput } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

export function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160);
  return slug || `post-${Date.now()}`;
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return (
    trimmed.length >= 5 &&
    trimmed.length <= 254 &&
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)
  );
}

function sanitizeWorkPayload(input: WorkInput) {
  return {
    title: input.title.trim().slice(0, 140) || 'Sem título',
    subtitle: input.subtitle.trim().slice(0, 180),
    synopsis: input.synopsis.trim().slice(0, 2000) || 'Sinopse em breve.',
    coverUrl: input.coverUrl.trim().slice(0, 1000),
    externalLink: input.externalLink.trim().slice(0, 500),
    genre: input.genre.trim().slice(0, 80) || 'Terror Psicológico',
    releaseYear: input.releaseYear.trim().slice(0, 20) || String(new Date().getFullYear()),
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
    coverUrl: input.coverUrl.trim().slice(0, 1000),
    publishedAt: input.publishedAt.trim().slice(0, 40) || new Date().toISOString().slice(0, 10),
    readingTime: input.readingTime.trim().slice(0, 30) || '4 min',
    published: Boolean(input.published),
  };
}

export async function fetchWorks(): Promise<Work[]> {
  try {
    const q = query(collection(db, 'works'), orderBy('order', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Work, 'id'>),
    }));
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

export async function subscribeNewsletter(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 254);
  if (!isValidEmail(cleanEmail)) {
    throw new Error('Informe um endereço de e-mail válido.');
  }
  try {
    await addDoc(collection(db, 'newsletter'), {
      email: cleanEmail,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'newsletter');
  }
}

export async function fetchNewsletterSubscribers(): Promise<NewsletterSubscriber[]> {
  try {
    const q = query(collection(db, 'newsletter'), orderBy('createdAt', 'desc'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<NewsletterSubscriber, 'id'>),
    }));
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

export async function importShowcaseCatalogToFirestore(): Promise<{
  worksCreated: number;
  postsCreated: number;
}> {
  let worksCreated = 0;
  let postsCreated = 0;

  const existingWorks = await fetchWorks();
  if (existingWorks.length === 0) {
    for (const work of SHOWCASE_WORKS) {
      await createWork({
        title: work.title,
        subtitle: work.subtitle,
        synopsis: work.synopsis,
        coverUrl: work.coverUrl,
        externalLink: work.externalLink,
        genre: work.genre,
        releaseYear: work.releaseYear,
        featured: work.featured,
        order: work.order,
      });
      worksCreated += 1;
    }
  }

  const existingPosts = await fetchAllPostsAdmin();
  if (existingPosts.length === 0) {
    for (const post of SHOWCASE_POSTS) {
      await createPost({
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        content: post.content,
        coverUrl: post.coverUrl,
        publishedAt: post.publishedAt,
        readingTime: post.readingTime,
        published: post.published,
      });
      postsCreated += 1;
    }
  }

  return { worksCreated, postsCreated };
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
    const parsed = new Date(`${value}T12:00:00`);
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
