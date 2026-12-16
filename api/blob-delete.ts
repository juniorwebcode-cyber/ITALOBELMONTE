import { createVerify } from 'node:crypto';
import { del } from '@vercel/blob';

interface ReqLike {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
}

interface FirebaseJwtPayload {
  aud?: string;
  iss?: string;
  sub?: string;
  exp?: number;
  email?: string;
  email_verified?: boolean;
  firebase?: {
    sign_in_provider?: string;
  };
}

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const FIREBASE_PROJECT_ID =
  process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0614114031';

let cachedCerts: { map: Record<string, string>; expiresAt: number } | null = null;

function decodeBase64UrlToBuffer(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.map;
  }
  const resp = await fetch(FIREBASE_CERTS_URL);
  if (!resp.ok) throw new Error('Falha ao buscar chaves de autenticação.');
  const map = (await resp.json()) as Record<string, string>;
  cachedCerts = { map, expiresAt: now + 3600 * 1000 };
  return map;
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
  const parts = idToken.split('.');
  if (parts.length !== 3 || idToken.length > 8192) return false;

  try {
    const header = JSON.parse(decodeBase64UrlToBuffer(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(
      decodeBase64UrlToBuffer(parts[1]).toString('utf8')
    ) as FirebaseJwtPayload;

    if (header.alg !== 'RS256' || !header.kid) return false;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec
    ) {
      return false;
    }

    const certs = await getFirebasePublicCerts();
    const pem = certs[header.kid];
    if (!pem) return false;

    const verifier = createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    if (!verifier.verify(pem, decodeBase64UrlToBuffer(parts[2]))) return false;

    const email = (payload.email || '').trim().toLowerCase();
    const provider = payload.firebase?.sign_in_provider || '';
    return (
      (email === 'jonasweb2rj@gmail.com' && payload.email_verified === true) ||
      (email === 'admin@x.com' && provider === 'password')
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

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!blobToken) {
    res.status(200).json({ ok: true, skipped: true });
    return;
  }

  const authVal = req.headers.authorization;
  const authHeader = Array.isArray(authVal) ? authVal[0] : authVal;
  const authorized = await verifyAdminBearerToken(authHeader);
  if (!authorized) {
    res.status(401).json({ ok: false, error: 'Acesso não autorizado para remover arquivo.' });
    return;
  }

  let body: { url?: unknown } = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as { url?: unknown };
    } catch {
      body = {};
    }
  } else if (Buffer.isBuffer(req.body)) {
    try {
      body = JSON.parse(req.body.toString('utf8')) as { url?: unknown };
    } catch {
      body = {};
    }
  } else if (typeof req.body === 'object' && req.body !== null) {
    body = req.body as { url?: unknown };
  }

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
