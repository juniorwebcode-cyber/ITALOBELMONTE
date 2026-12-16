import { upload as uploadVercelBlobClient } from '@vercel/blob/client';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { PDFDocument } from 'pdf-lib';
import { auth, db, storage } from './firebase';
import { addLocalMediaAsset } from './localFallbackStore';

export interface UploadResult {
  url: string;
  storagePath: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  originalSizeBytes?: number;
  provider?: 'vercel-blob' | 'firebase-storage' | 'inline';
  usedFallback?: boolean;
}

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB via Vercel Blob client upload
const MAX_DIRECT_SERVER_BYTES = 2_700_000; // Base64 JSON stays safely under Vercel's 4.5 MB limit
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

function sanitizeFileName(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 110);
  return clean || 'arquivo';
}

function replaceFileExtension(fileName: string, newExt: string): string {
  const base = fileName.replace(/\.[^.]+$/, '');
  return `${base}${newExt}`;
}

function inferContentType(file: File | Blob, fileName: string): string {
  if (file.type && ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return file.type.toLowerCase();
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.avif')) return 'image/avif';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return file.type || 'application/octet-stream';
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Falha ao processar arquivo do dispositivo.'));
    reader.readAsDataURL(blob);
  });
}

async function blobToBase64(blob: Blob): Promise<string> {
  const dataUrl = await blobToDataUrl(blob);
  const commaIdx = dataUrl.indexOf(',');
  return commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
}

/**
 * Optimizes PDF object streams in-browser via pdf-lib before uploading to Vercel Blob,
 * keeping whichever version is smaller (and never breaking encrypted/complex PDFs).
 */
export async function compressPdfForVercel(
  file: File | Blob,
  fileName: string
): Promise<{ blob: Blob; fileName: string; contentType: string }> {
  const finalName = fileName.toLowerCase().endsWith('.pdf')
    ? fileName
    : `${fileName.replace(/\.[^.]+$/, '')}.pdf`;

  try {
    const bytes = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(bytes, {
      ignoreEncryption: true,
      updateMetadata: false,
    });
    const packedBytes = await pdfDoc.save({
      useObjectStreams: true,
      addDefaultPage: false,
      objectsPerTick: 60,
    });

    if (packedBytes.byteLength > 0 && packedBytes.byteLength < file.size) {
      const copy = new Uint8Array(packedBytes.byteLength);
      copy.set(packedBytes);
      return {
        blob: new File([copy], finalName, { type: 'application/pdf' }),
        fileName: finalName,
        contentType: 'application/pdf',
      };
    }
  } catch {
    // Some PDFs use custom streams or DRM encryption; keep original file untouched
  }

  return {
    blob: file,
    fileName: finalName,
    contentType: 'application/pdf',
  };
}

let cachedWebpSupport: boolean | null = null;
function supportsWebpCanvas(): boolean {
  if (cachedWebpSupport !== null) return cachedWebpSupport;
  try {
    const probe = document.createElement('canvas');
    cachedWebpSupport = probe.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    cachedWebpSupport = false;
  }
  return cachedWebpSupport;
}

/**
 * Compresses & resizes images to crisp editorial dimensions acceptable for Vercel Blob & fast loading.
 */
