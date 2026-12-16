import { createVerify } from 'node:crypto';
import { put } from '@vercel/blob';
import {
  generateClientTokenFromReadWriteToken,
  handleUpload,
  type HandleUploadBody,
} from '@vercel/blob/client';

interface ReqLike {
  method?: string;
  url?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
}

interface DirectPutBody {
  action: 'direct-put';
  pathname?: string;
  contentType?: string;
  base64?: string;
}

interface FirebaseJwtPayload {
  aud?: string;
  iss?: string;
  sub?: string;
  exp?: number;
  iat?: number;
  email?: string;
  email_verified?: boolean;
  firebase?: {
    sign_in_provider?: string;
  };
}

const ALLOWED_CONTENT_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
];

const MAX_BLOB_BYTES = 50 * 1024 * 1024;
const MAX_DIRECT_BASE64_BYTES = 3_900_000;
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
  if (!resp.ok) {
    throw new Error('Não foi possível obter chaves públicas de autenticação.');
  }
  const map = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number.parseInt(maxAgeMatch[1], 10) : 3600;
  cachedCerts = {
    map,
    expiresAt: now + Math.max(60, maxAgeSec) * 1000,
  };
  return map;
}

async function verifyAdminBearerToken(authHeader: string | undefined): Promise<{
  ok: boolean;
  email?: string;
  error?: string;
}> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      error:
        'Sessão de administrador não autenticada na nuvem. Conecte sua conta Google ou clique em Sincronizar admin@x.com no topo do painel.',
    };
  }

  const idToken = authHeader.slice(7).trim();
  const parts = idToken.split('.');
  if (parts.length !== 3 || idToken.length > 8192) {
    return { ok: false, error: 'Token de autenticação inválido.' };
  }

  try {
    const header = JSON.parse(decodeBase64UrlToBuffer(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(
      decodeBase64UrlToBuffer(parts[1]).toString('utf8')
    ) as FirebaseJwtPayload;

    if (header.alg !== 'RS256' || !header.kid) {
      return { ok: false, error: 'Assinatura de token inválida.' };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec
    ) {
      return { ok: false, error: 'Sessão expirada ou projeto incompatível. Entre novamente.' };
    }

    let certs = await getFirebasePublicCerts();
    let pem = certs[header.kid];
    if (!pem) {
      cachedCerts = null;
      certs = await getFirebasePublicCerts();
      pem = certs[header.kid];
    }
    if (!pem) {
      return { ok: false, error: 'Chave de verificação do token não encontrada.' };
    }

    const verifier = createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signatureValid = verifier.verify(pem, decodeBase64UrlToBuffer(parts[2]));
    if (!signatureValid) {
      return { ok: false, error: 'Assinatura de sessão inválida.' };
    }

    const email = (payload.email || '').trim().toLowerCase();
    const provider = payload.firebase?.sign_in_provider || '';
    const extraAllowed = (process.env.ADMIN_ALLOWED_EMAILS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const isAllowed =
      (email === 'jonasweb2rj@gmail.com' && payload.email_verified === true) ||
      (email === 'admin@x.com' && provider === 'password') ||
      (Boolean(email) && extraAllowed.includes(email));

    if (!isAllowed) {
      return { ok: false, error: 'Permissão negada para realizar uploads neste projeto.' };
    }

    return { ok: true, email };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Falha ao validar sessão administrativa: ${err.message}`
          : 'Falha ao validar sessão administrativa no servidor.',
    };
  }
}

function isSafeBlobPathname(pathname: unknown): pathname is string {
  if (typeof pathname !== 'string') return false;
  const trimmed = pathname.trim();
  if (!trimmed || trimmed.length > 180) return false;
  if (trimmed.includes('..') || trimmed.startsWith('/')) return false;
  return /^(covers|posts|settings|uploads)\/[a-zA-Z0-9._-]+$/.test(trimmed);
}

async function readJsonBody(req: ReqLike): Promise<Record<string, unknown>> {
  const { body } = req;
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body);
      return typeof parsed === 'object' && parsed !== null ? parsed : {};
    } catch {
      return {};
    }
  }
  if (Buffer.isBuffer(body)) {
    try {
      const parsed = JSON.parse(body.toString('utf8'));
      return typeof parsed === 'object' && parsed !== null ? parsed : {};
    } catch {
      return {};
    }
  }
  if (typeof body === 'object' && body !== null) {
    return body as Record<string, unknown>;
  }

  const streamReq = req as unknown as {
    readable?: boolean;
    on?: (event: string, cb: (chunk?: unknown) => void) => void;
  };
  if (typeof streamReq.on === 'function' && streamReq.readable !== false) {
    try {
      const chunks: Buffer[] = [];
      let total = 0;
      await new Promise<void>((resolve, reject) => {
        streamReq.on?.('data', (chunk) => {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk || ''));
          total += buf.byteLength;
          if (total <= 5 * 1024 * 1024) {
            chunks.push(buf);
          }
        });
        streamReq.on?.('end', () => resolve());
        streamReq.on?.('error', (err) => reject(err));
      });
      const text = Buffer.concat(chunks).toString('utf8').trim();
      if (text) {
        const parsed = JSON.parse(text);
        return typeof parsed === 'object' && parsed !== null ? parsed : {};
      }
    } catch {
      return {};
    }
  }

  return {};
}

function getHeaderString(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | undefined {
  const val = headers[name] ?? headers[name.toLowerCase()];
  return Array.isArray(val) ? val[0] : val;
}

export default async function handler(req: ReqLike, res: ResLike) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!blobToken) {
    res.status(503).json({
      ok: false,
      code: 'MISSING_BLOB_TOKEN',
      error:
        'Vercel Blob não configurado: adicione a integração Blob na Vercel (Storage -> Create Database -> Blob) para gerar BLOB_READ_WRITE_TOKEN e faça Redeploy.',
    });
    return;
  }

  const rawBody = await readJsonBody(req);
  const authHeader = getHeaderString(req.headers, 'authorization');

  // Compact serverless fallback upload (<= 3.8 MB JSON base64)
  if (rawBody.action === 'direct-put') {
    const authCheck = await verifyAdminBearerToken(authHeader);
    if (!authCheck.ok) {
      res.status(401).json({ ok: false, code: 'UNAUTHORIZED', error: authCheck.error });
      return;
    }

    const directBody = rawBody as unknown as DirectPutBody;
    if (!isSafeBlobPathname(directBody.pathname)) {
      res.status(400).json({ ok: false, error: 'Caminho de arquivo inválido.' });
      return;
    }

    const contentType =
      typeof directBody.contentType === 'string' ? directBody.contentType.trim() : '';
    if (!ALLOWED_CONTENT_TYPES.includes(contentType)) {
      res.status(400).json({ ok: false, error: 'Tipo de arquivo não permitido.' });
      return;
    }

    if (typeof directBody.base64 !== 'string' || directBody.base64.length === 0) {
      res.status(400).json({ ok: false, error: 'Conteúdo do arquivo ausente.' });
      return;
    }

    if (directBody.base64.length > MAX_DIRECT_BASE64_BYTES) {
      res.status(413).json({
        ok: false,
        error: 'Arquivo excede o limite de envio direto; utilize envio direto ao Blob.',
      });
      return;
    }

    try {
      const buffer = Buffer.from(directBody.base64, 'base64');
      if (buffer.byteLength === 0 || buffer.byteLength > 3 * 1024 * 1024) {
        res.status(413).json({ ok: false, error: 'Tamanho de arquivo fora do limite direto.' });
        return;
      }

      const uploaded = await put(directBody.pathname, buffer, {
        access: 'public',
        addRandomSuffix: true,
        contentType,
        token: blobToken,
      });

      res.status(200).json({
        ok: true,
        url: uploaded.url,
        pathname: uploaded.pathname,
        contentType: uploaded.contentType,
        sizeBytes: buffer.byteLength,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Falha ao salvar arquivo no Vercel Blob.',
      });
    }
    return;
  }

  // Client token generation (compatible with both direct token request and @vercel/blob/client handleUpload)
  const body = rawBody as unknown as HandleUploadBody;
  if (body?.type === 'blob.generate-client-token') {
    const authCheck = await verifyAdminBearerToken(authHeader);
    if (!authCheck.ok) {
      res.status(401).json({ ok: false, code: 'UNAUTHORIZED', error: authCheck.error });
      return;
    }

    const pathname = body.payload?.pathname;
    if (!isSafeBlobPathname(pathname)) {
      res.status(400).json({ ok: false, error: 'Caminho de destino inválido para upload.' });
      return;
    }

    try {
      const clientToken = await generateClientTokenFromReadWriteToken({
        token: blobToken,
        pathname,
        allowedContentTypes: ALLOWED_CONTENT_TYPES,
        maximumSizeInBytes: MAX_BLOB_BYTES,
        addRandomSuffix: true,
        validUntil: Date.now() + 10 * 60 * 1000,
      });

      res.status(200).json({
        type: 'blob.generate-client-token',
        clientToken,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        code: 'BLOB_TOKEN_ERROR',
        error:
          err instanceof Error
            ? `Token do Vercel Blob inválido ou loja indisponível (${err.message}).`
            : 'Falha ao gerar token de envio do Vercel Blob.',
      });
    }
    return;
  }

  try {
    const jsonResponse = await handleUpload({
      token: blobToken,
      body,
      request: req as unknown as Request,
      onBeforeGenerateToken: async (pathname) => {
        const authCheck = await verifyAdminBearerToken(authHeader);
        if (!authCheck.ok) {
          throw new Error(authCheck.error || 'Acesso negado.');
        }
        if (!isSafeBlobPathname(pathname)) {
          throw new Error('Caminho de destino inválido para upload.');
        }
        return {
          allowedContentTypes: ALLOWED_CONTENT_TYPES,
          maximumSizeInBytes: MAX_BLOB_BYTES,
          addRandomSuffix: true,
        };
      },
    });

    res.status(200).json(jsonResponse);
  } catch (error) {
    res.status(400).json({
      ok: false,
      error: error instanceof Error ? error.message : 'Falha ao autorizar upload no Vercel Blob.',
    });
  }
}
