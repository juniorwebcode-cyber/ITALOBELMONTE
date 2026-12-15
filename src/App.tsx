import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AdminLoginModal } from './components/AdminLoginModal';
import {
  AmbientSpotlight,
  ScrollProgressBar,
} from './components/AmbientEffects';
import { AuthorBioSection } from './components/AuthorBioSection';
import { BlogSection } from './components/BlogSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingSocialDock } from './components/FloatingSocialDock';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { IntroCurtain } from './components/IntroCurtain';
import { NewsletterSection } from './components/NewsletterSection';
import { VirtualAssistantWidget } from './components/VirtualAssistantWidget';
import { WorksSection } from './components/WorksSection';
import { SHOWCASE_POSTS, SHOWCASE_WORKS } from './data/showcaseDefaults';
import { fetchPublishedPosts, fetchWorks } from './lib/dataService';
import { auth } from './lib/firebase';
import {
  getLocalAdminSession,
  getLocalPosts,
  getLocalWorks,
  setLocalAdminSession,
} from './lib/localFallbackStore';
import { BlogPost, Work } from './types';

const AdminPanel = lazy(() =>
  import('./components/AdminPanel').then((mod) => ({ default: mod.AdminPanel }))
);

function MainExperience() {
  const [introDone, setIntroDone] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [localAdminActive, setLocalAdminActive] = useState<boolean>(() =>
    getLocalAdminSession()
  );

  // Instant first-paint showcase/local defaults; hydrated from Firestore in background
  const [works, setWorks] = useState<Work[]>(() => getLocalWorks());
  const [posts, setPosts] = useState<BlogPost[]>(() =>
    getLocalPosts().filter((p) => p.published)
  );

  const [selectedWork, setSelectedWork] = useState<Work | null>(null);
  const [selectedPost, setSelectedPost] = useState<BlogPost | null>(null);

  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [adminViewOpen, setAdminViewOpen] = useState(false);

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

  const loadPublicContent = useCallback(async () => {
    const [dbWorks, dbPosts] = await Promise.all([
      fetchWorks().catch(() => [] as Work[]),
      fetchPublishedPosts().catch(() => [] as BlogPost[]),
    ]);

    if (dbWorks.length > 0) {
      setWorks(dbWorks);
    } else {
      const localW = getLocalWorks();
      setWorks(localW.length > 0 ? localW : SHOWCASE_WORKS);
    }

    if (dbPosts.length > 0) {
      setPosts(dbPosts);
    } else {
      const localP = getLocalPosts().filter((p) => p.published);
      setPosts(localP.length > 0 ? localP : SHOWCASE_POSTS);
    }
  }, []);

  useEffect(() => {
    void loadPublicContent();
  }, [loadPublicContent]);

  const featuredWork = useMemo(() => {
    return works.find((w) => w.featured) || works[0] || SHOWCASE_WORKS[0];
  }, [works]);

  const isAdminSessionActive = Boolean(user) || localAdminActive;

  const handleOpenAdmin = () => {
    if ((authReady && user) || localAdminActive) {
      setAdminViewOpen(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setLoginModalOpen(true);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#050507] text-[#F2EFE9] flex flex-col overflow-x-clip">
      {!introDone && <IntroCurtain onComplete={() => setIntroDone(true)} />}

      <ScrollProgressBar />
      <AmbientSpotlight />

      <Header
        isAdminOpen={adminViewOpen && isAdminSessionActive}
        onExitAdmin={() => setAdminViewOpen(false)}
        onOpenFeatured={() => setSelectedWork(featuredWork)}
      />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          {adminViewOpen && isAdminSessionActive ? (
            <motion.div
              key="admin-workspace"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.2 }}
            >
              <Suspense
                fallback={
                  <div className="min-h-[60vh] flex items-center justify-center gap-3 text-sm text-[#9C9A94]">
                    <Loader2 className="w-5 h-5 animate-spin text-[#9E1B24]" />
                    <span>Abrindo painel editorial...</span>
                  </div>
                }
              >
                <AdminPanel
                  user={user}
                  onDataMutated={loadPublicContent}
                  onClose={() => {
                    setAdminViewOpen(false);
                    setLocalAdminActive(false);
                    setLocalAdminSession(false);
                  }}
                />
              </Suspense>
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
                onExploreWorks={() =>
                  document.querySelector('#obras')?.scrollIntoView({ behavior: 'smooth' })
                }
                onOpenWorkDetail={(work) => setSelectedWork(work)}
              />

              <WorksSection
                works={works}
                loading={false}
                selectedWork={selectedWork}
                onSelectWork={setSelectedWork}
              />

              <AuthorBioSection />

              <BlogSection
                posts={posts}
                loading={false}
                selectedPost={selectedPost}
                onSelectPost={setSelectedPost}
              />

              <NewsletterSection />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <Footer
        onOpenAdmin={handleOpenAdmin}
        isAdminLoggedIn={isAdminSessionActive}
      />

      {!(adminViewOpen && isAdminSessionActive) && (
        <>
          <VirtualAssistantWidget works={works} />
          <FloatingSocialDock />
        </>
      )}

      <AdminLoginModal
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onFirebaseSuccess={() => {
          setLocalAdminActive(false);
          setLocalAdminSession(false);
          setLoginModalOpen(false);
          setAdminViewOpen(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onLocalFallbackSuccess={() => {
          setLocalAdminActive(true);
          setLocalAdminSession(true);
          setLoginModalOpen(false);
          setAdminViewOpen(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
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