export async function compressImageForVercel(
  blob: Blob,
  fileName: string,
  folder: 'covers' | 'posts' | 'settings' | 'uploads',
  targetMaxBytes = 850_000
): Promise<{ blob: Blob; fileName: string; contentType: string }> {
  const detectedType = inferContentType(blob, fileName);

  // Preserve animated GIFs under 2.5 MB
  if (detectedType === 'image/gif' && blob.size <= 2_500_000) {
    return { blob, fileName, contentType: 'image/gif' };
  }

  const maxWidth = folder === 'covers' ? 960 : folder === 'settings' ? 1440 : 1200;
  const imgUrl = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Formato de imagem não suportado pelo navegador.'));
      el.src = imgUrl;
    });

    const scale = Math.min(1, maxWidth / Math.max(1, img.naturalWidth || img.width));
    const width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { blob, fileName, contentType: detectedType };
    }

    ctx.drawImage(img, 0, 0, width, height);

    const outputType = supportsWebpCanvas() ? 'image/webp' : 'image/jpeg';
    const outputExt = outputType === 'image/webp' ? '.webp' : '.jpg';
    const nextFileName = replaceFileExtension(fileName, outputExt);

    for (const quality of [0.86, 0.76, 0.64, 0.52]) {
      const encoded = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((result) => resolve(result), outputType, quality)
      );
      if (encoded && encoded.size <= targetMaxBytes) {
        if (blob.size <= targetMaxBytes && encoded.size >= blob.size) {
          return { blob, fileName, contentType: detectedType };
        }
        return {
          blob: encoded,
          fileName: nextFileName,
          contentType: outputType,
        };
      }
    }

    const fallbackEncoded = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((result) => resolve(result), outputType, 0.45)
    );
    if (fallbackEncoded && (fallbackEncoded.size < blob.size || blob.size > targetMaxBytes)) {
      return {
        blob: fallbackEncoded,
        fileName: nextFileName,
        contentType: outputType,
      };
    }

    return { blob, fileName, contentType: detectedType };
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

/**
 * Compresses an image down below ~260KB JPEG so it safely fits in Firestore/localStorage fallback
 * when offline or before cloud credentials are connected.
 */
export async function compressImageBlobForFallback(blob: Blob, maxWidth = 720): Promise<string> {
  const imgUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Formato de imagem não suportado pelo navegador.'));
      el.src = imgUrl;
    });

    const scale = Math.min(1, maxWidth / Math.max(1, img.width));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return blobToDataUrl(blob);
    }
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of [0.82, 0.68, 0.54]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= 360000) {
        return dataUrl;
      }
    }
    return canvas.toDataURL('image/jpeg', 0.42);
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

async function getAdminIdToken(): Promise<string> {
  if (!auth.currentUser) return '';
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return '';
  }
}

