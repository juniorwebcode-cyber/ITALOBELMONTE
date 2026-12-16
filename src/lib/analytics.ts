import { DeviceType, TrafficEventInput, TrafficEventType } from '../types';
import { createTrafficEvent, generateSafeToken } from './dataService';
import { addLocalTrafficEvent } from './localFallbackStore';

const VISITOR_KEY = 'ib_traffic_visitor_id_v1';
const SESSION_KEY = 'ib_traffic_session_id_v1';
const UTM_KEY = 'ib_traffic_utm_source_v1';
const REF_KEY = 'ib_traffic_initial_ref_v1';

let lastTrackedPagePath = '';
let lastTrackedPageAt = 0;

function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const created = generateSafeToken('vis');
    window.localStorage.setItem(VISITOR_KEY, created);
    return created;
  } catch {
    return generateSafeToken('vis');
  }
}

function getOrCreateSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const created = generateSafeToken('sess');
    window.sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return generateSafeToken('sess');
  }
}

function detectDeviceType(): DeviceType {
  if (typeof window === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  const width = window.innerWidth;
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) return 'tablet';
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua) || width < 768) {
    return 'mobile';
  }
  if (width >= 768 && width < 1024) return 'tablet';
  return 'desktop';
}

function detectBrowser(): string {
  if (typeof navigator === 'undefined') return 'Outro';
  const ua = navigator.userAgent;
  if (/Instagram/i.test(ua)) return 'Instagram App';
  if (/Barcelona|Threads/i.test(ua)) return 'Threads App';
  if (/FBAN|FBAV/i.test(ua)) return 'Facebook App';
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/OPR\//i.test(ua) || /Opera/i.test(ua)) return 'Opera';
  if (/Firefox\//i.test(ua)) return 'Firefox';
  if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) return 'Chrome';
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return 'Safari';
  return 'Outro';
}

function detectOS(): string {
  if (typeof navigator === 'undefined') return 'Outro';
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Outro';
}

function getNormalizedReferrer(): string {
  if (typeof window === 'undefined') return 'Direto';
  try {
    const cached = window.sessionStorage.getItem(REF_KEY);
    if (cached) return cached;

    const rawRef = document.referrer?.trim() || '';
    let label = 'Direto';

    if (rawRef) {
      const url = new URL(rawRef);
      const host = url.hostname.toLowerCase().replace(/^www\./, '');
      if (host === window.location.hostname.toLowerCase().replace(/^www\./, '')) {
        label = 'Direto';
      } else if (host.includes('instagram.com') || host.includes('l.instagram.com')) {
        label = 'Instagram';
      } else if (host.includes('threads.net') || host.includes('threads.com')) {
        label = 'Threads';
      } else if (host.includes('google.')) {
        label = 'Google';
      } else if (host.includes('facebook.com') || host.includes('fb.com')) {
        label = 'Facebook';
      } else if (host === 't.co' || host.includes('twitter.com') || host.includes('x.com')) {
        label = 'X / Twitter';
      } else if (host.includes('bing.com')) {
        label = 'Bing';
      } else if (host.includes('youtube.com') || host.includes('youtu.be')) {
        label = 'YouTube';
      } else if (host.includes('tiktok.com')) {
        label = 'TikTok';
      } else if (host.includes('whatsapp.com')) {
        label = 'WhatsApp';
      } else {
        label = host.slice(0, 120);
      }
    }

    window.sessionStorage.setItem(REF_KEY, label);
    return label;
  } catch {
    return 'Direto';
  }
}

function getUtmSource(): string {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search);
    const paramSource =
      params.get('utm_source') || params.get('ref') || params.get('source') || '';
    if (paramSource.trim()) {
      const clean = paramSource.trim().slice(0, 100);
      window.sessionStorage.setItem(UTM_KEY, clean);
      return clean;
    }
    return window.sessionStorage.getItem(UTM_KEY) || '';
  } catch {
    return '';
  }
}

function getLocalDateParts(): { dateKey: string; hour: number } {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return {
    dateKey: `${y}-${m}-${d}`,
    hour: now.getHours(),
  };
}

function buildTrafficPayload(
  eventType: TrafficEventType,
  path: string,
  pageTitle: string,
  workSlug = ''
): TrafficEventInput {
  const { dateKey, hour } = getLocalDateParts();
  const utm = getUtmSource();
  let referrer = getNormalizedReferrer();

  if (referrer === 'Direto' && utm) {
    const lower = utm.toLowerCase();
    if (lower.includes('insta')) referrer = 'Instagram';
    else if (lower.includes('thread')) referrer = 'Threads';
    else if (lower.includes('google')) referrer = 'Google';
    else if (lower.includes('news') || lower.includes('email')) referrer = 'Newsletter';
  }

  const locale = (typeof navigator !== 'undefined' && navigator.language) || 'pt-BR';
  const screenSize =
    typeof window !== 'undefined'
      ? `${window.screen?.width || window.innerWidth}x${window.screen?.height || window.innerHeight}`
      : '0x0';

  return {
    sessionId: getOrCreateSessionId(),
    visitorId: getOrCreateVisitorId(),
    eventType,
    path: (path || '/').slice(0, 200),
    pageTitle: (pageTitle || 'Italo Belmonte').slice(0, 160),
    referrer: referrer.slice(0, 200),
    utmSource: utm.slice(0, 100),
    deviceType: detectDeviceType(),
    browser: detectBrowser().slice(0, 40),
    os: detectOS().slice(0, 40),
    locale: locale.slice(0, 24),
    screenSize: screenSize.slice(0, 24),
    workSlug: workSlug.slice(0, 160),
    dateKey,
    hour,
  };
}

export function trackPageView(path: string, pageTitle: string, workSlug = ''): void {
  if (typeof window === 'undefined') return;
  if (path.startsWith('/admin')) return;

  const now = Date.now();
  if (lastTrackedPagePath === path && now - lastTrackedPageAt < 25000) {
    return;
  }
  lastTrackedPagePath = path;
  lastTrackedPageAt = now;

  const payload = buildTrafficPayload('pageview', path, pageTitle, workSlug);
  addLocalTrafficEvent(payload);
  void createTrafficEvent(payload).catch(() => undefined);
}

export function trackSiteEvent(
  eventType: Exclude<TrafficEventType, 'pageview'>,
  options?: { path?: string; pageTitle?: string; workSlug?: string }
): void {
  if (typeof window === 'undefined') return;
  const currentPath = options?.path || window.location.pathname || '/';
  if (currentPath.startsWith('/admin')) return;

  const payload = buildTrafficPayload(
    eventType,
    currentPath,
    options?.pageTitle || document.title || 'Italo Belmonte',
    options?.workSlug || ''
  );
  addLocalTrafficEvent(payload);
  void createTrafficEvent(payload).catch(() => undefined);
}
