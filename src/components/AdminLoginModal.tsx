import { FormEvent, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { AlertCircle, Loader2, Lock, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { auth } from '../lib/firebase';

interface AdminLoginModalProps {
  open: boolean;
  onClose: () => void;
  onFirebaseSuccess: () => void;
  onLocalFallbackSuccess: () => void;
}

export function AdminLoginModal({
  open,
  onClose,
  onFirebaseSuccess,
  onLocalFallbackSuccess,
}: AdminLoginModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password;

    if (!cleanEmail || !cleanPassword) {
      setErrorMsg('Preencha e-mail e senha para continuar.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    const isDefaultAdmin =
      cleanEmail === 'admin@x.com' && cleanPassword === 'admin4321';

    try {
      await signInWithEmailAndPassword(auth, cleanEmail, cleanPassword);
      onFirebaseSuccess();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';

      if (isDefaultAdmin && code === 'auth/operation-not-allowed') {
        onLocalFallbackSuccess();
      } else if (
        isDefaultAdmin &&
        (code === 'auth/user-not-found' || code === 'auth/invalid-credential')
      ) {
        try {
          await createUserWithEmailAndPassword(auth, cleanEmail, cleanPassword);
          onFirebaseSuccess();
        } catch (createErr: unknown) {
          const createCode = (createErr as { code?: string })?.code || '';
          if (createCode === 'auth/email-already-in-use') {
            setErrorMsg('E-mail ou senha incorretos.');
          } else {
            onLocalFallbackSuccess();
          }
        }
      } else if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setErrorMsg('E-mail ou senha incorretos.');
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg('Muitas tentativas seguidas. Aguarde alguns instantes.');
      } else if (isDefaultAdmin) {
        onLocalFallbackSuccess();
      } else {
        setErrorMsg('E-mail ou senha inválidos.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setErrorMsg('');
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      onFirebaseSuccess();
    } catch {
      setErrorMsg('Não foi possível concluir o login com Google. Tente com e-mail e senha.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="admin-login-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 backdrop-blur-sm p-4"
        >
          <motion.div
            key="admin-login-card"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-login-title"
            className="relative w-full max-w-md rounded-2xl border border-[#242632] bg-[#0B0C10] p-6 sm:p-8 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.95)]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Voltar para o site"
              className="btn-obsidian absolute top-4 right-4 w-9 h-9 flex items-center justify-center text-[#B5B2AA] hover:text-[#F2EFE9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-xs tracking-[0.2em] uppercase text-[#D4404A]">
              <Lock className="w-3.5 h-3.5" />
              <span>Rota Privada · /admin</span>
            </div>

            <h2
              id="admin-login-title"
              className="mt-2 font-display text-3xl font-semibold text-[#F2EFE9]"
            >
              Painel Editorial
            </h2>
            <p className="mt-2 text-xs text-[#B5B2AA] leading-relaxed">
              Acesso exclusivo para gerenciar obras, ficha dos livros, newsletter, PDF gratuito e identidade do site.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="admin-email" className="block text-xs text-[#D6D3CD] mb-1.5">
                  E-mail
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@x.com"
                  className="w-full h-11 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm text-[#F2EFE9] placeholder:text-[#7D7A72]"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-xs text-[#D6D3CD] mb-1.5">
                  Senha
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 px-3.5 rounded-[10px] bg-[#050507] border border-[#262832] focus:border-[#9E1B24] focus:outline-none text-sm text-[#F2EFE9] placeholder:text-[#7D7A72]"
                />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#1C0E10] border border-[#4D1B22] text-xs text-[#F5C2C7] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="btn-crimson w-full h-11 disabled:opacity-60 text-[#F2EFE9] text-sm font-medium tracking-wide cursor-pointer inline-flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Entrando...</span>
                  </>
                ) : (
                  <span>Entrar no Painel</span>
                )}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-widest text-[#84817A]">
              <div className="h-px flex-1 bg-[#1A1B22]" />
              <span>ou</span>
              <div className="h-px flex-1 bg-[#1A1B22]" />
            </div>

            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={loading || googleLoading}
              className="btn-obsidian w-full h-11 text-xs font-medium text-[#E5E2DC] hover:text-[#F2EFE9] cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {googleLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>Conectar com Google (Firebase Nuvem)</span>
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