class BlobRouteError extends Error {
  code: string;
  status: number;
  constructor(message: string, code: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function uploadToVercelBlob(
  blob: Blob,
  folder: 'covers' | 'posts' | 'settings' | 'uploads',
  fileName: string,
  contentType: string,
  onProgress?: (percent: number) => void
): Promise<{ url: string; pathname: string; contentType: string }> {
  const idToken = await getAdminIdToken();
  const safeName = sanitizeFileName(fileName);
  const pathname = `${folder}/${Date.now()}_${safeName}`;

  if (!idToken) {
    throw new BlobRouteError(
      'Conecte sua conta na nuvem (Google ou Sincronizar admin@x.com no topo do painel) para enviar arquivos ao Vercel Blob.',
      'UNAUTHORIZED',
      401
    );
  }

  // First check endpoint health & token configuration cleanly via client upload
  try {
    const result = await uploadVercelBlobClient(pathname, blob, {
      access: 'public',
      handleUploadUrl: '/api/blob-upload',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
      multipart: blob.size > 3_500_000,
      contentType,
      onUploadProgress: (ev) => {
        if (onProgress && Number.isFinite(ev.percentage)) {
          onProgress(Math.min(96, Math.max(20, Math.round(ev.percentage))));
        }
      },
    });

    return {
      url: result.url,
      pathname: result.pathname,
      contentType: result.contentType || contentType,
    };
  } catch (clientErr) {
    const msg = clientErr instanceof Error ? clientErr.message : String(clientErr);

    // Detect missing BLOB_READ_WRITE_TOKEN or auth errors cleanly without masking them
    if (msg.includes('MISSING_BLOB_TOKEN') || msg.includes('BLOB_READ_WRITE_TOKEN')) {
      throw new BlobRouteError(
        'Configure o Vercel Blob no painel da Vercel (Storage -> Create Database -> Blob) para ativar BLOB_READ_WRITE_TOKEN.',
        'MISSING_BLOB_TOKEN',
        503
      );
    }

    if (msg.includes('401') || msg.includes('não autenticada') || msg.includes('autorizada')) {
      throw new BlobRouteError(msg, 'UNAUTHORIZED', 401);
    }

    if (msg.includes('404') || msg.includes('Not Found')) {
      throw new BlobRouteError('Rota /api/blob-upload indisponível neste preview local.', 'NOT_FOUND', 404);
    }

    // Compact server-side put fallback when file fits safely below Vercel's 4.5 MB limit
    if (blob.size <= MAX_DIRECT_SERVER_BYTES) {
      onProgress?.(55);
      const base64 = await blobToBase64(blob);
      const response = await fetch('/api/blob-upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          action: 'direct-put',
          pathname,
          contentType,
          base64,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        error?: string;
        url?: string;
        pathname?: string;
        contentType?: string;
      };

      if (!response.ok || !data.ok || !data.url) {
        if (response.status === 503 || data.code === 'MISSING_BLOB_TOKEN') {
          throw new BlobRouteError(
            data.error ||
              'Configure o Vercel Blob no painel da Vercel (Storage -> Create Database -> Blob).',
            'MISSING_BLOB_TOKEN',
            503
          );
        }
        if (response.status === 404) {
          throw new BlobRouteError('Rota /api/blob-upload indisponível neste ambiente.', 'NOT_FOUND', 404);
        }
        throw new BlobRouteError(
          data.error || 'Não foi possível concluir o envio para o Vercel Blob.',
          data.code || 'UPLOAD_ERROR',
          response.status || 500
        );
      }

      return {
        url: data.url,
        pathname: data.pathname || pathname,
        contentType: data.contentType || contentType,
      };
    }

    throw clientErr instanceof Error
      ? clientErr
      : new Error('Falha ao enviar arquivo para o Vercel Blob.');
  }
}

async function uploadToFirebaseStorageFallback(
  blob: Blob,
  folder: 'covers' | 'posts' | 'settings' | 'uploads',
  fileName: string,
  contentType: string,
  onProgress?: (percent: number) => void
): Promise<{ url: string; storagePath: string }> {
  const safeName = sanitizeFileName(fileName);
  const storagePath = `${folder}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);

  const downloadUrl = await new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, blob, { contentType });
    const timeoutId = window.setTimeout(() => {
      try {
        task.cancel();
      } catch {
        // ignore
      }
      reject(new Error('storage-timeout'));
    }, 10000);

    task.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => {
        window.clearTimeout(timeoutId);
        reject(error);
      },
      async () => {
        window.clearTimeout(timeoutId);
        try {
          resolve(await getDownloadURL(task.snapshot.ref));
        } catch (err) {
          reject(err);
        }
      }
    );
  });

  return { url: downloadUrl, storagePath };
}

async function recordUploadedAsset(payload: UploadResult): Promise<void> {
  addLocalMediaAsset({
    name: payload.name,
    url: payload.url,
    storagePath: payload.storagePath,
    contentType: payload.contentType,
    sizeBytes: payload.sizeBytes,
  });

  if (!auth.currentUser || payload.url.startsWith('data:')) return;

  try {
    await addDoc(collection(db, 'mediaAssets'), {
      name: payload.name.slice(0, 200),
      url: payload.url.slice(0, 1000),
      storagePath: payload.storagePath.slice(0, 500),
      contentType: payload.contentType.slice(0, 120),
      sizeBytes: Math.max(0, Math.round(payload.sizeBytes)),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking: never fail an already succeeded Vercel Blob upload due to metadata log
  }
}

export async function uploadFileToStorage(
  file: File | Blob,
  folder: 'covers' | 'posts' | 'settings' | 'uploads' = 'uploads',
  onProgress?: (percent: number) => void,
  explicitFileName?: string
): Promise<UploadResult> {
  const originalName =
    explicitFileName || (file instanceof File ? file.name : `arquivo_${Date.now()}`);
  const originalSize = file.size;

  if (originalSize > MAX_UPLOAD_BYTES) {
    throw new Error('O arquivo excede o limite máximo de 50 MB.');
  }

  const rawType = inferContentType(file, originalName);
  if (!ALLOWED_MIME_TYPES.has(rawType)) {
    throw new Error('Tipo não permitido. Envie PDF ou imagem (JPG, PNG, WebP, GIF, AVIF).');
  }

  onProgress?.(8);

  // Automatic compression & format normalization before upload
  const prepared =
    rawType === 'application/pdf'
      ? await compressPdfForVercel(file, originalName)
      : await compressImageForVercel(file, originalName, folder);

  onProgress?.(18);

  try {
    const blobRes = await uploadToVercelBlob(
      prepared.blob,
      folder,
      prepared.fileName,
      prepared.contentType,
      onProgress
    );

    const result: UploadResult = {
      name: prepared.fileName.slice(0, 200),
      url: blobRes.url.slice(0, 1000),
      storagePath: `vercel-blob:${blobRes.pathname}`.slice(0, 500),
      contentType: blobRes.contentType.slice(0, 120),
      sizeBytes: Math.max(0, Math.round(prepared.blob.size)),
      originalSizeBytes: originalSize,
      provider: 'vercel-blob',
    };

    await recordUploadedAsset(result);
    onProgress?.(100);
    return result;
  } catch (vercelErr) {
    // If running in local static Vite preview (no /api routes) with Firebase Storage active, try Firebase Storage
    const canTryFirebaseFallback =
      vercelErr instanceof BlobRouteError &&
      vercelErr.code === 'NOT_FOUND' &&
      Boolean(auth.currentUser);

    if (canTryFirebaseFallback) {
      const fbRes = await uploadToFirebaseStorageFallback(
        prepared.blob,
        folder,
        prepared.fileName,
        prepared.contentType,
        onProgress
      );
      const result: UploadResult = {
        name: prepared.fileName.slice(0, 200),
        url: fbRes.url.slice(0, 1000),
        storagePath: fbRes.storagePath.slice(0, 500),
        contentType: prepared.contentType.slice(0, 120),
        sizeBytes: Math.max(0, Math.round(prepared.blob.size)),
        originalSizeBytes: originalSize,
        provider: 'firebase-storage',
      };
      await recordUploadedAsset(result);
      onProgress?.(100);
      return result;
    }

    throw vercelErr;
  }
}

export async function uploadImageWithResilience(
  blob: Blob,
  folder: 'covers' | 'posts' | 'settings' | 'uploads',
  fileName: string,
  cloudActive: boolean,
  onProgress?: (percent: number) => void
): Promise<UploadResult> {
  if (cloudActive) {
    try {
      return await uploadFileToStorage(blob, folder, onProgress, fileName);
    } catch {
      // Fallback gracefully when BLOB_READ_WRITE_TOKEN isn't connected yet or preview lacks /api
    }
  }

  onProgress?.(65);
  const compactDataUrl = await compressImageBlobForFallback(
    blob,
    folder === 'covers' ? 720 : 1200
  );
  onProgress?.(100);
  return {
    name: fileName,
    url: compactDataUrl,
    storagePath: `inline/${Date.now()}_${sanitizeFileName(fileName)}`,
    contentType: 'image/jpeg',
    sizeBytes: compactDataUrl.length,
    provider: 'inline',
    usedFallback: true,
  };
}

export async function deleteFileFromStorage(storagePath: string, url?: string): Promise<void> {
  if (!storagePath || storagePath.startsWith('inline/')) return;

  if (
    storagePath.startsWith('vercel-blob:') ||
    (url && url.includes('.blob.vercel-storage.com'))
  ) {
    if (!url) return;
    const idToken = await getAdminIdToken();
    if (!idToken) return;
    await fetch('/api/blob-delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ url }),
    });
    return;
  }

  const storageRef = ref(storage, storagePath);
  await deleteObject(storageRef);
}
