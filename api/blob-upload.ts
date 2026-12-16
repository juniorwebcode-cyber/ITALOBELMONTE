import { put } from '@vercel/blob';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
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

interface DirectPutBody {
  action: 'direct-put';
  pathname?: string;
  contentType?: string;
  base64?: string;
}

const ALLOWED_CONTENT_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
];

const MAX_BLOB_BYTES = 50 * 1024 * 1024; // 50 MB (client-to-blob direct / multipart)
const MAX_DIRECT_BASE64_BYTES = 3_900_000; // Safely below Vercel's 4.5 MB serverless body limit

function isSafeBlobPathname(pathname: unknown): pathname is string {
  if (typeof pathname !== 'string') return false;
  const trimmed = pathname.trim();
  if (!trimmed || trimmed.length > 180) return false;
  if (trimmed.includes('..') || trimmed.startsWith('/')) return false;
  return /^(covers|posts|settings|uploads)\/[a-zA-Z0-9._-]+$/.test(trimmed);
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
        'Sessão de administrador não autenticada na nuvem. Conecte sua conta Google ou Sincronize admin@x.com no topo do painel.',
    };
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 8192) {
    return { ok: false, error: 'Token de autenticação inválido.' };
  }

  const webApiKey = process.env.FIREBASE_WEB_API_KEY || firebaseConfig.apiKey;
  if (!webApiKey) {
    return { ok: false, error: 'Configuração de verificação Firebase ausente no servidor.' };
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!resp.ok) {
      return { ok: false, error: 'Sessão expirada ou inválida. Entre novamente no painel.' };
    }

    const data = (await resp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const account = data.users?.[0];
    if (!account || account.disabled || !account.email) {
      return { ok: false, error: 'Conta administrativa não autorizada.' };
    }

    const email = account.email.trim().toLowerCase();
    const extraAllowed = (process.env.ADMIN_ALLOWED_EMAILS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const isAllowed =
      (email === 'jonasweb2rj@gmail.com' && account.emailVerified === true) ||
      email === 'admin@x.com' ||
      extraAllowed.includes(email);

    if (!isAllowed) {
      return { ok: false, error: 'Permissão negada para realizar uploads neste projeto.' };
    }

    return { ok: true, email };
  } catch {
    return { ok: false, error: 'Falha ao validar sessão administrativa no servidor.' };
  }
}

export default async function handler(req: ReqLike, res: ResLike) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (!blobToken) {
    res.status(503).json({
      ok: false,
      code: 'MISSING_BLOB_TOKEN',
      error:
        'Vercel Blob não configurado: adicione BLOB_READ_WRITE_TOKEN nas Environment Variables da Vercel (Storage -> Create Blob).',
    });
    return;
  }

  const rawBody = (typeof req.body === 'object' && req.body !== null ? req.body : {}) as Record<
    string,
    unknown
  >;

  // Compact serverless fallback upload (<= 3.8 MB)
  if (rawBody.action === 'direct-put') {
    const authCheck = await verifyAdminBearerToken(
      typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined
    );
    if (!authCheck.ok) {
      res.status(401).json({ ok: false, error: authCheck.error });
      return;
    }

    const directBody = rawBody as unknown as DirectPutBody;
    if (!isSafeBlobPathname(directBody.pathname)) {
      res.status(400).json({ ok: false, error: 'Caminho de arquivo inválido.' });
      return;
    }

    const contentType = typeof directBody.contentType === 'string' ? directBody.contentType.trim() : '';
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

  // Standard @vercel/blob/client token generation & completion protocol
  const body = rawBody as unknown as HandleUploadBody;
  if (body?.type === 'blob.generate-client-token') {
    const authCheck = await verifyAdminBearerToken(
      typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined
    );
    if (!authCheck.ok) {
      res.status(401).json({ ok: false, error: authCheck.error });
      return;
    }
  }

  try {
    const jsonResponse = await handleUpload({
      token: blobToken,
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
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
