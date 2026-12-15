import { SHOWCASE_POSTS, SHOWCASE_WORKS } from '../data/showcaseDefaults';
import { BlogPost, BlogPostInput, Work, WorkInput } from '../types';

const WORKS_KEY = 'italo_belmonte_works_v1';
const POSTS_KEY = 'italo_belmonte_posts_v1';
const SESSION_KEY = 'italo_belmonte_local_admin_v1';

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
    if (!raw) return SHOWCASE_WORKS;
    const parsed = JSON.parse(raw) as Work[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SHOWCASE_WORKS;
  } catch {
    return SHOWCASE_WORKS;
  }
}

export function saveLocalWorks(works: Work[]): void {
  try {
    window.localStorage.setItem(WORKS_KEY, JSON.stringify(works));
  } catch {
    // Ignore storage unavailability
  }
}

export function createLocalWork(input: WorkInput): Work[] {
  const current = getLocalWorks();
  const next: Work = {
    ...input,
    id: `local-work-${Date.now()}`,
  };
  const updated = [...current, next].sort((a, b) => a.order - b.order);
  saveLocalWorks(updated);
  return updated;
}

export function updateLocalWork(id: string, input: WorkInput): Work[] {
  const current = getLocalWorks();
  const updated = current
    .map((w) => (w.id === id ? { ...w, ...input } : w))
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
    // Ignore storage unavailability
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
