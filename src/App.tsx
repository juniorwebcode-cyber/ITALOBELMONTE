import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Loader2, Lock } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AdminLoginModal } from './components/AdminLoginModal';
import {
  AmbientSpotlight,
  ScrollProgressBar,
  ScrollToTopButton,
} from './components/AmbientEffects';
import { AuthorBioSection } from './components/AuthorBioSection';
import { BlogSection } from './components/BlogSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { IntroCurtain } from './components/IntroCurtain';
import { LegalDocType, LegalModals } from './components/LegalModals';
import { NewsletterSection } from './components/NewsletterSection';
import { PreNewsletterQuoteSection } from './components/PreNewsletterQuoteSection';
import { ResilientImage } from './components/ResilientImage';
import { WorkDetailPage } from './components/WorkDetailPage';
import { WorksSection } from './components/WorksSection';
import { WorkWaitlistModal } from './components/WorkWaitlistModal';
import { DEFAULT_SITE_SETTINGS, SHOWCASE_WORKS } from './data/showcaseDefaults';
import { trackPageView } from './lib/analytics';
import {
  fetchPublishedPosts,
  fetchSiteSettings,
  fetchWorks,
  normalizeWork,
  subscribePublishedPosts,
  subscribeSiteSettings,
  subscribeWorks,
} from './lib/dataService';
import { auth } from './lib/firebase';
import {
  getLocalAdminSession,
  getLocalPosts,
  getLocalSiteSettings,
  getLocalWorks,
  hasSeenIntroThisSession,
  markIntroSeenThisSession,
  saveLocalPosts,
  saveLocalSiteSettings,
  saveLocalWorks,
  setLocalAdminSession,
} from './lib/localFallbackStore';
import { BlogPost, SiteSettings, Work } from './types';

const AdminPanel = lazy(() =>
  import('./components/AdminPanel').then((mod) => ({ default: mod.AdminPanel }))
);

type AppRoute =
  | { type: 'home' }
  | { type: 'launch' }
  | { type: 'obras' }
  | { type: 'diario' }
  | { type: 'admin' }
  | { type: 'work'; slug: string };

function parseAppRoute(): { route: AppRoute; initialLegal: LegalDocType } {
  if (typeof window === 'undefined') {
    return { route: { type: 'home' }, initialLegal: null };
  }
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();

  if (path === '/admin' || path.startsWith('/admin/') || hash === '#/admin') {
    return { route: { type: 'admin' }, initialLegal: null };
  }

  if (path === '/lancamento' || path === '/lancamento/' || hash === '#/lancamento') {
    return { route: { type: 'launch' }, initialLegal: null };
  }

  if (path === '/obras' || path === '/obras/' || hash === '#/obras') {
    return { route: { type: 'obras' }, initialLegal: null };
  }

  if (path === '/diario' || path === '/diario/' || path === '/blog' || hash === '#/diario') {
    return { route: { type: 'diario' }, initialLegal: null };
  }

  if (path.startsWith('/obra/')) {
    const slug = decodeURIComponent(path.slice('/obra/'.length).replace(/\/+$/, ''));
    if (slug) return { route: { type: 'work', slug }, initialLegal: null };
  }
  if (hash.startsWith('#/obra/')) {
    const slug = decodeURIComponent(hash.slice('#/obra/'.length).replace(/\/+$/, ''));
    if (slug) return { route: { type: 'work', slug }, initialLegal: null };
  }

  if (path === '/privacidade' || hash === '#/privacidade') {
    return { route: { type: 'home' }, initialLegal: 'privacy' };
  }
  if (path === '/termos' || hash === '#/termos') {
    return { route: { type: 'home' }, initialLegal: 'terms' };
  }

  return { route: { type: 'home' }, initialLegal: null };
}

function setMetaContent(selector: string, content: string) {
  const el = document.querySelector<HTMLMetaElement>(selector);
  if (el) el.setAttribute('content', content);
}

function toAbsoluteUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  if (typeof window !== 'undefined' && url.startsWith('/')) {
    return `${window.location.origin}${url}`;
  }
  return url;
}

