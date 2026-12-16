import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderUp,
  Loader2,
  LogOut,
  Mail,
  Menu,
  Pencil,
  Plus,
  Quote,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DEFAULT_SITE_SETTINGS } from '../data/showcaseDefaults';
import {
  clearTrafficEvents,
  createPost,
  createWork,
  deleteMediaAssetRecord,
  deleteNewsletterSubscriber,
  deletePost,
  deleteWork,
  deleteWorkWaitlistEntry,
  fetchAllPostsAdmin,
  fetchMediaAssets,
  fetchNewsletterSubscribers,
  fetchSiteSettings,
  fetchTrafficEvents,
  fetchWorks,
  fetchWorkWaitlist,
  formatFirestoreDate,
  formatWorkPrice,
  getPrimaryWorkPrice,
  importShowcaseCatalogToFirestore,
  saveSiteSettings,
  slugify,
  subscribeTrafficEvents,
  updatePost,
  updateWork,
} from '../lib/dataService';
import { auth, firebaseProjectId } from '../lib/firebase';
import {
  clearLocalTrafficEvents,
  createLocalPost,
  createLocalWork,
  deleteLocalMediaAsset,
  deleteLocalPost,
  deleteLocalWork,
  getLocalMediaAssets,
  getLocalNewsletterSubscribers,
  getLocalPosts,
  getLocalSiteSettings,
  getLocalTrafficEvents,
  getLocalWorks,
  getLocalWorkWaitlist,
  saveLocalPosts,
  saveLocalSiteSettings,
  saveLocalWorks,
  setLocalAdminSession,
  updateLocalPost,
  updateLocalWork,
} from '../lib/localFallbackStore';
import { deleteFileFromStorage, uploadFileToStorage } from '../lib/storage';
import {
  AdminTab,
  BlogPost,
  BlogPostInput,
  MediaAsset,
  NewsletterSubscriber,
  SiteSettings,
  TrafficEvent,
  Work,
  WorkFormatLink,
  WorkInput,
  WorkWaitlistEntry,
} from '../types';
import { AdminTrafficDashboard } from './AdminTrafficDashboard';
import { CoverCropUploader } from './CoverCropUploader';
import { ResilientImage } from './ResilientImage';

interface AdminPanelProps {
  user: User | null;
  onDataMutated: () => Promise<void>;
  onClose: () => void;
}

const EMPTY_WORK: WorkInput = {
  slug: '',
  title: '',
  subtitle: '',
  synopsis: '',
  samplePages: ['', '', ''],
  coverUrl: '',
  bannerUrl: '',
  externalLink: '',
  price: '',
  workType: 'livro',
  status: 'publicado',
  seriesName: '',
  seriesVolume: '',
  publicationDateLabel: String(new Date().getFullYear()),
  releaseYear: String(new Date().getFullYear()),
  languages: ['Português (BR)'],
  genres: ['Terror Psicológico'],
  genre: 'Terror Psicológico',
  formats: [{ format: 'E-book', retailer: 'Amazon Kindle', url: '', price: '' }],
  featured: false,
  order: 1,
};

