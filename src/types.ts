export type WorkType = 'livro' | 'conto';
export type WorkStatus = 'publicado' | 'em_breve' | 'pre_venda';

export interface WorkFormatLink {
  format: string;
  retailer: string;
  url: string;
  price?: string;
}

export interface Work {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  synopsis: string;
  samplePages: string[];
  coverUrl: string;
  bannerUrl: string;
  externalLink: string;
  price?: string;
  workType: WorkType;
  status: WorkStatus;
  seriesName: string;
  seriesVolume: string;
  publicationDateLabel: string;
  releaseYear: string;
  languages: string[];
  genres: string[];
  genre: string;
  formats: WorkFormatLink[];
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

export type NewsletterStatus = 'pendente' | 'confirmado' | 'descadastrado';

export interface NewsletterSubscriber {
  id: string;
  email: string;
  status: NewsletterStatus;
  confirmToken: string;
  unsubscribeToken: string;
  consentLgpd: boolean;
  createdAt?: unknown;
  confirmedAt?: unknown;
  unsubscribedAt?: unknown;
}

export interface WorkWaitlistEntry {
  id: string;
  workId: string;
  workSlug: string;
  workTitle: string;
  email: string;
  consentLgpd: boolean;
  createdAt?: unknown;
}

export interface UnsubscribeRequest {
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

export type HeaderAlignment = 'center' | 'left' | 'split';
export type IntroMode = 'animation' | 'photo' | 'minimal';
export type HeroTickerMode = 'genres' | 'custom';

export interface LaunchBannerItem {
  imageUrl: string;
  title: string;
  caption: string;
}

export interface SiteSettings {
  brandName: string;
  tagline: string;
  logoUrl: string;
  headerAlignment: HeaderAlignment;
  introEnabled: boolean;
  introMode: IntroMode;
  introQuote: string;
  introImageUrl: string;
  authorPhotoUrl: string;
  authorHeadline: string;
  authorBio: string;
  backgroundImageUrl: string;
  scrollMotionEnabled: boolean;
  heroTickerMode: HeroTickerMode;
  heroTickerText: string;
  newsletterName: string;
  newsletterDescription: string;
  newsletterPdfUrl: string;
  newsletterPdfTitle: string;
  newsletterEmailSubject: string;
  newsletterEmailBody: string;
  preNewsletterQuote: string;
  preNewsletterQuoteAuthor: string;
  preNewsletterBannerUrl: string;
  launchSectionTitle: string;
  launchWorldText: string;
  launchCharactersText: string;
  launchCuriositiesText: string;
  launchBanners: LaunchBannerItem[];
  noindex: boolean;
  instagramUrl: string;
  threadsUrl: string;
  heroBannerUrl: string;
  blogBannerUrl: string;
  newsletterBannerUrl: string;
  updatedAt?: unknown;
}

export type TrafficEventType =
  | 'pageview'
  | 'work_click'
  | 'sample_read'
  | 'purchase_click'
  | 'newsletter_signup'
  | 'waitlist_signup'
  | 'social_click';

export type DeviceType = 'mobile' | 'tablet' | 'desktop';

export interface TrafficEvent {
  id: string;
  sessionId: string;
  visitorId: string;
  eventType: TrafficEventType;
  path: string;
  pageTitle: string;
  referrer: string;
  utmSource: string;
  deviceType: DeviceType;
  browser: string;
  os: string;
  locale: string;
  screenSize: string;
  workSlug: string;
  dateKey: string;
  hour: number;
  createdAt?: unknown;
}

export type TrafficEventInput = Omit<TrafficEvent, 'id' | 'createdAt'>;

export type AdminTab =
  | 'dashboard'
  | 'works'
  | 'launch'
  | 'posts'
  | 'newsletter'
  | 'settings'
  | 'storage';