function MainExperience() {
  const initialParsed = useMemo(() => parseAppRoute(), []);

  const [route, setRoute] = useState<AppRoute>(initialParsed.route);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(initialParsed.initialLegal);

  // Gated intro: plays only once per browser session, skipped on direct /admin route
  const [introDone, setIntroDone] = useState<boolean>(
    () => initialParsed.route.type === 'admin' || hasSeenIntroThisSession()
  );

  // Real-time cloud state + unified first-snapshot gate (eliminates catalog swap flash)
  const [worksReady, setWorksReady] = useState(false);
  const [postsReady, setPostsReady] = useState(false);
  const [settingsReady, setSettingsReady] = useState(false);
  const [cloudBootstrapped, setCloudBootstrapped] = useState(false);

  const [cloudWorks, setCloudWorks] = useState<Work[]>([]);
  const [cloudPosts, setCloudPosts] = useState<BlogPost[]>([]);
  const [cloudSettings, setCloudSettings] = useState<SiteSettings | null>(null);
  const [localVersion, setLocalVersion] = useState(0);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [localAdminActive, setLocalAdminActive] = useState<boolean>(() =>
    getLocalAdminSession()
  );

  const [selectedWorkModal, setSelectedWorkModal] = useState<Work | null>(null);
  const [selectedPostModal, setSelectedPostModal] = useState<BlogPost | null>(null);
  const [waitlistWork, setWaitlistWork] = useState<Work | null>(null);
  const [showUnsubscribeBox, setShowUnsubscribeBox] = useState(false);

  const navigateTo = useCallback((path: string) => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    const parsed = parseAppRoute();
    setRoute(parsed.route);
    if (parsed.initialLegal) setLegalDoc(parsed.initialLegal);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onRouteChange = () => {
      const parsed = parseAppRoute();
      setRoute(parsed.route);
      if (parsed.initialLegal) setLegalDoc(parsed.initialLegal);
    };
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
    return () => {
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('hashchange', onRouteChange);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        setLocalAdminActive(false);
        setLocalAdminSession(false);
      }
    });
    return unsubscribe;
  }, []);

  // Real-time Firestore listeners (instant updates across devices & Vercel tabs)
  useEffect(() => {
    const unsubWorks = subscribeWorks(
      (list) => {
        setCloudWorks(list);
        if (list.length > 0) saveLocalWorks(list);
        setWorksReady(true);
      },
      () => {
        setWorksReady(true);
      }
    );

    const unsubPosts = subscribePublishedPosts(
      (list) => {
        setCloudPosts(list);
        if (list.length > 0) saveLocalPosts(list);
        setPostsReady(true);
      },
      () => {
        setPostsReady(true);
      }
    );

    const unsubSettings = subscribeSiteSettings(
      (loaded, existsInCloud) => {
        setCloudBootstrapped(existsInCloud);
        setCloudSettings(loaded);
        if (loaded) saveLocalSiteSettings(loaded);
        setSettingsReady(true);
      },
      () => {
        setSettingsReady(true);
      }
    );

    return () => {
      unsubWorks();
      unsubPosts();
      unsubSettings();
    };
  }, []);

  const loadPublicContent = useCallback(async () => {
    setLocalVersion((v) => v + 1);
    const [dbWorks, dbPosts, dbSettings] = await Promise.all([
      fetchWorks().catch(() => [] as Work[]),
      fetchPublishedPosts().catch(() => [] as BlogPost[]),
      fetchSiteSettings().catch(() => null),
    ]);
    if (dbSettings) {
      setCloudBootstrapped(true);
      setCloudSettings(dbSettings);
      saveLocalSiteSettings(dbSettings);
    }
    if (dbWorks.length > 0 || dbSettings) {
      setCloudWorks(dbWorks);
      saveLocalWorks(dbWorks);
    }
    if (dbPosts.length > 0 || dbSettings) {
      setCloudPosts(dbPosts);
      saveLocalPosts(dbPosts);
    }
  }, []);

  const contentReady = worksReady && postsReady && settingsReady;

  const works = useMemo(() => {
    void localVersion;
    if (cloudBootstrapped || cloudWorks.length > 0) {
      return cloudWorks;
    }
    const fallbackWorks = getLocalWorks();
    return fallbackWorks.length > 0
      ? fallbackWorks
      : SHOWCASE_WORKS.map((w) =>
          normalizeWork(w.id, w as unknown as Record<string, unknown>)
        );
  }, [cloudBootstrapped, cloudWorks, localVersion]);

  const posts = useMemo(() => {
    void localVersion;
    if (cloudBootstrapped || cloudPosts.length > 0) {
      return cloudPosts;
    }
    return getLocalPosts().filter((p) => p.published);
  }, [cloudBootstrapped, cloudPosts, localVersion]);

  const settings = useMemo(() => {
    void localVersion;
    return cloudSettings || getLocalSiteSettings();
  }, [cloudSettings, localVersion]);

  const featuredWork = useMemo(() => {
    const defaultHero = normalizeWork(
      SHOWCASE_WORKS[0].id,
      SHOWCASE_WORKS[0] as unknown as Record<string, unknown>
    );
    return works.find((w) => w.featured) || works[0] || defaultHero;
  }, [works]);

  const activeWorkPage = useMemo(() => {
    if (route.type !== 'work') return null;
    return works.find((w) => w.slug === route.slug || w.id === route.slug) || null;
  }, [route, works]);

  const relatedSeriesWorks = useMemo(() => {
    if (!activeWorkPage || !activeWorkPage.seriesName) return [];
    return works.filter(
      (w) =>
        w.id !== activeWorkPage.id &&
        w.seriesName.trim().toLowerCase() === activeWorkPage.seriesName.trim().toLowerCase()
    );
  }, [activeWorkPage, works]);

  const launchRelatedSeriesWorks = useMemo(() => {
    if (!featuredWork.seriesName) return [];
    return works.filter(
      (w) =>
        w.id !== featuredWork.id &&
        w.seriesName.trim().toLowerCase() === featuredWork.seriesName.trim().toLowerCase()
    );
  }, [featuredWork, works]);

  const currentPath =
    route.type === 'launch'
      ? '/lancamento'
      : route.type === 'obras'
      ? '/obras'
      : route.type === 'diario'
      ? '/diario'
      : route.type === 'work'
      ? `/obra/${route.slug}`
      : route.type === 'admin'
      ? '/admin'
      : '/';

  // Dynamic SEO & Meta Tags per Route + Staging noindex flag
  useEffect(() => {
    setMetaContent('meta[name="robots"]', settings.noindex ? 'noindex, nofollow' : 'index, follow');

    const brand = settings.brandName || DEFAULT_SITE_SETTINGS.brandName;

    if (route.type === 'admin') {
      document.title = `Painel Editorial — ${brand}`;
      setMetaContent('meta[name="robots"]', 'noindex, nofollow');
      return;
    }

    if (route.type === 'launch') {
      const pageTitle = `Lançamento: ${featuredWork.title} — ${brand}`;
      const desc = featuredWork.synopsis.slice(0, 160);
      const coverAbs = toAbsoluteUrl(featuredWork.coverUrl);
      document.title = pageTitle;
      setMetaContent('meta[name="description"]', desc);
      setMetaContent('meta[property="og:title"]', pageTitle);
      setMetaContent('meta[property="og:description"]', desc);
      setMetaContent('meta[name="twitter:title"]', pageTitle);
      setMetaContent('meta[name="twitter:description"]', desc);
      if (coverAbs) {
        setMetaContent('meta[property="og:image"]', coverAbs);
        setMetaContent('meta[name="twitter:image"]', coverAbs);
      }
      return;
    }

    if (route.type === 'obras') {
      document.title = `Obras & Catálogo — ${brand}`;
      setMetaContent('meta[name="description"]', `Conheça todos os livros e contos de ${brand}.`);
      return;
    }

    if (route.type === 'diario') {
      document.title = `Diário do Autor — ${brand}`;
      setMetaContent('meta[name="description"]', `Bastidores, crônicas e ensaios de ${brand}.`);
      return;
    }

    if (route.type === 'work' && activeWorkPage) {
      const pageTitle = `${activeWorkPage.title} — ${brand}`;
      const desc = activeWorkPage.synopsis.slice(0, 160);
      const coverAbs = toAbsoluteUrl(activeWorkPage.coverUrl);

      document.title = pageTitle;
      setMetaContent('meta[name="description"]', desc);
      setMetaContent('meta[property="og:title"]', pageTitle);
      setMetaContent('meta[property="og:description"]', desc);
      setMetaContent('meta[name="twitter:title"]', pageTitle);
      setMetaContent('meta[name="twitter:description"]', desc);
      if (coverAbs) {
        setMetaContent('meta[property="og:image"]', coverAbs);
        setMetaContent('meta[name="twitter:image"]', coverAbs);
      }
      return;
    }

    const homeTitle = `${brand} — ${settings.tagline || 'Autor de Terror Psicológico e Drama'}`;
    const homeDesc =
      'Explore os romances, contos e ensaios sombrios de Italo Belmonte, autor de terror psicológico e drama literário de alta tensão.';
    const heroCoverAbs = toAbsoluteUrl(featuredWork.coverUrl);

    document.title = homeTitle;
    setMetaContent('meta[name="description"]', homeDesc);
    setMetaContent('meta[property="og:title"]', homeTitle);
    setMetaContent('meta[property="og:description"]', homeDesc);
    setMetaContent('meta[name="twitter:title"]', homeTitle);
    setMetaContent('meta[name="twitter:description"]', homeDesc);
    if (heroCoverAbs) {
      setMetaContent('meta[property="og:image"]', heroCoverAbs);
      setMetaContent('meta[name="twitter:image"]', heroCoverAbs);
    }
  }, [route, activeWorkPage, settings, featuredWork]);

  useEffect(() => {
    if (!contentReady || route.type === 'admin') return;
    const workSlug =
      route.type === 'work'
        ? activeWorkPage?.slug || route.slug
        : route.type === 'launch'
        ? featuredWork.slug
        : '';
    trackPageView(currentPath, document.title, workSlug);
  }, [contentReady, route.type, currentPath, activeWorkPage?.slug, featuredWork.slug]);

  const isAdminSessionActive = Boolean(user) || localAdminActive;

  const handleNavigateSection = useCallback(
    (hash: string) => {
      if (route.type !== 'home') {
        navigateTo('/');
        window.setTimeout(() => {
          document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
        }, 160);
      } else {
        document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
      }
    },
    [route.type, navigateTo]
  );

  const handleOpenWorkPage = useCallback(
    (work: Work) => {
      setSelectedWorkModal(null);
      navigateTo(`/obra/${work.slug}`);
    },
    [navigateTo]
  );

  const showIntro =
    !introDone && settings.introEnabled && route.type !== 'admin';

  return (
    <div className="relative min-h-screen bg-[#050507] text-[#F2EFE9] flex flex-col overflow-x-clip">
      {/* Optional Site-Wide Vertical Background Image */}
      {settings.backgroundImageUrl && route.type !== 'admin' && (
        <div className="fixed inset-0 z-0 pointer-events-none">
          <ResilientImage
            src={settings.backgroundImageUrl}
            alt=""
            fallbackTitle={settings.brandName}
            className="w-full h-full object-cover opacity-15"
            containerClassName="w-full h-full"
          />
          <div className="absolute inset-0 bg-[#050507]/75" />
        </div>
      )}

      {showIntro && (
        <IntroCurtain
          settings={settings}
          onComplete={() => {
            markIntroSeenThisSession();
            setIntroDone(true);
          }}
        />
      )}

      {settings.scrollMotionEnabled && route.type !== 'admin' && (
        <>
          <ScrollProgressBar />
          <AmbientSpotlight />
        </>
      )}

      {route.type !== 'admin' && <ScrollToTopButton />}

      <Header
        settings={settings}
        currentPath={currentPath}
        onNavigatePath={navigateTo}
        onNavigateSection={handleNavigateSection}
        onOpenFeatured={() => navigateTo('/lancamento')}
        isAdminOpen={route.type === 'admin' && isAdminSessionActive}
        onExitAdmin={() => navigateTo('/')}
      />

      <main className="relative z-10 flex-1">
        {!contentReady ? (
          <div className="min-h-[75vh] bg-[#050507] flex items-center justify-center">
            <div className="flex items-center gap-3 text-xs tracking-[0.2em] uppercase text-[#B5B2AA]">
              <Loader2 className="w-4 h-4 animate-spin text-[#9E1B24]" />
              <span>Carregando catálogo</span>
            </div>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {route.type === 'admin' ? (
              isAdminSessionActive ? (
                <motion.div
                  key="admin-workspace"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.2 }}
                >
                  <Suspense
                    fallback={
                      <div className="min-h-[60vh] flex items-center justify-center gap-3 text-sm text-[#B5B2AA]">
                        <Loader2 className="w-5 h-5 animate-spin text-[#9E1B24]" />
                        <span>Abrindo painel editorial...</span>
                      </div>
                    }
                  >
                    <AdminPanel
                      user={user}
                      onDataMutated={loadPublicContent}
                      onClose={() => {
                        setLocalAdminActive(false);
                        setLocalAdminSession(false);
                        navigateTo('/');
                      }}
                    />
                  </Suspense>
                </motion.div>
              ) : (
                <motion.div
                  key="admin-gate"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="min-h-[70vh] flex flex-col items-center justify-center px-5 text-center space-y-4"
                >
                  <Lock className="w-8 h-8 text-[#D4404A]" />
                  <h1 className="font-display text-3xl text-[#F2EFE9]">
                    Acesso Restrito ao Painel Editorial
                  </h1>
                  <p className="text-sm text-[#B5B2AA] max-w-md">
                    {authReady
                      ? 'Autentique-se para editar obras, ficha dos livros, newsletter e identidade do site.'
                      : 'Verificando sessão...'}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateTo('/')}
                    className="btn-obsidian px-5 py-2.5 text-xs text-[#F2EFE9] cursor-pointer"
                  >
                    Voltar ao site público
                  </button>
                </motion.div>
              )
            ) : route.type === 'launch' ? (
              <motion.div
                key={`launch-page-${featuredWork.id}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                <WorkDetailPage
                  work={featuredWork}
                  relatedSeriesWorks={launchRelatedSeriesWorks}
                  settings={settings}
                  isLaunchView={true}
                  onBack={() => navigateTo('/')}
                  onOpenWorkPage={handleOpenWorkPage}
                  onOpenWaitlist={(w) => setWaitlistWork(w)}
                />
                <PreNewsletterQuoteSection settings={settings} />
                <NewsletterSection
                  settings={settings}
                  onOpenLegal={(doc) => setLegalDoc(doc)}
                  showUnsubscribeBox={showUnsubscribeBox}
                  onToggleUnsubscribeBox={setShowUnsubscribeBox}
                />
              </motion.div>
            ) : route.type === 'obras' ? (
              <motion.div
                key="obras-page"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                <WorksSection
                  works={works}
                  loading={false}
                  selectedWork={selectedWorkModal}
                  onSelectWork={setSelectedWorkModal}
                  onOpenWorkPage={handleOpenWorkPage}
                  onOpenWaitlist={(w) => setWaitlistWork(w)}
                  isDedicatedPage={true}
                  onBackHome={() => navigateTo('/')}
                />
                <PreNewsletterQuoteSection settings={settings} />
                <NewsletterSection
                  settings={settings}
                  onOpenLegal={(doc) => setLegalDoc(doc)}
                  showUnsubscribeBox={showUnsubscribeBox}
                  onToggleUnsubscribeBox={setShowUnsubscribeBox}
                />
              </motion.div>
            ) : route.type === 'diario' ? (
              <motion.div
                key="diario-page"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                <BlogSection
                  posts={posts}
                  loading={false}
                  settings={settings}
                  selectedPost={selectedPostModal}
                  onSelectPost={setSelectedPostModal}
                  isDedicatedPage={true}
                  onBackHome={() => navigateTo('/')}
                  onNavigateNewsletter={() =>
                    document.querySelector('#newsletter')?.scrollIntoView({ behavior: 'smooth' })
                  }
                />
                <PreNewsletterQuoteSection settings={settings} />
                <NewsletterSection
                  settings={settings}
                  onOpenLegal={(doc) => setLegalDoc(doc)}
                  showUnsubscribeBox={showUnsubscribeBox}
                  onToggleUnsubscribeBox={setShowUnsubscribeBox}
                />
              </motion.div>
            ) : route.type === 'work' && activeWorkPage ? (
              <motion.div
                key={`work-page-${activeWorkPage.id}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                <WorkDetailPage
                  work={activeWorkPage}
                  relatedSeriesWorks={relatedSeriesWorks}
                  settings={settings}
                  onBack={() => navigateTo('/obras')}
                  onOpenWorkPage={handleOpenWorkPage}
                  onOpenWaitlist={(w) => setWaitlistWork(w)}
                />
              </motion.div>
            ) : route.type === 'work' && !activeWorkPage ? (
              <motion.div
                key="work-not-found"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="min-h-[65vh] flex flex-col items-center justify-center px-5 text-center space-y-4"
              >
                <h1 className="font-display text-4xl text-[#F2EFE9]">Obra não encontrada</h1>
                <p className="text-sm text-[#B5B2AA]">
                  O título solicitado não está disponível ou teve o endereço alterado.
                </p>
                <button
                  type="button"
                  onClick={() => navigateTo('/obras')}
                  className="btn-crimson px-5 py-3 text-xs font-medium text-[#F2EFE9] cursor-pointer"
                >
                  Voltar ao catálogo
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="public-site"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                <HeroSection
                  featuredWork={featuredWork}
                  works={works}
                  settings={settings}
                  onOpenWorkPage={handleOpenWorkPage}
                  onOpenLaunchPage={() => navigateTo('/lancamento')}
                  onOpenWaitlist={(w) => setWaitlistWork(w)}
                />

                <WorksSection
                  works={works}
                  loading={false}
                  selectedWork={selectedWorkModal}
                  onSelectWork={setSelectedWorkModal}
                  onOpenWorkPage={handleOpenWorkPage}
                  onOpenWaitlist={(w) => setWaitlistWork(w)}
                  isDedicatedPage={false}
                  onOpenCatalogPage={() => navigateTo('/obras')}
                />

                <AuthorBioSection settings={settings} />

                <BlogSection
                  posts={posts}
                  loading={false}
                  settings={settings}
                  selectedPost={selectedPostModal}
                  onSelectPost={setSelectedPostModal}
                  isDedicatedPage={false}
                  onOpenBlogPage={() => navigateTo('/diario')}
                  onNavigateNewsletter={() => handleNavigateSection('#newsletter')}
                />

                <PreNewsletterQuoteSection settings={settings} />

                <NewsletterSection
                  settings={settings}
                  onOpenLegal={(doc) => setLegalDoc(doc)}
                  showUnsubscribeBox={showUnsubscribeBox}
                  onToggleUnsubscribeBox={setShowUnsubscribeBox}
                />
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>

      <Footer
        settings={settings}
        onNavigatePath={navigateTo}
        onNavigateSection={handleNavigateSection}
        onOpenLegal={(doc) => setLegalDoc(doc)}
        onOpenUnsubscribe={() => {
          setShowUnsubscribeBox(true);
          handleNavigateSection('#newsletter');
        }}
        onOpenAdmin={() => navigateTo('/admin')}
        isAdminLoggedIn={isAdminSessionActive}
      />

      <AdminLoginModal
        open={route.type === 'admin' && !isAdminSessionActive}
        onClose={() => navigateTo('/')}
        onFirebaseSuccess={() => {
          setLocalAdminActive(false);
          setLocalAdminSession(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onLocalFallbackSuccess={() => {
          setLocalAdminActive(true);
          setLocalAdminSession(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <WorkWaitlistModal
        work={waitlistWork}
        onClose={() => setWaitlistWork(null)}
        onOpenLegal={(doc) => setLegalDoc(doc)}
      />

      <LegalModals
        openType={legalDoc}
        brandName={settings.brandName || DEFAULT_SITE_SETTINGS.brandName}
        onClose={() => setLegalDoc(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainExperience />
    </ErrorBoundary>
  );
}
