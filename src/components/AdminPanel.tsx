import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { GoogleAuthProvider, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderUp,
  Loader2,
  LogOut,
  Mail,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { motion } from 'motion/react';
import { auth, firebaseProjectId } from '../lib/firebase';
import {
  createPost,
  createWork,
  deleteMediaAssetRecord,
  deleteNewsletterSubscriber,
  deletePost,
  deleteWork,
  fetchAllPostsAdmin,
  fetchMediaAssets,
  fetchNewsletterSubscribers,
  fetchWorks,
  formatFirestoreDate,
  importShowcaseCatalogToFirestore,
  slugify,
  updatePost,
  updateWork,
} from '../lib/dataService';
import { deleteFileFromStorage, uploadFileToStorage } from '../lib/storage';
import {
  createLocalPost,
  createLocalWork,
  deleteLocalPost,
  deleteLocalWork,
  getLocalPosts,
  getLocalWorks,
  setLocalAdminSession,
  updateLocalPost,
  updateLocalWork,
} from '../lib/localFallbackStore';
import {
  AdminTab,
  BlogPost,
  BlogPostInput,
  MediaAsset,
  NewsletterSubscriber,
  Work,
  WorkInput,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface AdminPanelProps {
  user: User | null;
  onDataMutated: () => Promise<void>;
  onClose: () => void;
}

const EMPTY_WORK: WorkInput = {
  title: '',
  subtitle: '',
  synopsis: '',
  coverUrl: '',
  externalLink: '',
  genre: 'Terror Psicológico',
  releaseYear: String(new Date().getFullYear()),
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
  const [activeTab, setActiveTab] = useState<AdminTab>('works');
  const [loadingData, setLoadingData] = useState(true);
  const [works, setWorks] = useState<Work[]>([]);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [assets, setAssets] = useState<MediaAsset[]>([]);

  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Work Form State
  const [editingWorkId, setEditingWorkId] = useState<string | null>(null);
  const [workForm, setWorkForm] = useState<WorkInput>(EMPTY_WORK);
  const [savingWork, setSavingWork] = useState(false);
  const [workUploadProgress, setWorkUploadProgress] = useState<number | null>(null);

  // Post Form State
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postForm, setPostForm] = useState<BlogPostInput>(EMPTY_POST);
  const [savingPost, setSavingPost] = useState(false);
  const [postUploadProgress, setPostUploadProgress] = useState<number | null>(null);

  // Newsletter filter
  const [subscriberSearch, setSubscriberSearch] = useState('');

  // Storage universal upload
  const [storageUploadProgress, setStorageUploadProgress] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const isCloudConnected = Boolean(user);

  const loadAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      if (!user) {
        setWorks(getLocalWorks());
        setPosts(getLocalPosts());
        setSubscribers([]);
        setAssets([]);
        return;
      }

      const [wList, pList, nList, mList] = await Promise.all([
        fetchWorks(),
        fetchAllPostsAdmin(),
        fetchNewsletterSubscribers(),
        fetchMediaAssets(),
      ]);
      setWorks(wList);
      setPosts(pList);
      setSubscribers(nList);
      setAssets(mList);
    } catch (error) {
      setStatusBanner({
        type: 'error',
        message:
          error instanceof Error && !error.message.startsWith('{')
            ? error.message
            : 'Não foi possível carregar os dados administrativos. Verifique as permissões da conta.',
      });
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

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
      notify('success', 'Conectado ao Firebase Nuvem com sucesso.');
    } catch {
      notify('error', 'Não foi possível conectar com Google agora.');
    }
  };

  const handleImportCatalog = async () => {
    if (!user) {
      notify('error', 'Ative a conexão Firebase Nuvem para importar ao Firestore.');
      return;
    }
    setSeeding(true);
    try {
      const res = await importShowcaseCatalogToFirestore();
      await Promise.all([loadAdminData(), onDataMutated()]);
      notify(
        'success',
        `Catálogo importado: ${res.worksCreated} obras e ${res.postsCreated} artigos salvos no Firestore.`
      );
    } catch {
      notify('error', 'Erro ao importar catálogo inicial para o Firestore.');
    } finally {
      setSeeding(false);
    }
  };

  // --- Storage Upload Helpers ---
  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Falha ao ler imagem do dispositivo.'));
      reader.readAsDataURL(file);
    });

  const handleCoverUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    target: 'work' | 'post'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!user) {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        if (target === 'work') {
          setWorkForm((prev) => ({ ...prev, coverUrl: dataUrl }));
        } else {
          setPostForm((prev) => ({ ...prev, coverUrl: dataUrl }));
        }
        notify('success', `Imagem "${file.name}" carregada localmente.`);
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Erro ao ler imagem.');
      }
      return;
    }

    try {
      if (target === 'work') setWorkUploadProgress(0);
      else setPostUploadProgress(0);

      const res = await uploadFileToStorage(
        file,
        target === 'work' ? 'covers' : 'posts',
        (pct) => {
          if (target === 'work') setWorkUploadProgress(pct);
          else setPostUploadProgress(pct);
        }
      );

      if (target === 'work') {
        setWorkForm((prev) => ({ ...prev, coverUrl: res.url }));
      } else {
        setPostForm((prev) => ({ ...prev, coverUrl: res.url }));
      }
      await loadAdminData();
      notify('success', `Imagem "${res.name}" enviada ao Firebase Storage.`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Falha no upload.';
      notify(
        'error',
        msg.includes('unauthorized') || msg.includes('storage')
          ? `Falha no Firebase Storage (${msg}). Verifique se o Storage está ativado no projeto ${firebaseProjectId}.`
          : msg
      );
    } finally {
      setWorkUploadProgress(null);
      setPostUploadProgress(null);
    }
  };

  const handleUniversalStorageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    e.target.value = '';

    if (!user) {
      notify('error', 'Conecte o Firebase Nuvem (Google ou E-mail/Senha ativo no Console) para enviar arquivos ao Storage.');
      return;
    }

    try {
      setStorageUploadProgress(0);
      const res = await uploadFileToStorage(file, 'uploads', (pct) =>
        setStorageUploadProgress(pct)
      );
      await loadAdminData();
      notify('success', `Arquivo "${res.name}" armazenado no Firebase Storage.`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Falha ao enviar arquivo.';
      notify('error', msg);
    } finally {
      setStorageUploadProgress(null);
    }
  };

  const handleDeleteAsset = async (asset: MediaAsset) => {
    try {
      await deleteFileFromStorage(asset.storagePath).catch(() => undefined);
      await deleteMediaAssetRecord(asset.id);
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

  // --- Works CRUD ---
  const handleSaveWork = async (e: FormEvent) => {
    e.preventDefault();
    if (!workForm.title.trim() || !workForm.synopsis.trim()) {
      notify('error', 'Título e sinopse são obrigatórios.');
      return;
    }

    setSavingWork(true);
    try {
      if (!user) {
        if (editingWorkId) {
          updateLocalWork(editingWorkId, workForm);
          notify('success', 'Obra atualizada neste navegador.');
        } else {
          createLocalWork(workForm);
          notify('success', 'Nova obra publicada neste navegador.');
        }
        setEditingWorkId(null);
        setWorkForm({ ...EMPTY_WORK, order: works.length + 1 });
        await Promise.all([loadAdminData(), onDataMutated()]);
        return;
      }

      if (editingWorkId) {
        await updateWork(editingWorkId, workForm);
        notify('success', 'Obra atualizada no Firestore.');
      } else {
        await createWork(workForm);
        notify('success', 'Nova obra publicada no Firestore.');
      }
      setEditingWorkId(null);
      setWorkForm({ ...EMPTY_WORK, order: works.length + 1 });
      await Promise.all([loadAdminData(), onDataMutated()]);
    } catch {
      notify('error', 'Erro ao salvar a obra.');
    } finally {
      setSavingWork(false);
    }
  };

  const handleEditWork = (w: Work) => {
    setEditingWorkId(w.id);
    setWorkForm({
      title: w.title,
      subtitle: w.subtitle,
      synopsis: w.synopsis,
      coverUrl: w.coverUrl,
      externalLink: w.externalLink,
      genre: w.genre,
      releaseYear: w.releaseYear,
      featured: w.featured,
      order: w.order,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteWork = async (id: string) => {
    try {
      if (!user) {
        deleteLocalWork(id);
        await Promise.all([loadAdminData(), onDataMutated()]);
        if (editingWorkId === id) {
          setEditingWorkId(null);
          setWorkForm(EMPTY_WORK);
        }
        notify('success', 'Obra removida.');
        return;
      }

      await deleteWork(id);
      await Promise.all([loadAdminData(), onDataMutated()]);
      if (editingWorkId === id) {
        setEditingWorkId(null);
        setWorkForm(EMPTY_WORK);
      }
      notify('success', 'Obra removida do Firestore.');
    } catch {
      notify('error', 'Erro ao excluir obra.');
    }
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
          notify('success', 'Artigo atualizado neste navegador.');
        } else {
          createLocalPost(prepared);
          notify('success', 'Artigo criado neste navegador.');
        }
        setEditingPostId(null);
        setPostForm(EMPTY_POST);
        await Promise.all([loadAdminData(), onDataMutated()]);
        return;
      }

      if (editingPostId) {
        await updatePost(editingPostId, prepared);
        notify('success', 'Artigo atualizado no Firestore.');
      } else {
        await createPost(prepared);
        notify('success', 'Artigo criado no Firestore.');
      }
      setEditingPostId(null);
      setPostForm(EMPTY_POST);
      await Promise.all([loadAdminData(), onDataMutated()]);
    } catch {
      notify('error', 'Erro ao salvar o artigo.');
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
      if (!user) {
        deleteLocalPost(id);
        await Promise.all([loadAdminData(), onDataMutated()]);
        if (editingPostId === id) {
          setEditingPostId(null);
          setPostForm(EMPTY_POST);
        }
        notify('success', 'Artigo excluído.');
        return;
      }

      await deletePost(id);
      await Promise.all([loadAdminData(), onDataMutated()]);
      if (editingPostId === id) {
        setEditingPostId(null);
        setPostForm(EMPTY_POST);
      }
      notify('success', 'Artigo excluído.');
    } catch {
      notify('error', 'Erro ao excluir artigo.');
    }
  };

  // --- Newsletter ---
  const filteredSubscribers = useMemo(() => {
    const q = subscriberSearch.trim().toLowerCase();
    if (!q) return subscribers;
    return subscribers.filter((s) => s.email.toLowerCase().includes(q));
  }, [subscribers, subscriberSearch]);

  const handleExportCsv = () => {
    const rows = [
      ['email', 'data_inscricao'],
      ...filteredSubscribers.map((s) => [
        `"${s.email.replace(/"/g, '""')}"`,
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

  const handleDeleteSubscriber = async (id: string) => {
    try {
      await deleteNewsletterSubscriber(id);
      setSubscribers((prev) => prev.filter((s) => s.id !== id));
      notify('success', 'Inscrito removido.');
    } catch {
      notify('error', 'Erro ao remover inscrito.');
    }
  };

  return (
    <div className="min-h-screen bg-[#050507] text-[#F2EFE9] py-10 px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Top Admin Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#1A1B22]">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#9E1B24]">Painel Editorial</p>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#F2EFE9]">
              Administração · Italo Belmonte
            </h1>
            <p className="mt-1 text-xs text-[#9C9A94]">
              Conectado como{' '}
              <span className="text-[#F2EFE9]">
                {user?.email || 'admin@x.com (Sessão Local)'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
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
                  <Sparkles className="w-3.5 h-3.5 text-[#9E1B24]" />
                )}
                <span>Publicar catálogo inicial no Firestore</span>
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

        {/* Cloud Sync Helper Banner when Firebase Email/Password is not yet enabled */}
        {!isCloudConnected && (
          <div className="rounded-2xl border border-[#2C2426] bg-[#0E0B0D] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#D6D3CD]">
            <div className="space-y-1">
              <p className="font-medium text-[#F2EFE9]">
                Painel ativo em modo local — sincronização em nuvem pendente
              </p>
              <p className="text-[#9C9A94]">
                Suas edições de obras e artigos estão funcionando aqui. Para salvar na nuvem (Firestore e Storage), conecte via Google ou ative{' '}
                <a
                  href={`https://console.firebase.google.com/project/${firebaseProjectId}/authentication/providers`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[#F2EFE9] hover:text-[#D4404A]"
                >
                  E-mail/Senha no Console Firebase
                </a>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleConnectGoogleCloud()}
              className="btn-crimson px-4 py-2 text-xs font-medium text-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Conectar Nuvem (Google)
            </button>
          </div>
        )}

        {/* Status Notification */}
        {statusBanner && (
          <div
            role="status"
            className={`flex items-center justify-between gap-4 px-5 py-3 rounded-2xl border text-xs sm:text-sm ${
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

        {/* Navigation Tabs */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-full bg-[#0B0C10] border border-[#1E2029]">
          {(
            [
              { id: 'works', label: `Obras (${works.length})`, icon: BookOpen },
              { id: 'posts', label: `Blog / Diário (${posts.length})`, icon: FileText },
              { id: 'newsletter', label: `Newsletter (${subscribers.length})`, icon: Mail },
              { id: 'storage', label: `Storage (${assets.length})`, icon: FolderUp },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'text-[#F2EFE9]' : 'text-[#9C9A94] hover:text-[#F2EFE9]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-tab-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-[#9E1B24] shadow-[0_4px_16px_rgba(158,27,36,0.5)]"
                  />
                )}
                <Icon className="relative z-10 w-3.5 h-3.5" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {loadingData ? (
          <div className="py-16 flex items-center justify-center gap-3 text-sm text-[#9C9A94]">
            <Loader2 className="w-5 h-5 animate-spin text-[#9E1B24]" />
            <span>Carregando registros do Firestore...</span>
          </div>
        ) : null}

        {/* TAB 1: WORKS CRUD */}
        {!loadingData && activeTab === 'works' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSaveWork}
              className="lg:col-span-5 rounded-2xl border border-[#1E2029] bg-[#0B0C10] p-6 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#1A1B22]">
                <h2 className="font-display text-2xl text-[#F2EFE9]">
                  {editingWorkId ? 'Editar Obra' : 'Nova Obra'}
                </h2>
                {editingWorkId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingWorkId(null);
                      setWorkForm(EMPTY_WORK);
                    }}
                    className="text-xs text-[#9C9A94] hover:text-[#F2EFE9] cursor-pointer"
                  >
                    Cancelar edição
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs text-[#B8B4AC] mb-1">Título *</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={workForm.title}
                  onChange={(e) => setWorkForm({ ...workForm, title: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm"
                  placeholder="Ex: A Casa dos Espelhos Frios"
                />
              </div>

              <div>
                <label className="block text-xs text-[#B8B4AC] mb-1">Subtítulo / Frase de efeito</label>
                <input
                  type="text"
                  maxLength={180}
                  value={workForm.subtitle}
                  onChange={(e) => setWorkForm({ ...workForm, subtitle: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm"
                  placeholder="Ex: Toda memória distorce o que você viu."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#B8B4AC] mb-1">Gênero</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={workForm.genre}
                    onChange={(e) => setWorkForm({ ...workForm, genre: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#B8B4AC] mb-1">Ano</label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={workForm.releaseYear}
                    onChange={(e) => setWorkForm({ ...workForm, releaseYear: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm font-mono-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#B8B4AC] mb-1">Sinopse *</label>
                <textarea
                  required
                  rows={4}
                  maxLength={2000}
                  value={workForm.synopsis}
                  onChange={(e) => setWorkForm({ ...workForm, synopsis: e.target.value })}
                  className="w-full p-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm leading-relaxed"
                  placeholder="Sinopse envolvente da obra..."
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-[#B8B4AC]">Capa (Upload via Firebase Storage)</label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#D4404A] hover:text-[#F2EFE9] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Enviar do dispositivo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleCoverUpload(e, 'work')}
                      className="sr-only"
                    />
                  </label>
                </div>

                {workUploadProgress !== null && (
                  <div className="mb-2">
                    <div className="h-1.5 w-full rounded-full bg-[#181920] overflow-hidden">
                      <div
                        className="h-full bg-[#9E1B24] transition-all"
                        style={{ width: `${workUploadProgress}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-[#9C9A94] font-mono-tabular">
                      Enviando para Storage: {workUploadProgress}%
                    </p>
                  </div>
                )}

                <input
                  type="text"
                  maxLength={1000}
                  value={workForm.coverUrl}
                  onChange={(e) => setWorkForm({ ...workForm, coverUrl: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-xs"
                  placeholder="URL da capa (preenchida automaticamente após upload)"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#B8B4AC] mb-1">Link externo</label>
                  <input
                    type="text"
                    maxLength={500}
                    value={workForm.externalLink}
                    onChange={(e) => setWorkForm({ ...workForm, externalLink: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-xs"
                    placeholder="https://amazon.com.br/..."
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#B8B4AC] mb-1">Ordem</label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={workForm.order}
                    onChange={(e) =>
                      setWorkForm({ ...workForm, order: Number(e.target.value) || 0 })
                    }
                    className="w-full h-10 px-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm font-mono-tabular"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[#D6D3CD] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={workForm.featured}
                  onChange={(e) => setWorkForm({ ...workForm, featured: e.target.checked })}
                  className="accent-[#9E1B24]"
                />
                <span>Destacar esta obra na capa principal (Hero)</span>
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

            <div className="lg:col-span-7 space-y-4">
              {works.length === 0 ? (
                <div className="rounded-2xl border border-[#1E2029] bg-[#0B0C10] p-10 text-center text-sm text-[#9C9A94]">
                  Nenhuma obra salva no Firestore ainda. Adicione ao lado ou clique em “Publicar catálogo inicial no Firestore”.
                </div>
              ) : (
                works.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-2xl border border-[#1E2029] bg-[#0B0C10] p-4 flex gap-4 items-start hover:border-[#2E3140] transition-colors"
                  >
                    <div className="w-20 aspect-[3/4] shrink-0 rounded-xl bg-[#050507] border border-[#1A1B22] overflow-hidden">
                      <ResilientImage
                        src={w.coverUrl}
                        alt={w.title}
                        fallbackTitle={w.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#9C9A94]">
                        <span className="font-mono-tabular">#{w.order}</span>
                        <span>·</span>
                        <span>{w.genre}</span>
                        <span>·</span>
                        <span className="font-mono-tabular">{w.releaseYear}</span>
                        {w.featured && (
                          <>
                            <span>·</span>
                            <span className="text-[#D4404A] font-medium">Destaque</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 font-display text-2xl text-[#F2EFE9] truncate">
                        {w.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#9C9A94] line-clamp-2">{w.synopsis}</p>

                      <div className="mt-4 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleEditWork(w)}
                          className="btn-obsidian inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs text-[#D6D3CD] hover:text-[#F2EFE9] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteWork(w.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#190D10] border border-[#3B1820] text-xs text-[#F87171] hover:bg-[#9E1B24] hover:text-white transition-colors cursor-pointer"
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

        {/* TAB 2: BLOG POSTS CRUD */}
        {!loadingData && activeTab === 'posts' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSavePost}
              className="lg:col-span-5 rounded-2xl border border-[#1E2029] bg-[#0B0C10] p-6 space-y-4"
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
                    className="text-xs text-[#9C9A94] hover:text-[#F2EFE9] cursor-pointer"
                  >
                    Cancelar edição
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs text-[#B8B4AC] mb-1">Título *</label>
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
                  className="w-full h-10 px-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#B8B4AC] mb-1">Data</label>
                  <input
                    type="date"
                    required
                    value={postForm.publishedAt}
                    onChange={(e) => setPostForm({ ...postForm, publishedAt: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-xs font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#B8B4AC] mb-1">Leitura</label>
                  <input
                    type="text"
                    required
                    maxLength={30}
                    value={postForm.readingTime}
                    onChange={(e) => setPostForm({ ...postForm, readingTime: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-xs"
                    placeholder="4 min"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#B8B4AC] mb-1">Resumo *</label>
                <textarea
                  required
                  rows={2}
                  maxLength={400}
                  value={postForm.excerpt}
                  onChange={(e) => setPostForm({ ...postForm, excerpt: e.target.value })}
                  className="w-full p-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-[#B8B4AC] mb-1">Conteúdo completo *</label>
                <textarea
                  required
                  rows={7}
                  maxLength={25000}
                  value={postForm.content}
                  onChange={(e) => setPostForm({ ...postForm, content: e.target.value })}
                  className="w-full p-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm leading-relaxed"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-[#B8B4AC]">Imagem de capa (Storage)</label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#D4404A] hover:text-[#F2EFE9] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Enviar imagem</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleCoverUpload(e, 'post')}
                      className="sr-only"
                    />
                  </label>
                </div>

                {postUploadProgress !== null && (
                  <div className="mb-2">
                    <div className="h-1.5 w-full rounded-full bg-[#181920] overflow-hidden">
                      <div
                        className="h-full bg-[#9E1B24] transition-all"
                        style={{ width: `${postUploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                <input
                  type="text"
                  maxLength={1000}
                  value={postForm.coverUrl}
                  onChange={(e) => setPostForm({ ...postForm, coverUrl: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-xl bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-xs"
                  placeholder="URL da imagem"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[#D6D3CD] cursor-pointer">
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
                <div className="rounded-2xl border border-[#1E2029] bg-[#0B0C10] p-10 text-center text-sm text-[#9C9A94]">
                  Nenhum artigo encontrado no Firestore.
                </div>
              ) : (
                posts.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-[#1E2029] bg-[#0B0C10] p-4 flex gap-4 items-start hover:border-[#2E3140] transition-colors"
                  >
                    <div className="w-28 aspect-[4/3] shrink-0 rounded-xl bg-[#050507] border border-[#1A1B22] overflow-hidden">
                      <ResilientImage
                        src={p.coverUrl}
                        alt={p.title}
                        fallbackTitle={p.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#9C9A94]">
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
                      <p className="mt-1 text-xs text-[#9C9A94] line-clamp-2">{p.excerpt}</p>

                      <div className="mt-4 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleEditPost(p)}
                          className="btn-obsidian inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs text-[#D6D3CD] hover:text-[#F2EFE9] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePost(p.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#190D10] border border-[#3B1820] text-xs text-[#F87171] hover:bg-[#9E1B24] hover:text-white transition-colors cursor-pointer"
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

        {/* TAB 3: NEWSLETTER SUBSCRIBERS */}
        {!loadingData && activeTab === 'newsletter' && (
          <div className="rounded-2xl border border-[#1E2029] bg-[#0B0C10] p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl text-[#F2EFE9]">
                  Inscritos na Newsletter
                </h2>
                <p className="text-xs text-[#9C9A94]">
                  Total de {subscribers.length} leitores cadastrados no Firestore.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="search"
                  value={subscriberSearch}
                  onChange={(e) => setSubscriberSearch(e.target.value)}
                  placeholder="Filtrar por e-mail..."
                  className="h-10 px-4 rounded-full bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-xs text-[#F2EFE9]"
                />
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={filteredSubscribers.length === 0}
                  className="btn-crimson inline-flex items-center gap-2 h-10 px-5 disabled:opacity-50 text-xs font-medium text-[#F2EFE9] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar CSV</span>
                </button>
              </div>
            </div>

            {filteredSubscribers.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#9C9A94]">
                Nenhum e-mail encontrado.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#1A1B22]">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#08090D] border-b border-[#1A1B22] text-[#9C9A94]">
                    <tr>
                      <th className="py-3 px-4 font-medium">E-mail</th>
                      <th className="py-3 px-4 font-medium">Data de Inscrição</th>
                      <th className="py-3 px-4 font-medium text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#15161D]">
                    {filteredSubscribers.map((sub) => (
                      <tr key={sub.id} className="hover:bg-[#101118]">
                        <td className="py-3 px-4 text-[#F2EFE9]">{sub.email}</td>
                        <td className="py-3 px-4 text-[#9C9A94] font-mono-tabular">
                          {formatFirestoreDate(sub.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDeleteSubscriber(sub.id)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#190D10] border border-[#3B1820] text-xs text-[#F87171] hover:bg-[#9E1B24] hover:text-white transition-colors cursor-pointer"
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
        )}

        {/* TAB 4: FIREBASE STORAGE FILE MANAGER */}
        {!loadingData && activeTab === 'storage' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#1E2029] bg-[#0B0C10] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div>
                <h2 className="font-display text-2xl text-[#F2EFE9]">
                  Biblioteca Firebase Storage
                </h2>
                <p className="mt-1 text-xs text-[#9C9A94] max-w-xl leading-relaxed">
                  Envie qualquer arquivo do seu dispositivo (imagens, PDFs, áudios, capas em alta resolução) diretamente para o bucket do Firebase Storage.
                </p>
                <a
                  href={`https://console.firebase.google.com/project/${firebaseProjectId}/storage`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-[11px] text-[#9C9A94] hover:text-[#F2EFE9] underline"
                >
                  <span>Gerenciar bucket no Console Firebase</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <label className="btn-crimson inline-flex items-center gap-2.5 px-6 py-3 text-xs font-medium text-[#F2EFE9] cursor-pointer shrink-0">
                <Upload className="w-4 h-4" />
                <span>Enviar arquivo do dispositivo</span>
                <input
                  type="file"
                  onChange={(e) => void handleUniversalStorageUpload(e)}
                  className="sr-only"
                />
              </label>
            </div>

            {storageUploadProgress !== null && (
              <div className="rounded-2xl border border-[#1E2029] bg-[#0B0C10] p-4">
                <div className="flex justify-between text-xs text-[#D6D3CD] mb-2">
                  <span>Enviando para Firebase Storage...</span>
                  <span className="font-mono-tabular">{storageUploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#181920] overflow-hidden">
                  <div
                    className="h-full bg-[#9E1B24] transition-all"
                    style={{ width: `${storageUploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {assets.length === 0 ? (
                <div className="col-span-full rounded-2xl border border-[#1E2029] bg-[#0B0C10] p-10 text-center text-sm text-[#9C9A94]">
                  Nenhum arquivo enviado ao Storage ainda.
                </div>
              ) : (
                assets.map((asset) => {
                  const isImage = asset.contentType.startsWith('image/');
                  return (
                    <div
                      key={asset.id}
                      className="rounded-2xl border border-[#1E2029] bg-[#0B0C10] p-4 flex flex-col justify-between gap-4 hover:border-[#2E3140] transition-colors"
                    >
                      <div>
                        {isImage ? (
                          <div className="aspect-[16/10] rounded-xl bg-[#050507] border border-[#1A1B22] overflow-hidden mb-3">
                            <ResilientImage
                              src={asset.url}
                              alt={asset.name}
                              fallbackTitle={asset.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="aspect-[16/10] rounded-xl bg-[#050507] border border-[#1A1B22] flex items-center justify-center mb-3 text-[#6D6B66]">
                            <FileText className="w-8 h-8" strokeWidth={1.25} />
                          </div>
                        )}
                        <p className="text-sm font-medium text-[#F2EFE9] truncate" title={asset.name}>
                          {asset.name}
                        </p>
                        <p className="mt-1 text-xs text-[#9C9A94] font-mono-tabular">
                          {formatBytes(asset.sizeBytes)} · {asset.contentType}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#161820] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyUrl(asset.id, asset.url)}
                          className="btn-obsidian inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs text-[#D6D3CD] hover:text-[#F2EFE9] cursor-pointer"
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
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#190D10] border border-[#3B1820] text-xs text-[#F87171] hover:bg-[#9E1B24] hover:text-white transition-colors cursor-pointer"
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
