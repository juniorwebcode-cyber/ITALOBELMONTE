export interface Work {
  id: string;
  title: string;
  subtitle: string;
  synopsis: string;
  coverUrl: string;
  externalLink: string;
  genre: string;
  releaseYear: string;
  featured: boolean;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WorkInput = Omit<Work, 'id' | 'createdAt' | 'updatedAt'>;

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverUrl: string;
  publishedAt: string;
  readingTime: string;
  published: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BlogPostInput = Omit<BlogPost, 'id' | 'createdAt' | 'updatedAt'>;

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAt?: unknown;
}

export interface MediaAsset {
  id: string;
  name: string;
  url: string;
  storagePath: string;
  contentType: string;
  sizeBytes: number;
  createdAt?: unknown;
}

export type AdminTab = 'works' | 'posts' | 'newsletter' | 'storage';
