import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, storage } from './firebase';

export interface UploadResult {
  url: string;
  storagePath: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  usedFallback?: boolean;
}

function sanitizeFileName(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
  return clean || 'arquivo';
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Falha ao processar imagem do dispositivo.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Compresses an image File or Blob down below ~260KB JPEG so it safely fits in Firestore/localStorage fallback
 * even if Firebase Storage bucket is not yet activated in the Firebase Console.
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
      if (dataUrl.length <= 380000) {
        return dataUrl;
      }
    }
    return canvas.toDataURL('image/jpeg', 0.44);
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

export async function uploadFileToStorage(
  file: File | Blob,
  folder: 'covers' | 'posts' | 'settings' | 'uploads' = 'uploads',
  onProgress?: (percent: number) => void,
  explicitFileName?: string
): Promise<UploadResult> {
  const originalName =
    explicitFileName || (file instanceof File ? file.name : `imagem_${Date.now()}.jpg`);

  if (file.size > 15 * 1024 * 1024) {
    throw new Error('O arquivo excede o limite máximo de 15 MB.');
  }

  const timestamp = Date.now();
  const safeName = sanitizeFileName(originalName);
  const storagePath = `${folder}/${timestamp}_${safeName}`;
  const storageRef = ref(storage, storagePath);

  const downloadUrl = await new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type || 'image/jpeg',
    });

    // Timeout guard so mobile/CORS stalls fail fast cleanly instead of hanging forever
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
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress(pct);
        }
      },
      (error) => {
        window.clearTimeout(timeoutId);
        reject(error);
      },
      async () => {
        window.clearTimeout(timeoutId);
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });

  const payload: UploadResult = {
    name: originalName.slice(0, 200) || safeName,
    url: downloadUrl.slice(0, 1000),
    storagePath: storagePath.slice(0, 500),
    contentType: (file.type || 'image/jpeg').slice(0, 120),
    sizeBytes: Math.max(0, Math.round(file.size)),
  };

  try {
    await addDoc(collection(db, 'mediaAssets'), {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'mediaAssets');
  }

  return payload;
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
      // Fallback gracefully when Storage bucket is not activated or CORS blocks mobile upload
    }
  }

  onProgress?.(65);
  const compactDataUrl = await compressImageBlobForFallback(blob, folder === 'covers' ? 720 : 1200);
  onProgress?.(100);
  return {
    name: fileName,
    url: compactDataUrl,
    storagePath: `inline/${Date.now()}_${sanitizeFileName(fileName)}`,
    contentType: 'image/jpeg',
    sizeBytes: compactDataUrl.length,
    usedFallback: true,
  };
}

export async function deleteFileFromStorage(storagePath: string): Promise<void> {
  if (!storagePath || storagePath.startsWith('inline/')) return;
  const storageRef = ref(storage, storagePath);
  await deleteObject(storageRef);
}