const EMPTY_POST: BlogPostInput = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  coverUrl: '',
  publishedAt: new Date().toISOString().slice(0, 10),
  readingTime: '4 min',
  published: true,
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AdminPanel({ user, onDataMutated, onClose }: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [loadingData, setLoadingData] = useState(true);

  const [works, setWorks] = useState<Work[]>([]);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [waitlist, setWaitlist] = useState<WorkWaitlistEntry[]>([]);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [trafficEvents, setTrafficEvents] = useState<TrafficEvent[]>([]);
  const [refreshingTraffic, setRefreshingTraffic] = useState(false);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Work Form State
  const [editingWorkId, setEditingWorkId] = useState<string | null>(null);
  const [workForm, setWorkForm] = useState<WorkInput>(EMPTY_WORK);
  const [languagesInput, setLanguagesInput] = useState('Português (BR)');
  const [genresInput, setGenresInput] = useState('Terror Psicológico');
  const [savingWork, setSavingWork] = useState(false);

  // Post Form State
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postForm, setPostForm] = useState<BlogPostInput>(EMPTY_POST);
  const [savingPost, setSavingPost] = useState(false);

  // Settings Save
  const [savingSettings, setSavingSettings] = useState(false);
  const [pdfUploading, setPdfUploading] = useState(false);
  const [pdfUploadProgress, setPdfUploadProgress] = useState<number | null>(null);

  // Newsletter filter
  const [subscriberSearch, setSubscriberSearch] = useState('');

  // Storage universal upload
  const [storageUploadProgress, setStorageUploadProgress] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const isCloudConnected = Boolean(user);

  const extractReadableError = (error: unknown, fallback: string): string => {
    if (error instanceof Error) {
      if (error.message.startsWith('{')) {
        try {
          const parsed = JSON.parse(error.message) as { error?: string; path?: string };
          if (parsed.error?.includes('PERMISSION_DENIED') || parsed.error?.includes('permission-denied')) {
            return 'Permissão negada pelo Firestore. Verifique se você entrou com admin@x.com (E-mail/Senha ativado no Firebase Console) ou Google autorizado.';
          }
          if (parsed.error) return `${fallback} (${parsed.error})`;
        } catch {
          return fallback;
        }
      }
      return error.message || fallback;
    }
    return fallback;
  };

  const loadAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      if (!user) {
        setWorks(getLocalWorks());
        setPosts(getLocalPosts());
        setSubscribers(getLocalNewsletterSubscribers());
        setWaitlist(getLocalWorkWaitlist());
        setTrafficEvents(getLocalTrafficEvents());
        setSiteSettings(getLocalSiteSettings());
        setAssets(getLocalMediaAssets() as unknown as MediaAsset[]);
        return;
      }

      let [wList, pList, nList, wlList, mList, loadedSettings, trList] = await Promise.all([
        fetchWorks(),
        fetchAllPostsAdmin(),
        fetchNewsletterSubscribers(),
        fetchWorkWaitlist(),
        fetchMediaAssets().catch(() => [] as MediaAsset[]),
        fetchSiteSettings().catch(() => null),
        fetchTrafficEvents(500).catch(() => [] as TrafficEvent[]),
      ]);

      // First-time cloud initialization: automatically sync current/showcase catalog once to Firestore
      if (!loadedSettings && wList.length === 0 && pList.length === 0) {
        try {
          const localWorks = getLocalWorks();
          const localPosts = getLocalPosts();
          const localSettings = getLocalSiteSettings();
          await importShowcaseCatalogToFirestore(localWorks, localPosts, localSettings);
          [wList, pList, loadedSettings] = await Promise.all([
            fetchWorks(),
            fetchAllPostsAdmin(),
            fetchSiteSettings().catch(() => null),
          ]);
        } catch {
          // Ignore if permission check prevents seeding
        }
      }

      const localAssets = getLocalMediaAssets() as unknown as MediaAsset[];
      const mergedAssets = [
        ...mList,
        ...localAssets.filter((la) => !mList.some((ma) => ma.url === la.url)),
      ];

      setWorks(wList);
      setPosts(pList);
      setSubscribers(nList);
      setWaitlist(wlList);
      setAssets(mergedAssets);
      setTrafficEvents(trList);
      setSiteSettings(loadedSettings || getLocalSiteSettings());

      if (loadedSettings) saveLocalSiteSettings(loadedSettings);
      if (wList.length > 0 || loadedSettings) saveLocalWorks(wList);
      if (pList.length > 0 || loadedSettings) saveLocalPosts(pList);
    } catch (error) {
      setStatusBanner({
        type: 'error',
        message: extractReadableError(
          error,
          'Não foi possível carregar alguns dados. Verifique as permissões da conta.'
        ),
      });
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  useEffect(() => {
    if (!user) return;
    const unsubscribe = subscribeTrafficEvents(
      (events) => setTrafficEvents(events),
      () => undefined,
      500
    );
    return unsubscribe;
  }, [user]);

  const handleRefreshTraffic = async () => {
    setRefreshingTraffic(true);
    try {
      if (!user) {
        setTrafficEvents(getLocalTrafficEvents());
      } else {
        const list = await fetchTrafficEvents(500);
        setTrafficEvents(list);
      }
    } catch {
      notify('error', 'Não foi possível atualizar os dados de tráfego agora.');
    } finally {
      setRefreshingTraffic(false);
    }
  };

  const handleClearTrafficLogs = async () => {
    clearLocalTrafficEvents();
    if (user && trafficEvents.length > 0) {
      await clearTrafficEvents(trafficEvents.map((ev) => ev.id));
    }
    setTrafficEvents([]);
    notify('success', 'Registros de tráfego limpos com sucesso.');
  };

  const notify = (type: 'success' | 'error', message: string) => {
    setStatusBanner({ type, message });
  };

  const handleLogout = async () => {
    setLocalAdminSession(false);
    if (user) {
      await signOut(auth);
    }
    onClose();
  };

  const handleConnectGoogleCloud = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      notify('success', 'Conectado ao Firebase Nuvem com sucesso. Alterações agora sincronizam em tempo real.');
    } catch {
      notify('error', 'Não foi possível conectar com Google agora. Verifique se o domínio da Vercel está nos Domínios Autorizados do Firebase ou ative E-mail/Senha.');
    }
  };

  const handleReconnectAdminEmailCloud = async () => {
    try {
      try {
        await signInWithEmailAndPassword(auth, 'admin@x.com', 'admin4321');
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
          await createUserWithEmailAndPassword(auth, 'admin@x.com', 'admin4321');
        } else {
          throw err;
        }
      }
      notify('success', 'admin@x.com autenticado no Firebase Nuvem! Sincronizando alterações em tempo real.');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        notify(
          'error',
          'O provedor E-mail/Senha ainda está desativado no Firebase Console. Ative-o no link acima e tente novamente.'
        );
      } else {
        notify('error', 'Não foi possível autenticar admin@x.com na nuvem agora.');
      }
    }
  };

  const handleImportCatalog = async () => {
    if (!user) {
      notify('error', 'Conecte o Firebase Nuvem primeiro para importar para o Firestore.');
      return;
    }
    setSeeding(true);
    try {
      const res = await importShowcaseCatalogToFirestore(
        getLocalWorks(),
        getLocalPosts(),
        getLocalSiteSettings()
      );
      await Promise.all([loadAdminData(), onDataMutated()]);
      notify(
        'success',
        `Catálogo sincronizado no Firestore: ${res.worksCreated} obras e ${res.postsCreated} artigos salvos.`
      );
    } catch (err) {
      notify('error', extractReadableError(err, 'Erro ao importar catálogo inicial.'));
    } finally {
      setSeeding(false);
    }
  };

  // --- Works CRUD ---
  const handleSaveWork = async (e: FormEvent) => {
    e.preventDefault();
    if (!workForm.title.trim() || !workForm.synopsis.trim()) {
      notify('error', 'Título e sinopse são obrigatórios.');
      return;
    }

    const parsedLanguages = languagesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedGenres = genresInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: WorkInput = {
      ...workForm,
      slug: slugify(workForm.slug || workForm.title),
      languages: parsedLanguages.length > 0 ? parsedLanguages : ['Português (BR)'],
      genres: parsedGenres.length > 0 ? parsedGenres : ['Terror Psicológico'],
      genre: parsedGenres[0] || workForm.genre || 'Terror Psicológico',
      samplePages: (workForm.samplePages || []).filter((p) => p.trim().length > 0).slice(0, 5),
      formats: (workForm.formats || []).filter((f) => f.format.trim().length > 0),
    };

    setSavingWork(true);
    try {
      if (!user) {
        if (editingWorkId) {
          updateLocalWork(editingWorkId, payload);
          notify('success', 'Obra atualizada neste navegador (modo local).');
        } else {
          createLocalWork(payload);
          notify('success', 'Nova obra salva neste navegador (modo local).');
        }
      } else if (editingWorkId) {
        await updateWork(editingWorkId, payload);
        notify('success', 'Obra atualizada na nuvem — já visível no site em tempo real.');
      } else {
        await createWork(payload);
        notify('success', 'Nova obra publicada na nuvem — já visível no site em tempo real.');
      }

      setEditingWorkId(null);
      setWorkForm({ ...EMPTY_WORK, order: works.length + 1 });
      setLanguagesInput('Português (BR)');
      setGenresInput('Terror Psicológico');
      await Promise.all([loadAdminData(), onDataMutated()]);
    } catch (err) {
      notify('error', extractReadableError(err, 'Erro ao salvar a obra.'));
    } finally {
      setSavingWork(false);
    }
  };

  const handleEditWork = (w: Work) => {
    setEditingWorkId(w.id);
    setWorkForm({
      slug: w.slug,
      title: w.title,
      subtitle: w.subtitle,
      synopsis: w.synopsis,
      samplePages:
        w.samplePages && w.samplePages.length > 0 ? [...w.samplePages] : ['', '', ''],
      coverUrl: w.coverUrl,
      bannerUrl: w.bannerUrl || '',
      externalLink: w.externalLink,
      price: w.price || '',
      workType: w.workType || 'livro',
      status: w.status || 'publicado',
      seriesName: w.seriesName || '',
      seriesVolume: w.seriesVolume || '',
      publicationDateLabel: w.publicationDateLabel || w.releaseYear,
      releaseYear: w.releaseYear,
      languages: w.languages || ['Português (BR)'],
      genres: w.genres || [w.genre],
      genre: w.genre,
      formats:
        w.formats && w.formats.length > 0
          ? w.formats.map((f) => ({ ...f, price: f.price || '' }))
          : [{ format: 'E-book', retailer: '', url: w.externalLink || '', price: w.price || '' }],
      featured: w.featured,
      order: w.order,
    });
    setLanguagesInput((w.languages || ['Português (BR)']).join(', '));
    setGenresInput((w.genres || [w.genre]).join(', '));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteWork = async (id: string) => {
    try {
      if (!user) deleteLocalWork(id);
      else await deleteWork(id);
      await Promise.all([loadAdminData(), onDataMutated()]);
      if (editingWorkId === id) {
        setEditingWorkId(null);
        setWorkForm(EMPTY_WORK);
      }
      notify(
        'success',
        user
          ? 'Obra removida na nuvem — site atualizado em tempo real.'
          : 'Obra removida localmente.'
      );
    } catch (err) {
      notify('error', extractReadableError(err, 'Erro ao excluir obra.'));
    }
  };

  const updateFormatRow = (idx: number, patch: Partial<WorkFormatLink>) => {
    setWorkForm((prev) => ({
      ...prev,
      formats: prev.formats.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  // --- Posts CRUD ---
  const handleSavePost = async (e: FormEvent) => {
    e.preventDefault();
    if (!postForm.title.trim() || !postForm.content.trim()) {
      notify('error', 'Título e conteúdo do post são obrigatórios.');
      return;
    }

    setSavingPost(true);
    try {
      const prepared: BlogPostInput = {
        ...postForm,
        slug: slugify(postForm.slug || postForm.title),
      };

      if (!user) {
        if (editingPostId) {
          updateLocalPost(editingPostId, prepared);
          notify('success', 'Artigo atualizado neste navegador (modo local).');
        } else {
          createLocalPost(prepared);
          notify('success', 'Artigo criado neste navegador (modo local).');
        }
      } else if (editingPostId) {
        await updatePost(editingPostId, prepared);
        notify('success', 'Artigo atualizado na nuvem — já visível no site em tempo real.');
      } else {
        await createPost(prepared);
        notify('success', 'Artigo criado na nuvem — já visível no site em tempo real.');
      }

      setEditingPostId(null);
      setPostForm(EMPTY_POST);
      await Promise.all([loadAdminData(), onDataMutated()]);
    } catch (err) {
      notify('error', extractReadableError(err, 'Erro ao salvar o artigo.'));
    } finally {
      setSavingPost(false);
    }
  };

  const handleEditPost = (p: BlogPost) => {
    setEditingPostId(p.id);
    setPostForm({
      title: p.title,
      slug: p.slug,
      excerpt: p.excerpt,
      content: p.content,
      coverUrl: p.coverUrl,
      publishedAt: p.publishedAt,
      readingTime: p.readingTime,
      published: p.published,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeletePost = async (id: string) => {
    try {
      if (!user) deleteLocalPost(id);
      else await deletePost(id);
      await Promise.all([loadAdminData(), onDataMutated()]);
      if (editingPostId === id) {
        setEditingPostId(null);
        setPostForm(EMPTY_POST);
      }
      notify(
        'success',
        user
          ? 'Artigo excluído na nuvem — site atualizado em tempo real.'
          : 'Artigo excluído localmente.'
      );
    } catch (err) {
      notify('error', extractReadableError(err, 'Erro ao excluir artigo.'));
    }
  };

  // --- Site Settings CMS Save ---
  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      saveLocalSiteSettings(siteSettings);
      if (user) {
        await saveSiteSettings(siteSettings);
      }
      await onDataMutated();
      notify(
        'success',
        user
          ? 'Configurações visuais e CMS publicadas na nuvem em tempo real!'
          : 'Configurações salvas localmente neste navegador.'
      );
    } catch (err) {
      notify('error', extractReadableError(err, 'Erro ao salvar configurações do site.'));
    } finally {
      setSavingSettings(false);
    }
  };

  const updateLaunchBanner = (
    idx: number,
    patch: Partial<{ title: string; caption: string; imageUrl: string }>
  ) => {
    setSiteSettings((prev) => ({
      ...prev,
      launchBanners: prev.launchBanners.map((b, i) => (i === idx ? { ...b, ...patch } : b)),
    }));
  };

  const handlePdfUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPdfUploading(true);
    setPdfUploadProgress(5);
    try {
      const res = await uploadFileToStorage(file, 'uploads', (pct) => setPdfUploadProgress(pct));
      setSiteSettings((prev) => ({ ...prev, newsletterPdfUrl: res.url }));
      await loadAdminData();
      const savedNote =
        res.originalSizeBytes && res.sizeBytes < res.originalSizeBytes
          ? ` (comprimido de ${formatBytes(res.originalSizeBytes)} para ${formatBytes(res.sizeBytes)})`
          : ` (${formatBytes(res.sizeBytes)})`;
      notify(
        'success',
        `PDF "${res.name}" enviado para o Vercel Blob${savedNote}. Clique em Salvar para publicar no site.`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erro ao enviar PDF.');
    } finally {
      setPdfUploading(false);
      setPdfUploadProgress(null);
    }
  };

  // --- Storage Universal Upload ---
  const handleUniversalStorageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setStorageUploadProgress(5);
      const res = await uploadFileToStorage(file, 'uploads', (pct) =>
        setStorageUploadProgress(pct)
      );
      await loadAdminData();
      const savedNote =
        res.originalSizeBytes && res.sizeBytes < res.originalSizeBytes
          ? ` (otimizado para ${formatBytes(res.sizeBytes)})`
          : '';
      notify('success', `Arquivo "${res.name}" armazenado no Vercel Blob${savedNote}.`);
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Falha ao enviar arquivo.');
    } finally {
      setStorageUploadProgress(null);
    }
  };

  const handleDeleteAsset = async (asset: MediaAsset) => {
    try {
      await deleteFileFromStorage(asset.storagePath, asset.url).catch(() => undefined);
      deleteLocalMediaAsset(asset.id);
      deleteLocalMediaAsset(asset.url);
      if (user) {
        await deleteMediaAssetRecord(asset.id).catch(() => undefined);
      }
      setAssets((prev) => prev.filter((a) => a.id !== asset.id));
      notify('success', `Arquivo "${asset.name}" removido.`);
    } catch {
      notify('error', 'Não foi possível excluir o arquivo.');
    }
  };

  const handleCopyUrl = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      notify('error', 'Não foi possível copiar o link.');
    }
  };

  // --- Newsletter CSV & Delete ---
  const filteredSubscribers = useMemo(() => {
    const q = subscriberSearch.trim().toLowerCase();
    if (!q) return subscribers;
    return subscribers.filter((s) => s.email.toLowerCase().includes(q));
  }, [subscribers, subscriberSearch]);

  const handleExportCsv = () => {
    const rows = [
      ['email', 'status', 'data_inscricao'],
      ...filteredSubscribers.map((s) => [
        `"${s.email.replace(/"/g, '""')}"`,
        `"${s.status}"`,
        `"${formatFirestoreDate(s.createdAt)}"`,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `newsletter-italo-belmonte-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportWaitlistCsv = () => {
    const rows = [
      ['obra', 'email', 'data'],
      ...waitlist.map((w) => [
        `"${w.workTitle.replace(/"/g, '""')}"`,
        `"${w.email.replace(/"/g, '""')}"`,
        `"${formatFirestoreDate(w.createdAt)}"`,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `avisos-lancamento-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#050507] text-[#F2EFE9] py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Top Admin Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#1A1B22]">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#D4404A]">Painel Editorial</p>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#F2EFE9]">
              Administração · {siteSettings.brandName}
            </h1>
            <p className="mt-1 text-xs text-[#B5B2AA] flex flex-wrap items-center gap-2">
              <span>
                Conectado como{' '}
                <span className="text-[#F2EFE9]">
                  {user?.email || 'admin@x.com (Sessão Local)'}
                </span>
              </span>
              {isCloudConnected ? (
                <span className="px-2 py-0.5 rounded-[6px] bg-[#0F2418] border border-[#1E4A30] text-[#86EFAC] font-medium">
                  Nuvem Ativa · Tempo Real (Vercel)
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-[6px] bg-[#241A0F] border border-[#4A341A] text-[#FCD34D] font-medium">
                  Modo Local
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isCloudConnected && (works.length === 0 || posts.length === 0) && (
              <button
                type="button"
                onClick={handleImportCatalog}
                disabled={seeding}
                className="btn-obsidian inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#F2EFE9] cursor-pointer disabled:opacity-60"
              >
                {seeding ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#D4404A]" />
                )}
                <span>Importar catálogo base no Firestore</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="btn-obsidian inline-flex items-center gap-2 px-4 py-2 border-[#4D1B22] text-xs font-medium text-[#F2EFE9] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-[#F87171]" />
              <span>Sair</span>
            </button>
          </div>
        </div>

        {/* Cloud Sync Helper Banner */}
        {!isCloudConnected && (
          <div className="rounded-xl border border-[#4D2E1B] bg-[#140E09] px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs text-[#E5E2DC]">
            <div className="space-y-1">
              <p className="font-semibold text-[#FCD34D]">
                Modo local ativo — ative a sincronização na nuvem para refletir alterações online na Vercel
              </p>
              <p className="text-[#C8C4BC] leading-relaxed">
                Para que qualquer edição com <strong className="text-[#F2EFE9]">admin@x.com</strong> apareça em tempo real para todos os visitantes online, ative{' '}
                <a
                  href={`https://console.firebase.google.com/project/${firebaseProjectId}/authentication/providers`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[#F2EFE9] hover:text-[#D4404A]"
                >
                  E-mail/Senha no Firebase Console
                </a>{' '}
                e clique em “Sincronizar admin@x.com na Nuvem”, ou conecte com sua conta Google autorizada.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleReconnectAdminEmailCloud()}
                className="btn-crimson px-4 py-2 text-xs font-medium text-[#F2EFE9] whitespace-nowrap cursor-pointer"
              >
                Sincronizar admin@x.com na Nuvem
              </button>
              <button
                type="button"
                onClick={() => void handleConnectGoogleCloud()}
                className="btn-obsidian px-4 py-2 text-xs font-medium text-[#F2EFE9] whitespace-nowrap cursor-pointer"
              >
                Conectar Google
              </button>
            </div>
          </div>
        )}

        {statusBanner && (
          <div
            role="status"
            className={`flex items-center justify-between gap-4 px-5 py-3 rounded-xl border text-xs sm:text-sm ${
              statusBanner.type === 'success'
                ? 'bg-[#0D1912] border-[#1E3A2A] text-[#D1E7D8]'
                : 'bg-[#1C0E10] border-[#4D1B22] text-[#F5C2C7]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {statusBanner.type === 'success' ? (
                <Check className="w-4 h-4 text-[#4ADE80] shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0" />
              )}
              <span>{statusBanner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-xs underline opacity-80 hover:opacity-100 cursor-pointer"
            >
              Dispensar
            </button>
          </div>
        )}

        {/* Hamburger Navigation Menu */}
        {(() => {
          const adminNavItems = [
            { id: 'dashboard' as const, label: 'Dashboard & Tráfego Completo', icon: BarChart3 },
            { id: 'works' as const, label: `Obras, Ficha & Prévia (${works.length})`, icon: BookOpen },
            { id: 'launch' as const, label: 'Lançamento & Conteúdo Extra', icon: Compass },
            { id: 'posts' as const, label: `Diário / Blog (${posts.length})`, icon: FileText },
            {
              id: 'newsletter' as const,
              label: `Newsletter, Mensagem & Avisos (${subscribers.length + waitlist.length})`,
              icon: Mail,
            },
            { id: 'settings' as const, label: 'Identidade, Header, Carrossel & Autor', icon: Settings },
            { id: 'storage' as const, label: `Storage (${assets.length})`, icon: FolderUp },
          ];
          const currentTab = adminNavItems.find((t) => t.id === activeTab) || adminNavItems[0];
          const CurrentIcon = currentTab.icon;

          return (
            <div className="relative">
              <div className="flex items-center justify-between gap-4 p-2.5 sm:px-4 rounded-xl bg-[#0B0C10] border border-[#1E2029]">
                <button
                  type="button"
                  onClick={() => setAdminMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-3 px-3 py-2 rounded-[10px] bg-[#12131A] border border-[#262832] hover:border-[#9E1B24]/60 text-xs sm:text-sm font-medium text-[#F2EFE9] cursor-pointer transition-colors"
                  aria-expanded={adminMenuOpen}
                  aria-label="Abrir menu de seções do painel"
                >
                  {adminMenuOpen ? (
                    <X className="w-4 h-4 text-[#D4404A]" />
                  ) : (
                    <Menu className="w-4 h-4 text-[#D4404A]" />
                  )}
                  <span>Menu do Painel</span>
                </button>

                <div className="flex items-center gap-2 text-xs sm:text-sm text-[#D6D3CD] truncate">
                  <CurrentIcon className="w-4 h-4 text-[#D4404A] shrink-0" />
                  <span className="truncate font-medium text-[#F2EFE9]">{currentTab.label}</span>
                </div>
              </div>

              {adminMenuOpen && (
                <div className="mt-2 rounded-xl border border-[#262832] bg-[#0B0C10] p-2 shadow-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                  {adminNavItems.map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(tab.id);
                          setAdminMenuOpen(false);
                        }}
                        className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-[10px] text-left text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#9E1B24] text-[#F2EFE9]'
                            : 'text-[#C8C4BC] hover:text-[#F2EFE9] hover:bg-[#13141C]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {loadingData ? (
          <div className="py-16 flex items-center justify-center gap-3 text-sm text-[#B5B2AA]">
            <Loader2 className="w-5 h-5 animate-spin text-[#9E1B24]" />
            <span>Carregando dados...</span>
          </div>
        ) : null}

        {/* TAB 0: DASHBOARD DE TRÁFEGO COMPLETO */}
        {!loadingData && activeTab === 'dashboard' && (
          <AdminTrafficDashboard
            events={trafficEvents}
            works={works}
            posts={posts}
            subscribers={subscribers}
            waitlist={waitlist}
            isCloudConnected={isCloudConnected}
            refreshing={refreshingTraffic}
            onRefresh={() => void handleRefreshTraffic()}
            onClearLogs={handleClearTrafficLogs}
          />
        )}

        {/* TAB 1: WORKS & BOOK FACT SHEET CRUD */}
        {!loadingData && activeTab === 'works' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSaveWork}
              className="lg:col-span-6 rounded-xl border border-[#1E2029] bg-[#0B0C10] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#1A1B22]">
                <h2 className="font-display text-2xl text-[#F2EFE9]">
                  {editingWorkId ? 'Editar Obra & Ficha' : 'Nova Obra'}
                </h2>
                {editingWorkId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingWorkId(null);
                      setWorkForm(EMPTY_WORK);
                      setLanguagesInput('Português (BR)');
                      setGenresInput('Terror Psicológico');
                    }}
                    className="text-xs text-[#C8C4BC] hover:text-[#F2EFE9] cursor-pointer"
                  >
                    Cancelar edição
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">Tipo *</label>
                  <select
                    value={workForm.workType}
                    onChange={(e) =>
                      setWorkForm({
                        ...workForm,
                        workType: e.target.value === 'conto' ? 'conto' : 'livro',
                      })
                    }
                    className="w-full h-10 px-3 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                  >
                    <option value="livro">Livro / Romance</option>
                    <option value="conto">Conto</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">Status de Lançamento *</label>
                  <select
                    value={workForm.status}
                    onChange={(e) =>
                      setWorkForm({
                        ...workForm,
                        status:
                          e.target.value === 'em_breve' || e.target.value === 'pre_venda'
                            ? e.target.value
                            : 'publicado',
                      })
                    }
                    className="w-full h-10 px-3 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                  >
                    <option value="em_breve">Em breve (Capta e-mail)</option>
                    <option value="pre_venda">Pré-venda (Botão Reservar)</option>
                    <option value="publicado">Publicado (Botão Comprar)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#D6D3CD] mb-1">Título *</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={workForm.title}
                  onChange={(e) =>
                    setWorkForm({
                      ...workForm,
                      title: e.target.value,
                      slug: editingWorkId ? workForm.slug : slugify(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                  placeholder="Ex: Agonizante Victor"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">Slug da página (/obra/...)</label>
                  <input
                    type="text"
                    maxLength={160}
                    value={workForm.slug}
                    onChange={(e) => setWorkForm({ ...workForm, slug: slugify(e.target.value) })}
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs font-mono-tabular text-[#D6D3CD]"
                    placeholder="agonizante-victor"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">Ordem no catálogo</label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={workForm.order}
                    onChange={(e) =>
                      setWorkForm({ ...workForm, order: Number(e.target.value) || 0 })
                    }
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm font-mono-tabular text-[#F2EFE9]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#D6D3CD] mb-1">Subtítulo / Frase de efeito</label>
                <input
                  type="text"
                  maxLength={180}
                  value={workForm.subtitle}
                  onChange={(e) => setWorkForm({ ...workForm, subtitle: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                />
              </div>

              {/* Ficha do Livro: Série, Volume, Publicação, Idiomas, Gêneros */}
              <div className="pt-2 border-t border-[#181922] space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D4404A]">
                  Ficha do Livro &amp; Série
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-[#D6D3CD] mb-1">
                      Série (vazio = Obra solo)
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={workForm.seriesName}
                      onChange={(e) => setWorkForm({ ...workForm, seriesName: e.target.value })}
                      className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                      placeholder="Ex: Trilogia dos Espelhos"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#D6D3CD] mb-1">Volume</label>
                    <input
                      type="text"
                      maxLength={30}
                      value={workForm.seriesVolume}
                      onChange={(e) => setWorkForm({ ...workForm, seriesVolume: e.target.value })}
                      className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                      placeholder="1, 2, 3..."
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#D6D3CD] mb-1">
                      Publicação (mês e ano)
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={workForm.publicationDateLabel}
                      onChange={(e) =>
                        setWorkForm({ ...workForm, publicationDateLabel: e.target.value })
                      }
                      className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                      placeholder="Outubro de 2026"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#D6D3CD] mb-1">Ano resumido</label>
                    <input
                      type="text"
                      required
                      maxLength={20}
                      value={workForm.releaseYear}
                      onChange={(e) => setWorkForm({ ...workForm, releaseYear: e.target.value })}
                      className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs font-mono-tabular text-[#F2EFE9]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">
                    Idiomas / Traduções (separados por vírgula)
                  </label>
                  <input
                    type="text"
                    value={languagesInput}
                    onChange={(e) => setLanguagesInput(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                    placeholder="Português (BR), Inglês, Espanhol"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">
                    Gêneros (separados por vírgula)
                  </label>
                  <input
                    type="text"
                    value={genresInput}
                    onChange={(e) => setGenresInput(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                    placeholder="Terror Psicológico, Suspense, Distopia"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#D6D3CD] mb-1">Sinopse *</label>
                <textarea
                  required
                  rows={4}
                  maxLength={3000}
                  value={workForm.synopsis}
                  onChange={(e) => setWorkForm({ ...workForm, synopsis: e.target.value })}
                  className="w-full p-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                />
              </div>

              {/* Cover & Banner Uploaders with Crop */}
              <CoverCropUploader
                label="Capa da Obra *"
                value={workForm.coverUrl}
                onChange={(url) => setWorkForm((prev) => ({ ...prev, coverUrl: url }))}
                folder="covers"
                aspectRatio={3 / 4}
                aspectLabel="3:4"
                cloudActive={isCloudConnected}
              />

              <CoverCropUploader
                label="Banner de Fundo da Obra (Opcional · Hero/Página)"
                value={workForm.bannerUrl}
                onChange={(url) => setWorkForm((prev) => ({ ...prev, bannerUrl: url }))}
                folder="covers"
                aspectRatio={16 / 9}
                aspectLabel="16:9"
                cloudActive={isCloudConnected}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#D6D3CD] mb-1">
                    Link principal de Pré-venda / Compra
                  </label>
                  <input
                    type="text"
                    maxLength={500}
                    value={workForm.externalLink}
                    onChange={(e) => setWorkForm({ ...workForm, externalLink: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                    placeholder="https://amazon.com.br/..."
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">
                    Preço do produto (botão comprar)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={workForm.price || ''}
                    onChange={(e) => setWorkForm({ ...workForm, price: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs font-mono-tabular text-[#F2EFE9]"
                    placeholder="Ex: R$ 39,90"
                  />
                </div>
              </div>

              {/* Formatos & Onde Encontrar */}
              <div className="pt-2 border-t border-[#181922] space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#D4404A]">
                    Formatos, preços e onde encontrar
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setWorkForm((prev) => ({
                        ...prev,
                        formats: [
                          ...prev.formats,
                          { format: 'Impresso', retailer: '', url: '', price: '' },
                        ].slice(0, 8),
                      }))
                    }
                    className="btn-obsidian px-2.5 py-1 text-[11px] text-[#F2EFE9] cursor-pointer"
                  >
                    + Formato
                  </button>
                </div>

                {workForm.formats.map((fmt, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-lg bg-[#050507] border border-[#1E2029]"
                  >
                    <select
                      value={fmt.format}
                      onChange={(e) => updateFormatRow(idx, { format: e.target.value })}
                      className="sm:col-span-3 h-9 px-2 rounded bg-[#0B0C10] border border-[#262832] text-xs text-[#F2EFE9]"
                    >
                      <option value="E-book">E-book</option>
                      <option value="Impresso">Impresso</option>
                      <option value="Audiobook">Audiobook</option>
                      <option value="Impresso Internacional">Impresso Internacional</option>
                    </select>
                    <input
                      type="text"
                      value={fmt.retailer}
                      onChange={(e) => updateFormatRow(idx, { retailer: e.target.value })}
                      placeholder="Loja (ex: Amazon)"
                      className="sm:col-span-3 h-9 px-2.5 rounded bg-[#0B0C10] border border-[#262832] text-xs text-[#F2EFE9]"
                    />
                    <input
                      type="text"
                      maxLength={40}
                      value={fmt.price || ''}
                      onChange={(e) => updateFormatRow(idx, { price: e.target.value })}
                      placeholder="Preço (R$ 24,90)"
                      className="sm:col-span-2 h-9 px-2.5 rounded bg-[#0B0C10] border border-[#262832] text-xs font-mono-tabular text-[#F2EFE9]"
                    />
                    <input
                      type="text"
                      value={fmt.url}
                      onChange={(e) => updateFormatRow(idx, { url: e.target.value })}
                      placeholder="Link direto https://..."
                      className="sm:col-span-3 h-9 px-2.5 rounded bg-[#0B0C10] border border-[#262832] text-xs text-[#F2EFE9]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setWorkForm((prev) => ({
                          ...prev,
                          formats: prev.formats.filter((_, i) => i !== idx),
                        }))
                      }
                      className="sm:col-span-1 h-9 flex items-center justify-center text-[#F87171] cursor-pointer"
                      aria-label="Remover formato"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Unlimited Reading Sample Editor */}
              <div className="pt-2 border-t border-[#181922] space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#D4404A]">
                    Prévia de Leitura ({workForm.samplePages.length} páginas · sem limite)
                  </p>
                  {workForm.samplePages.length < 100 && (
                    <button
                      type="button"
                      onClick={() =>
                        setWorkForm((prev) => ({
                          ...prev,
                          samplePages: [...prev.samplePages, ''].slice(0, 100),
                        }))
                      }
                      className="btn-obsidian px-2.5 py-1 text-[11px] text-[#F2EFE9] cursor-pointer"
                    >
                      + Página
                    </button>
                  )}
                </div>

                {workForm.samplePages.map((pg, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#B5B2AA]">
                      <span>Página {idx + 1}</span>
                      {workForm.samplePages.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setWorkForm((prev) => ({
                              ...prev,
                              samplePages: prev.samplePages.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-[#F87171] cursor-pointer"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={3}
                      maxLength={4000}
                      value={pg}
                      onChange={(e) =>
                        setWorkForm((prev) => ({
                          ...prev,
                          samplePages: prev.samplePages.map((val, i) =>
                            i === idx ? e.target.value : val
                          ),
                        }))
                      }
                      placeholder={`Texto da página ${idx + 1} da amostra...`}
                      className="w-full p-2.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                    />
                  </div>
                ))}
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[#E5E2DC] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={workForm.featured}
                  onChange={(e) => setWorkForm({ ...workForm, featured: e.target.checked })}
                  className="accent-[#9E1B24]"
                />
                <span>Destacar como Lançamento no banner principal</span>
              </label>

              <button
                type="submit"
                disabled={savingWork}
                className="btn-crimson w-full h-11 disabled:opacity-60 text-[#F2EFE9] text-sm font-medium cursor-pointer inline-flex items-center justify-center gap-2"
              >
                {savingWork ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>{editingWorkId ? 'Salvar alterações' : 'Publicar obra'}</span>
              </button>
            </form>

            {/* Works List */}
            <div className="lg:col-span-6 space-y-4">
              {works.length === 0 ? (
                <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-10 text-center text-sm text-[#B5B2AA]">
                  Nenhuma obra cadastrada ainda.
                </div>
              ) : (
                works.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-4 flex gap-4 items-start"
                  >
                    <div className="w-20 aspect-[3/4] shrink-0 rounded-lg bg-[#050507] border border-[#1A1B22] overflow-hidden">
                      <ResilientImage
                        src={w.coverUrl}
                        alt={w.title}
                        fallbackTitle={w.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#B5B2AA]">
                        <span className="font-mono-tabular">#{w.order}</span>
                        <span>·</span>
                        <span>{w.workType === 'conto' ? 'Conto' : 'Livro'}</span>
                        <span>·</span>
                        <span className="text-[#F3A6AC]">{w.status}</span>
                        {getPrimaryWorkPrice(w) && (
                          <>
                            <span>·</span>
                            <span className="font-mono-tabular text-[#F2EFE9] font-medium">
                              {formatWorkPrice(getPrimaryWorkPrice(w))}
                            </span>
                          </>
                        )}
                        {w.featured && (
                          <>
                            <span>·</span>
                            <span className="text-[#4ADE80] font-medium">Lançamento</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 font-display text-2xl text-[#F2EFE9] truncate">
                        {w.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#B5B2AA] line-clamp-2">{w.synopsis}</p>

                      <div className="mt-3 flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleEditWork(w)}
                          className="btn-obsidian inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E5E2DC] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteWork(w.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#190D10] border border-[#3B1820] text-xs text-[#F87171] hover:bg-[#9E1B24] hover:text-white transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB: LAUNCH EXTRAS (UNIVERSO, PERSONAGENS & BANNERS) */}
        {!loadingData && activeTab === 'launch' && (
          <form
            onSubmit={handleSaveSettings}
            className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1A1B22]">
              <div>
                <h2 className="font-display text-3xl text-[#F2EFE9]">
                  Conteúdo Extra do Lançamento
                </h2>
                <p className="text-xs text-[#B5B2AA]">
                  Exibido logo após a prévia gratuita na página de Lançamento (/lancamento) e da obra em destaque.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="btn-crimson px-6 py-2.5 text-xs font-medium text-[#F2EFE9] cursor-pointer inline-flex items-center gap-2 shrink-0"
              >
                {savingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Salvar conteúdo do Lançamento</span>
              </button>
            </div>

            <div>
              <label className="block text-xs text-[#D6D3CD] mb-1">
                Título da seção extra
              </label>
              <input
                type="text"
                maxLength={140}
                value={siteSettings.launchSectionTitle}
                onChange={(e) =>
                  setSiteSettings({ ...siteSettings, launchSectionTitle: e.target.value })
                }
                placeholder="Universo & Bastidores de Agonizante Victor"
                className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
              />
            </div>

            {/* Up to 3 Launch Banners */}
            <div className="space-y-3 pt-2 border-t border-[#181922]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#D4404A]">
                  Banners Visuais do Lançamento ({siteSettings.launchBanners.length}/3)
                </p>
                {siteSettings.launchBanners.length < 3 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSiteSettings((prev) => ({
                        ...prev,
                        launchBanners: [
                          ...prev.launchBanners,
                          { title: '', caption: '', imageUrl: '' },
                        ].slice(0, 3),
                      }))
                    }
                    className="btn-obsidian px-3 py-1.5 text-xs text-[#F2EFE9] cursor-pointer"
                  >
                    + Banner
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {siteSettings.launchBanners.map((banner, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-[#050507] border border-[#1E2029] space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#D6D3CD]">
                        Banner #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSiteSettings((prev) => ({
                            ...prev,
                            launchBanners: prev.launchBanners.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-xs text-[#F87171] hover:underline cursor-pointer"
                      >
                        Remover
                      </button>
                    </div>

                    <CoverCropUploader
                      label="Imagem do Banner"
                      value={banner.imageUrl}
                      onChange={(url) => updateLaunchBanner(idx, { imageUrl: url })}
                      folder="settings"
                      aspectRatio={16 / 9}
                      aspectLabel="16:9"
                      cloudActive={isCloudConnected}
                    />

                    <div>
                      <label className="block text-[11px] text-[#B5B2AA] mb-1">Título</label>
                      <input
                        type="text"
                        maxLength={120}
                        value={banner.title}
                        onChange={(e) => updateLaunchBanner(idx, { title: e.target.value })}
                        placeholder="Ex: A Cidade Submersa"
                        className="w-full h-9 px-3 rounded-[8px] bg-[#0B0C10] border border-[#262832] text-xs text-[#F2EFE9]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#B5B2AA] mb-1">Legenda curta</label>
                      <textarea
                        rows={2}
                        maxLength={320}
                        value={banner.caption}
                        onChange={(e) => updateLaunchBanner(idx, { caption: e.target.value })}
                        placeholder="Descrição atmosférica da cena ou conceito..."
                        className="w-full p-2.5 rounded-[8px] bg-[#0B0C10] border border-[#262832] text-xs text-[#F2EFE9]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2 border-t border-[#181922]">
              <div>
                <label className="block text-xs text-[#D6D3CD] mb-1.5">
                  O Mundo Criado &amp; Atmosfera
                </label>
                <textarea
                  rows={6}
                  maxLength={5000}
                  value={siteSettings.launchWorldText}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, launchWorldText: e.target.value })
                  }
                  placeholder="Descreva os cenários, época e regras do mundo..."
                  className="w-full p-3 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#D6D3CD] mb-1.5">
                  Personagens Centrais
                </label>
                <textarea
                  rows={6}
                  maxLength={5000}
                  value={siteSettings.launchCharactersText}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, launchCharactersText: e.target.value })
                  }
                  placeholder="Apresente os personagens sem spoilers..."
                  className="w-full p-3 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#D6D3CD] mb-1.5">
                  Temas &amp; Curiosidades
                </label>
                <textarea
                  rows={6}
                  maxLength={5000}
                  value={siteSettings.launchCuriositiesText}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, launchCuriositiesText: e.target.value })
                  }
                  placeholder="Inspirações, pesquisa e curiosidades dos bastidores..."
                  className="w-full p-3 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                />
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: BLOG POSTS CRUD */}
        {!loadingData && activeTab === 'posts' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSavePost}
              className="lg:col-span-5 rounded-xl border border-[#1E2029] bg-[#0B0C10] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#1A1B22]">
                <h2 className="font-display text-2xl text-[#F2EFE9]">
                  {editingPostId ? 'Editar Artigo' : 'Novo Artigo'}
                </h2>
                {editingPostId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPostId(null);
                      setPostForm(EMPTY_POST);
                    }}
                    className="text-xs text-[#C8C4BC] hover:text-[#F2EFE9] cursor-pointer"
                  >
                    Cancelar edição
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs text-[#D6D3CD] mb-1">Título *</label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={postForm.title}
                  onChange={(e) =>
                    setPostForm({
                      ...postForm,
                      title: e.target.value,
                      slug: editingPostId ? postForm.slug : slugify(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">Data</label>
                  <input
                    type="date"
                    required
                    value={postForm.publishedAt}
                    onChange={(e) => setPostForm({ ...postForm, publishedAt: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs font-mono-tabular text-[#F2EFE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">Tempo de leitura</label>
                  <input
                    type="text"
                    required
                    maxLength={30}
                    value={postForm.readingTime}
                    onChange={(e) => setPostForm({ ...postForm, readingTime: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                    placeholder="4 min"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#D6D3CD] mb-1">Resumo *</label>
                <textarea
                  required
                  rows={2}
                  maxLength={400}
                  value={postForm.excerpt}
                  onChange={(e) => setPostForm({ ...postForm, excerpt: e.target.value })}
                  className="w-full p-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#D6D3CD] mb-1">Conteúdo completo *</label>
                <textarea
                  required
                  rows={7}
                  maxLength={25000}
                  value={postForm.content}
                  onChange={(e) => setPostForm({ ...postForm, content: e.target.value })}
                  className="w-full p-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                />
              </div>

              <CoverCropUploader
                label="Imagem do Artigo"
                value={postForm.coverUrl}
                onChange={(url) => setPostForm((prev) => ({ ...prev, coverUrl: url }))}
                folder="posts"
                aspectRatio={4 / 3}
                aspectLabel="4:3"
                cloudActive={isCloudConnected}
              />

              <label className="flex items-center gap-2.5 text-xs text-[#E5E2DC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={postForm.published}
                  onChange={(e) => setPostForm({ ...postForm, published: e.target.checked })}
                  className="accent-[#9E1B24]"
                />
                <span>Publicado (visível para leitores)</span>
              </label>

              <button
                type="submit"
                disabled={savingPost}
                className="btn-crimson w-full h-11 disabled:opacity-60 text-[#F2EFE9] text-sm font-medium cursor-pointer inline-flex items-center justify-center gap-2"
              >
                {savingPost ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>{editingPostId ? 'Salvar artigo' : 'Publicar artigo'}</span>
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {posts.length === 0 ? (
                <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-10 text-center text-sm text-[#B5B2AA]">
                  Nenhum artigo encontrado.
                </div>
              ) : (
                posts.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-4 flex gap-4 items-start"
                  >
                    <div className="w-28 aspect-[4/3] shrink-0 rounded-lg bg-[#050507] border border-[#1A1B22] overflow-hidden">
                      <ResilientImage
                        src={p.coverUrl}
                        alt={p.title}
                        fallbackTitle={p.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#B5B2AA]">
                        <span className="font-mono-tabular">{p.publishedAt}</span>
                        <span>·</span>
                        <span>{p.readingTime}</span>
                        <span>·</span>
                        <span className={p.published ? 'text-[#4ADE80]' : 'text-[#FBBF24]'}>
                          {p.published ? 'Publicado' : 'Rascunho'}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-2xl text-[#F2EFE9] truncate">
                        {p.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#B5B2AA] line-clamp-2">{p.excerpt}</p>

                      <div className="mt-3 flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleEditPost(p)}
                          className="btn-obsidian inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E5E2DC] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePost(p.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#190D10] border border-[#3B1820] text-xs text-[#F87171] hover:bg-[#9E1B24] hover:text-white transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 3: NEWSLETTER EMAIL COMPOSER + SUBSCRIBERS + WAITLIST */}
        {!loadingData && activeTab === 'newsletter' && (
          <div className="space-y-8">
            <form
              onSubmit={handleSaveSettings}
              className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-[#1A1B22]">
                <div>
                  <h2 className="font-display text-2xl text-[#F2EFE9]">
                    Mensagem de Boas-vindas &amp; Envio Automático por E-mail
                  </h2>
                  <p className="text-xs text-[#B5B2AA]">
                    Edite o assunto e o texto enviados para a caixa de entrada do leitor junto com o link do PDF gratuito.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="btn-crimson px-5 py-2.5 text-xs font-medium text-[#F2EFE9] cursor-pointer inline-flex items-center gap-2 shrink-0"
                >
                  {savingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Salvar mensagem e PDF</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">
                    Assunto do E-mail Enviado *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={180}
                    value={siteSettings.newsletterEmailSubject}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, newsletterEmailSubject: e.target.value })
                    }
                    placeholder="Bem-vindo à lista de Italo Belmonte — Seu PDF gratuito"
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">
                    Título do PDF Gratuito
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={siteSettings.newsletterPdfTitle}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, newsletterPdfTitle: e.target.value })
                    }
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#D6D3CD] mb-1">
                  Texto do E-mail (agradecimento + apresentação do PDF)
                </label>
                <textarea
                  rows={5}
                  maxLength={5000}
                  value={siteSettings.newsletterEmailBody}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, newsletterEmailBody: e.target.value })
                  }
                  placeholder="Obrigado por se inscrever! Abaixo você encontra o botão para baixar gratuitamente seu PDF exclusivo..."
                  className="w-full p-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                />
                <p className="mt-1.5 text-[11px] text-[#9A978F]">
                  O botão de download do PDF, o link de confirmação (Double Opt-In) e o descadastro são incluídos automaticamente no corpo do e-mail. Para disparo real na Vercel, adicione a variável{' '}
                  <code className="text-[#D6D3CD]">RESEND_API_KEY</code> nas Environment Variables do projeto.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="text-xs text-[#D6D3CD]">
                    Link do PDF de Contos Gratuitos (vazio = gera PDF automático do site)
                  </label>
                  <label className="btn-obsidian inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#F2EFE9] cursor-pointer">
                    {pdfUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 text-[#D4404A]" />
                    )}
                    <span>{pdfUploading ? 'Comprimindo e enviando...' : 'Subir PDF (Vercel Blob)'}</span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      disabled={pdfUploading}
                      onChange={(e) => void handlePdfUpload(e)}
                      className="sr-only"
                    />
                  </label>
                </div>
                {pdfUploadProgress !== null && (
                  <div className="rounded-lg border border-[#1E2029] bg-[#050507] p-2.5">
                    <div className="flex justify-between text-[11px] text-[#D6D3CD] mb-1.5">
                      <span>Comprimindo e enviando PDF para Vercel Blob...</span>
                      <span className="font-mono-tabular">{pdfUploadProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded bg-[#181920] overflow-hidden">
                      <div
                        className="h-full bg-[#9E1B24] transition-all"
                        style={{ width: `${pdfUploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
                <input
                  type="text"
                  value={siteSettings.newsletterPdfUrl}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, newsletterPdfUrl: e.target.value })
                  }
                  placeholder="https://... (opcional — preenchido automaticamente ao subir PDF)"
                  className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                />
                <p className="text-[11px] text-[#9A978F]">
                  O PDF é comprimido automaticamente antes de subir ao Vercel Blob Storage (até 50 MB).
                </p>
              </div>
            </form>

            <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl text-[#F2EFE9]">
                    Inscritos na Newsletter ({subscribers.length})
                  </h2>
                  <p className="text-xs text-[#B5B2AA]">
                    Acompanhamento de Double Opt-In e entregas de PDF gratuito.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="search"
                    value={subscriberSearch}
                    onChange={(e) => setSubscriberSearch(e.target.value)}
                    placeholder="Filtrar e-mail..."
                    className="h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                  />
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={filteredSubscribers.length === 0}
                    className="btn-crimson inline-flex items-center gap-2 h-10 px-4 disabled:opacity-50 text-xs font-medium text-[#F2EFE9] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exportar CSV</span>
                  </button>
                </div>
              </div>

              {filteredSubscribers.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#B5B2AA]">
                  Nenhum inscrito encontrado.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[#1A1B22]">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-[#08090D] border-b border-[#1A1B22] text-[#B5B2AA]">
                      <tr>
                        <th className="py-3 px-4 font-medium">E-mail</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium">Data</th>
                        <th className="py-3 px-4 font-medium text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#15161D]">
                      {filteredSubscribers.map((sub) => (
                        <tr key={sub.id}>
                          <td className="py-3 px-4 text-[#F2EFE9]">{sub.email}</td>
                          <td className="py-3 px-4">
                            <span
                              className={
                                sub.status === 'confirmado'
                                  ? 'text-[#4ADE80]'
                                  : sub.status === 'descadastrado'
                                  ? 'text-[#F87171]'
                                  : 'text-[#FBBF24]'
                              }
                            >
                              {sub.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#B5B2AA] font-mono-tabular">
                            {formatFirestoreDate(sub.createdAt)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                if (user) {
                                  void deleteNewsletterSubscriber(sub.id).then(() =>
                                    setSubscribers((prev) => prev.filter((s) => s.id !== sub.id))
                                  );
                                }
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-[8px] bg-[#190D10] border border-[#3B1820] text-xs text-[#F87171] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remover</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Per-Work Waitlist Alerts */}
            <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl text-[#F2EFE9]">
                    Avisos de Lançamento por Obra ({waitlist.length})
                  </h2>
                  <p className="text-xs text-[#B5B2AA]">
                    Leitores que clicaram em “Quero ser avisado do lançamento”.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportWaitlistCsv}
                  disabled={waitlist.length === 0}
                  className="btn-obsidian inline-flex items-center gap-2 h-10 px-4 disabled:opacity-50 text-xs font-medium text-[#F2EFE9] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar Lista</span>
                </button>
              </div>

              {waitlist.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#B5B2AA]">
                  Nenhum pedido de aviso registrado ainda.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[#1A1B22]">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-[#08090D] border-b border-[#1A1B22] text-[#B5B2AA]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Obra</th>
                        <th className="py-3 px-4 font-medium">E-mail</th>
                        <th className="py-3 px-4 font-medium">Data</th>
                        <th className="py-3 px-4 font-medium text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#15161D]">
                      {waitlist.map((wl) => (
                        <tr key={wl.id}>
                          <td className="py-3 px-4 text-[#F2EFE9] font-medium">{wl.workTitle}</td>
                          <td className="py-3 px-4 text-[#D6D3CD]">{wl.email}</td>
                          <td className="py-3 px-4 text-[#B5B2AA] font-mono-tabular">
                            {formatFirestoreDate(wl.createdAt)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                if (user) {
                                  void deleteWorkWaitlistEntry(wl.id).then(() =>
                                    setWaitlist((prev) => prev.filter((item) => item.id !== wl.id))
                                  );
                                }
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-[8px] bg-[#190D10] border border-[#3B1820] text-xs text-[#F87171] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remover</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: SITE IDENTITY, HEADER, INTRO, BACKGROUND, AUTHOR, NEWSLETTER PDF & SEO */}
        {!loadingData && activeTab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-6 sm:p-8 space-y-8"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1A1B22]">
              <div>
                <h2 className="font-display text-3xl text-[#F2EFE9]">
                  Identidade Visual &amp; Configurações do Site
                </h2>
                <p className="text-xs text-[#B5B2AA]">
                  Edite Header, Abertura, Imagem de Fundo, O Autor, Newsletter PDF e SEO.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="btn-crimson px-6 py-2.5 text-xs font-medium text-[#F2EFE9] cursor-pointer inline-flex items-center gap-2 shrink-0"
              >
                {savingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Salvar todas as configurações</span>
              </button>
            </div>

            {/* Section 1: Header & Brand */}
            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D4404A]">
                01. Cabeçalho (Header) &amp; Redes Sociais
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">Nome / Marca</label>
                  <input
                    type="text"
                    required
                    value={siteSettings.brandName}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, brandName: e.target.value })
                    }
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">Tagline</label>
                  <input
                    type="text"
                    value={siteSettings.tagline}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, tagline: e.target.value })
                    }
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">Preset de Alinhamento</label>
                  <select
                    value={siteSettings.headerAlignment}
                    onChange={(e) =>
                      setSiteSettings({
                        ...siteSettings,
                        headerAlignment: e.target.value as SiteSettings['headerAlignment'],
                      })
                    }
                    className="w-full h-10 px-3 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                  >
                    <option value="center">Centralizado (Recomendado)</option>
                    <option value="left">Esquerda / Tradicional</option>
                    <option value="split">Dividido</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">URL Oficial Instagram</label>
                  <input
                    type="text"
                    value={siteSettings.instagramUrl}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, instagramUrl: e.target.value })
                    }
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">URL Oficial Threads</label>
                  <input
                    type="text"
                    value={siteSettings.threadsUrl}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, threadsUrl: e.target.value })
                    }
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                  />
                </div>
              </div>

              <CoverCropUploader
                label="Logotipo no Header (Opcional)"
                value={siteSettings.logoUrl}
                onChange={(url) => setSiteSettings((prev) => ({ ...prev, logoUrl: url }))}
                folder="settings"
                aspectRatio={1}
                aspectLabel="1:1"
                cloudActive={isCloudConnected}
              />

              {/* Carrossel de Texto do Hero */}
              <div className="pt-4 border-t border-[#181922] grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">
                    Modo do Carrossel de Texto (Hero)
                  </label>
                  <select
                    value={siteSettings.heroTickerMode}
                    onChange={(e) =>
                      setSiteSettings({
                        ...siteSettings,
                        heroTickerMode: e.target.value === 'custom' ? 'custom' : 'genres',
                      })
                    }
                    className="w-full h-10 px-3 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                  >
                    <option value="genres">Puxar gêneros das obras automaticamente</option>
                    <option value="custom">Texto personalizado</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs text-[#D6D3CD] mb-1">
                    Itens personalizados do carrossel (separados por · ou | )
                  </label>
                  <input
                    type="text"
                    maxLength={400}
                    value={siteSettings.heroTickerText}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, heroTickerText: e.target.value })
                    }
                    placeholder="Terror Psicológico · Suspense · Drama Sombrio"
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Abertura (Intro) */}
            <div className="pt-6 border-t border-[#1A1B22] space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D4404A]">
                02. Abertura Animada (1ª Sessão)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                <label className="flex items-center gap-2.5 text-xs text-[#E5E2DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={siteSettings.introEnabled}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, introEnabled: e.target.checked })
                    }
                    className="accent-[#9E1B24]"
                  />
                  <span>Exibir abertura na primeira visita da sessão</span>
                </label>

                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">Estilo de Abertura</label>
                  <select
                    value={siteSettings.introMode}
                    onChange={(e) =>
                      setSiteSettings({
                        ...siteSettings,
                        introMode: e.target.value as SiteSettings['introMode'],
                      })
                    }
                    className="w-full h-10 px-3 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                  >
                    <option value="animation">Animação Letra por Letra</option>
                    <option value="photo">Foto Atmosférica + Texto</option>
                    <option value="minimal">Curta / Minimalista (2.4s)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">Texto da Abertura</label>
                  <input
                    type="text"
                    value={siteSettings.introQuote}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, introQuote: e.target.value })
                    }
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                  />
                </div>
              </div>

              <CoverCropUploader
                label="Foto de Fundo da Abertura (Modo Foto)"
                value={siteSettings.introImageUrl}
                onChange={(url) => setSiteSettings((prev) => ({ ...prev, introImageUrl: url }))}
                folder="settings"
                aspectRatio={16 / 9}
                aspectLabel="16:9"
                cloudActive={isCloudConnected}
              />
            </div>

            {/* Section 3: Fundo & Rolagem */}
            <div className="pt-6 border-t border-[#1A1B22] space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D4404A]">
                03. Fundo do Site, Seções &amp; Animação ao Rolar
              </h3>

              <label className="flex items-center gap-2.5 text-xs text-[#E5E2DC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={siteSettings.scrollMotionEnabled}
                  onChange={(e) =>
                    setSiteSettings({
                      ...siteSettings,
                      scrollMotionEnabled: e.target.checked,
                    })
                  }
                  className="accent-[#9E1B24]"
                />
                <span>Ativar movimento sutil ao rolar (estilo editorial fluido)</span>
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <CoverCropUploader
                  label="Imagem Vertical Longa de Fundo do Site (Opcional)"
                  value={siteSettings.backgroundImageUrl}
                  onChange={(url) =>
                    setSiteSettings((prev) => ({ ...prev, backgroundImageUrl: url }))
                  }
                  folder="settings"
                  aspectRatio={9 / 16}
                  aspectLabel="9:16"
                  cloudActive={isCloudConnected}
                />
                <CoverCropUploader
                  label="Banner Padrão do Lançamento (Hero)"
                  value={siteSettings.heroBannerUrl}
                  onChange={(url) => setSiteSettings((prev) => ({ ...prev, heroBannerUrl: url }))}
                  folder="settings"
                  aspectRatio={16 / 9}
                  aspectLabel="16:9"
                  cloudActive={isCloudConnected}
                />
                <CoverCropUploader
                  label="Imagem de Fundo — Seção Blog / Diário"
                  value={siteSettings.blogBannerUrl}
                  onChange={(url) => setSiteSettings((prev) => ({ ...prev, blogBannerUrl: url }))}
                  folder="settings"
                  aspectRatio={16 / 9}
                  aspectLabel="16:9"
                  cloudActive={isCloudConnected}
                />
                <CoverCropUploader
                  label="Imagem de Fundo — Seção Newsletter"
                  value={siteSettings.newsletterBannerUrl}
                  onChange={(url) =>
                    setSiteSettings((prev) => ({ ...prev, newsletterBannerUrl: url }))
                  }
                  folder="settings"
                  aspectRatio={16 / 9}
                  aspectLabel="16:9"
                  cloudActive={isCloudConnected}
                />
              </div>

              {/* Epígrafe & Banner Pré-Newsletter */}
              <div className="pt-4 border-t border-[#181922] space-y-4">
                <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D4404A]">
                  <Quote className="w-3.5 h-3.5" />
                  <span>Citação / Banner antes da Newsletter</span>
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs text-[#D6D3CD] mb-1">Frase / Epígrafe de Obra</label>
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={siteSettings.preNewsletterQuote}
                      onChange={(e) =>
                        setSiteSettings({ ...siteSettings, preNewsletterQuote: e.target.value })
                      }
                      className="w-full p-3 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#D6D3CD] mb-1">Crédito / Obra</label>
                    <input
                      type="text"
                      maxLength={140}
                      value={siteSettings.preNewsletterQuoteAuthor}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          preNewsletterQuoteAuthor: e.target.value,
                        })
                      }
                      placeholder="Agonizante Victor — Italo Belmonte"
                      className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                    />
                  </div>
                </div>
                <CoverCropUploader
                  label="Banner de Fundo da Citação Pré-Newsletter"
                  value={siteSettings.preNewsletterBannerUrl}
                  onChange={(url) =>
                    setSiteSettings((prev) => ({ ...prev, preNewsletterBannerUrl: url }))
                  }
                  folder="settings"
                  aspectRatio={16 / 9}
                  aspectLabel="16:9"
                  cloudActive={isCloudConnected}
                />
              </div>
            </div>

            {/* Section 4: O Autor */}
            <div className="pt-6 border-t border-[#1A1B22] space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D4404A]">
                04. Seção O Autor (Área Total)
              </h3>
              <CoverCropUploader
                label="Foto Oficial do Autor"
                value={siteSettings.authorPhotoUrl}
                onChange={(url) => setSiteSettings((prev) => ({ ...prev, authorPhotoUrl: url }))}
                folder="settings"
                aspectRatio={3 / 4}
                aspectLabel="3:4"
                cloudActive={isCloudConnected}
              />
              <div>
                <label className="block text-xs text-[#D6D3CD] mb-1">Frase Principal do Autor</label>
                <input
                  type="text"
                  value={siteSettings.authorHeadline}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, authorHeadline: e.target.value })
                  }
                  className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#D6D3CD] mb-1">Biografia Completa</label>
                <textarea
                  rows={5}
                  value={siteSettings.authorBio}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, authorBio: e.target.value })
                  }
                  className="w-full p-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                />
              </div>
            </div>

            {/* Section 5: Newsletter Name, Free PDF & Google Indexing */}
            <div className="pt-6 border-t border-[#1A1B22] space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D4404A]">
                05. Newsletter, Entrega de PDF Gratuito &amp; Indexação (SEO)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">Nome da Newsletter</label>
                  <input
                    type="text"
                    value={siteSettings.newsletterName}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, newsletterName: e.target.value })
                    }
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#D6D3CD] mb-1">Título do PDF Gratuito</label>
                  <input
                    type="text"
                    value={siteSettings.newsletterPdfTitle}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, newsletterPdfTitle: e.target.value })
                    }
                    className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#D6D3CD] mb-1">Descrição da Newsletter</label>
                <textarea
                  rows={2}
                  value={siteSettings.newsletterDescription}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, newsletterDescription: e.target.value })
                  }
                  className="w-full p-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-sm text-[#F2EFE9]"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs text-[#D6D3CD]">
                    Link do PDF de Contos Gratuitos (vazio = gera PDF automático do site)
                  </label>
                  <label className="btn-obsidian inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#F2EFE9] cursor-pointer">
                    {pdfUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 text-[#D4404A]" />
                    )}
                    <span>{pdfUploading ? 'Comprimindo e enviando...' : 'Subir PDF (Vercel Blob)'}</span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      disabled={pdfUploading}
                      onChange={(e) => void handlePdfUpload(e)}
                      className="sr-only"
                    />
                  </label>
                </div>
                {pdfUploadProgress !== null && (
                  <div className="rounded-lg border border-[#1E2029] bg-[#050507] p-2.5">
                    <div className="flex justify-between text-[11px] text-[#D6D3CD] mb-1.5">
                      <span>Comprimindo e enviando PDF para Vercel Blob...</span>
                      <span className="font-mono-tabular">{pdfUploadProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded bg-[#181920] overflow-hidden">
                      <div
                        className="h-full bg-[#9E1B24] transition-all"
                        style={{ width: `${pdfUploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
                <input
                  type="text"
                  value={siteSettings.newsletterPdfUrl}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, newsletterPdfUrl: e.target.value })
                  }
                  placeholder="https://... (opcional)"
                  className="w-full h-10 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#E5E2DC] cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={siteSettings.noindex}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, noindex: e.target.checked })
                  }
                  className="mt-0.5 accent-[#9E1B24]"
                />
                <span>
                  <strong>Manter site fora do Google (noindex)</strong> enquanto houver textos temporários ou revisão. Desmarque na entrega final para liberar indexação SEO.
                </span>
              </label>
            </div>

            <div className="pt-4 border-t border-[#1A1B22] flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="btn-crimson px-6 py-3 text-sm font-medium text-[#F2EFE9] cursor-pointer inline-flex items-center gap-2"
              >
                {savingSettings && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Salvar configurações</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 5: STORAGE (VERCEL BLOB) */}
        {!loadingData && activeTab === 'storage' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div>
                <h2 className="font-display text-2xl text-[#F2EFE9]">
                  Biblioteca Vercel Blob &amp; Arquivos
                </h2>
                <p className="mt-1 text-xs text-[#B5B2AA] max-w-xl leading-relaxed">
                  Envie PDFs de contos, capas em alta resolução e banners com compressão automática otimizada para a Vercel (até 50 MB).
                </p>
                <p className="mt-2 text-[11px] text-[#9A978F]">
                  No painel da Vercel: <strong className="text-[#D6D3CD]">Storage → Create Database → Blob</strong> para manter{' '}
                  <code className="text-[#D6D3CD]">BLOB_READ_WRITE_TOKEN</code> ativo online.
                </p>
              </div>

              <label className="btn-crimson inline-flex items-center gap-2.5 px-5 py-3 text-xs font-medium text-[#F2EFE9] cursor-pointer shrink-0">
                <Upload className="w-4 h-4" />
                <span>Enviar arquivo (PDF / Imagem)</span>
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={(e) => void handleUniversalStorageUpload(e)}
                  className="sr-only"
                />
              </label>
            </div>

            {storageUploadProgress !== null && (
              <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-4">
                <div className="flex justify-between text-xs text-[#D6D3CD] mb-2">
                  <span>Comprimindo e enviando para Vercel Blob...</span>
                  <span className="font-mono-tabular">{storageUploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full rounded bg-[#181920] overflow-hidden">
                  <div
                    className="h-full bg-[#9E1B24] transition-all"
                    style={{ width: `${storageUploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {assets.length === 0 ? (
                <div className="col-span-full rounded-xl border border-[#1E2029] bg-[#0B0C10] p-10 text-center text-sm text-[#B5B2AA]">
                  Nenhum arquivo listado no Storage ainda.
                </div>
              ) : (
                assets.map((asset) => {
                  const isImage = asset.contentType.startsWith('image/');
                  return (
                    <div
                      key={asset.id}
                      className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-4 flex flex-col justify-between gap-4"
                    >
                      <div>
                        {isImage ? (
                          <div className="aspect-[16/10] rounded-lg bg-[#050507] border border-[#1A1B22] overflow-hidden mb-3">
                            <ResilientImage
                              src={asset.url}
                              alt={asset.name}
                              fallbackTitle={asset.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="aspect-[16/10] rounded-lg bg-[#050507] border border-[#1A1B22] flex items-center justify-center mb-3 text-[#B5B2AA]">
                            <FileText className="w-8 h-8" strokeWidth={1.25} />
                          </div>
                        )}
                        <p className="text-sm font-medium text-[#F2EFE9] truncate" title={asset.name}>
                          {asset.name}
                        </p>
                        <p className="mt-1 text-xs text-[#B5B2AA] font-mono-tabular">
                          {formatBytes(asset.sizeBytes)} · {asset.contentType}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#161820] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyUrl(asset.id, asset.url)}
                          className="btn-obsidian inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#D6D3CD] cursor-pointer"
                        >
                          {copiedId === asset.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                              <span>Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copiar URL</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleDeleteAsset(asset)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-[#190D10] border border-[#3B1820] text-xs text-[#F87171] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
