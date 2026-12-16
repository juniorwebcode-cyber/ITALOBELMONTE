import {
  DEFAULT_SITE_SETTINGS,
  SHOWCASE_POSTS,
  SHOWCASE_WORKS,
} from '../data/showcaseDefaults';
import {
  BlogPost,
  BlogPostInput,
  NewsletterSubscriber,
  SiteSettings,
  TrafficEvent,
  TrafficEventInput,
  Work,
  WorkInput,
  WorkWaitlistEntry,
} from '../types';
import { generateSafeToken, normalizeWork, slugify } from './dataService';

const WORKS_KEY = 'italo_belmonte_works_v2';
const POSTS_KEY = 'italo_belmonte_posts_v2';
const SETTINGS_KEY = 'italo_belmonte_settings_v2';
const NEWSLETTER_KEY = 'italo_belmonte_newsletter_v2';
const WAITLIST_KEY = 'italo_belmonte_waitlist_v2';
const TRAFFIC_KEY = 'italo_belmonte_traffic_v1';
const SESSION_KEY = 'italo_belmonte_local_admin_v1';
const INTRO_SEEN_KEY = 'italo_belmonte_intro_seen_v1';

export function hasSeenIntroThisSession(): boolean {
  try {
    return window.sessionStorage.getItem(INTRO_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markIntroSeenThisSession(): void {
  try {
    window.sessionStorage.setItem(INTRO_SEEN_KEY, 'true');
  } catch {
    // ignore
  }
}

export function getLocalAdminSession(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setLocalAdminSession(active: boolean): void {
  try {
    if (active) {
      window.sessionStorage.setItem(SESSION_KEY, 'true');
    } else {
      window.sessionStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

export function getLocalWorks(): Work[] {
  try {
    const raw = window.localStorage.getItem(WORKS_KEY);
    if (!raw) {
      return SHOWCASE_WORKS.map((w) =>
        normalizeWork(w.id, w as unknown as Record<string, unknown>)
      );
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((item, idx) =>
        normalizeWork(String(item.id || `work-${idx}`), item)
      );
    }
    return SHOWCASE_WORKS.map((w) =>
      normalizeWork(w.id, w as unknown as Record<string, unknown>)
    );
  } catch {
    return SHOWCASE_WORKS.map((w) =>
      normalizeWork(w.id, w as unknown as Record<string, unknown>)
    );
  }
}

export function saveLocalWorks(works: Work[]): void {
  try {
    window.localStorage.setItem(WORKS_KEY, JSON.stringify(works));
  } catch {
    // Ignore
  }
}

export function createLocalWork(input: WorkInput): Work[] {
  const current = getLocalWorks();
  const next = normalizeWork(`local-work-${Date.now()}`, {
    ...input,
    slug: slugify(input.slug || input.title),
  } as unknown as Record<string, unknown>);
  const updated = [...current, next].sort((a, b) => a.order - b.order);
  saveLocalWorks(updated);
  return updated;
}

export function updateLocalWork(id: string, input: WorkInput): Work[] {
  const current = getLocalWorks();
  const updated = current
    .map((w) =>
      w.id === id
        ? normalizeWork(id, {
            ...input,
            slug: slugify(input.slug || input.title),
          } as unknown as Record<string, unknown>)
        : w
    )
    .sort((a, b) => a.order - b.order);
  saveLocalWorks(updated);
  return updated;
}

export function deleteLocalWork(id: string): Work[] {
  const updated = getLocalWorks().filter((w) => w.id !== id);
  saveLocalWorks(updated);
  return updated;
}

export function getLocalPosts(): BlogPost[] {
  try {
    const raw = window.localStorage.getItem(POSTS_KEY);
    if (!raw) return SHOWCASE_POSTS;
    const parsed = JSON.parse(raw) as BlogPost[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SHOWCASE_POSTS;
  } catch {
    return SHOWCASE_POSTS;
  }
}

export function saveLocalPosts(posts: BlogPost[]): void {
  try {
    window.localStorage.setItem(POSTS_KEY, JSON.stringify(posts));
  } catch {
    // Ignore
  }
}

export function createLocalPost(input: BlogPostInput): BlogPost[] {
  const current = getLocalPosts();
  const next: BlogPost = {
    ...input,
    id: `local-post-${Date.now()}`,
  };
  const updated = [next, ...current];
  saveLocalPosts(updated);
  return updated;
}

export function updateLocalPost(id: string, input: BlogPostInput): BlogPost[] {
  const current = getLocalPosts();
  const updated = current.map((p) => (p.id === id ? { ...p, ...input } : p));
  saveLocalPosts(updated);
  return updated;
}

export function deleteLocalPost(id: string): BlogPost[] {
  const updated = getLocalPosts().filter((p) => p.id !== id);
  saveLocalPosts(updated);
  return updated;
}

export function getLocalSiteSettings(): SiteSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SITE_SETTINGS;
    return {
      ...DEFAULT_SITE_SETTINGS,
      ...(JSON.parse(raw) as Partial<SiteSettings>),
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export function saveLocalSiteSettings(settings: SiteSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function getLocalNewsletterSubscribers(): NewsletterSubscriber[] {
  try {
    const raw = window.localStorage.getItem(NEWSLETTER_KEY);
    return raw ? (JSON.parse(raw) as NewsletterSubscriber[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalNewsletterSubscription(email: string): {
  subscriberId: string;
  confirmToken: string;
  unsubscribeToken: string;
} {
  const list = getLocalNewsletterSubscribers();
  const subscriberId = generateSafeToken('sub');
  const confirmToken = generateSafeToken('conf');
  const unsubscribeToken = generateSafeToken('unsub');
  const next: NewsletterSubscriber = {
    id: subscriberId,
    email: email.trim().toLowerCase(),
    status: 'pendente',
    confirmToken,
    unsubscribeToken,
    consentLgpd: true,
    createdAt: new Date().toISOString().slice(0, 10),
  };
  try {
    window.localStorage.setItem(NEWSLETTER_KEY, JSON.stringify([next, ...list]));
  } catch {
    // Ignore
  }
  return { subscriberId, confirmToken, unsubscribeToken };
}

export function confirmLocalNewsletterSubscription(subscriberId: string): void {
  const list = getLocalNewsletterSubscribers().map((s) =>
    s.id === subscriberId
      ? {
          ...s,
          status: 'confirmado' as const,
          confirmedAt: new Date().toISOString().slice(0, 10),
        }
      : s
  );
  try {
    window.localStorage.setItem(NEWSLETTER_KEY, JSON.stringify(list));
  } catch {
    // Ignore
  }
}

export function unsubscribeLocalNewsletter(emailOrId: string): boolean {
  const q = emailOrId.trim().toLowerCase();
  const list = getLocalNewsletterSubscribers();
  let matched = false;
  const updated = list.map((s) => {
    if (s.id === emailOrId || s.email.toLowerCase() === q) {
      matched = true;
      return {
        ...s,
        status: 'descadastrado' as const,
        unsubscribedAt: new Date().toISOString().slice(0, 10),
      };
    }
    return s;
  });
  try {
    window.localStorage.setItem(NEWSLETTER_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
  return matched;
}

export function getLocalWorkWaitlist(): WorkWaitlistEntry[] {
  try {
    const raw = window.localStorage.getItem(WAITLIST_KEY);
    return raw ? (JSON.parse(raw) as WorkWaitlistEntry[]) : [];
  } catch {
    return [];
  }
}

export function addLocalWorkWaitlist(
  work: Pick<Work, 'id' | 'slug' | 'title'>,
  email: string
): void {
  const list = getLocalWorkWaitlist();
  const next: WorkWaitlistEntry = {
    id: `wl-${Date.now()}`,
    workId: work.id,
    workSlug: work.slug,
    workTitle: work.title,
    email: email.trim().toLowerCase(),
    consentLgpd: true,
    createdAt: new Date().toISOString().slice(0, 10),
  };
  try {
    window.localStorage.setItem(WAITLIST_KEY, JSON.stringify([next, ...list]));
  } catch {
    // Ignore
  }
}

export function getLocalTrafficEvents(): TrafficEvent[] {
  try {
    const raw = window.localStorage.getItem(TRAFFIC_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TrafficEvent[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addLocalTrafficEvent(input: TrafficEventInput): void {
  try {
    const list = getLocalTrafficEvents();
    const next: TrafficEvent = {
      ...input,
      id: generateSafeToken('ev'),
      createdAt: new Date().toISOString(),
    };
    const capped = [next, ...list].slice(0, 500);
    window.localStorage.setItem(TRAFFIC_KEY, JSON.stringify(capped));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalTrafficEvents(): void {
  try {
    window.localStorage.removeItem(TRAFFIC_KEY);
  } catch {
    // Ignore
  }
}

const MEDIA_ASSETS_KEY = 'italo_belmonte_media_assets_v1';

export interface LocalMediaAssetItem {
  id: string;
  name: string;
  url: string;
  storagePath: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
}

export function getLocalMediaAssets(): LocalMediaAssetItem[] {
  try {
    const raw = window.localStorage.getItem(MEDIA_ASSETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalMediaAssetItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addLocalMediaAsset(asset: Omit<LocalMediaAssetItem, 'id' | 'createdAt'>): void {
  try {
    const current = getLocalMediaAssets().filter((item) => item.url !== asset.url);
    const next: LocalMediaAssetItem = {
      ...asset,
      id: generateSafeToken('asset'),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    window.localStorage.setItem(MEDIA_ASSETS_KEY, JSON.stringify([next, ...current].slice(0, 120)));
  } catch {
    // Ignore
  }
}

export function deleteLocalMediaAsset(idOrUrl: string): void {
  try {
    const updated = getLocalMediaAssets().filter(
      (item) => item.id !== idOrUrl && item.url !== idOrUrl
    );
    window.localStorage.setItem(MEDIA_ASSETS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
}

