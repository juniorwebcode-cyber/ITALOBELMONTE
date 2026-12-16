import { del } from '@vercel/blob';
import type { IncomingMessage } from 'node:http';
import firebaseConfig from '../firebase-applet-config.json';

interface ReqLike extends IncomingMessage {
  method?: string;
  body?: unknown;
  headers: IncomingMessage['headers'];
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
}

function isVercelBlobUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname.endsWith('.blob.vercel-storage.com') ||
        parsed.hostname.endsWith('.public.blob.vercel-storage.com'))
    );
  } catch {
    return false;
  }
}

async function verifyAdminBearerToken(authHeader: string | undefined): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 8192) return false;

  const webApiKey = process.env.FIREBASE_WEB_API_KEY || firebaseConfig.apiKey;
  if (!webApiKey) return false;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return false;
    const data = (await resp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const account = data.users?.[0];
    if (!account || account.disabled || !account.email) return false;
    const email = account.email.trim().toLowerCase();
    return (
      (email === 'jonasweb2rj@gmail.com' && account.emailVerified === true) ||
      email === 'admin@x.com'
    );
  } catch {
    return false;
  }
}

export default async function handler(req: ReqLike, res: ResLike) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (!blobToken) {
    res.status(200).json({ ok: true, skipped: true });
    return;
  }

  const authorized = await verifyAdminBearerToken(
    typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined
  );
  if (!authorized) {
    res.status(401).json({ ok: false, error: 'Acesso não autorizado para remover arquivo.' });
    return;
  }

  const body = (typeof req.body === 'object' && req.body !== null ? req.body : {}) as {
    url?: unknown;
  };

  if (!isVercelBlobUrl(body.url)) {
    res.status(400).json({ ok: false, error: 'URL Vercel Blob inválida.' });
    return;
  }

  try {
    await del(body.url.trim(), { token: blobToken });
    res.status(200).json({ ok: true });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Erro ao excluir arquivo no Vercel Blob.',
    });
  }
}
