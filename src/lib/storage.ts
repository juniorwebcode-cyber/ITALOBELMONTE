import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, storage } from './firebase';

export interface UploadResult {
  url: string;
  storagePath: string;
  name: string;
  contentType: string;
  sizeBytes: number;
}

function sanitizeFileName(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
  return clean || 'arquivo';
}

export async function uploadFileToStorage(
  file: File,
  folder: 'covers' | 'posts' | 'uploads' = 'uploads',
  onProgress?: (percent: number) => void
): Promise<UploadResult> {
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('O arquivo excede o limite máximo de 15 MB.');
  }

  const timestamp = Date.now();
  const safeName = sanitizeFileName(file.name);
  const storagePath = `${folder}/${timestamp}_${safeName}`;
  const storageRef = ref(storage, storagePath);

  const downloadUrl = await new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type || 'application/octet-stream',
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress(pct);
        }
      },
      (error) => {
        reject(error);
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });

  const payload = {
    name: file.name.slice(0, 200) || safeName,
    url: downloadUrl.slice(0, 1000),
    storagePath: storagePath.slice(0, 500),
    contentType: (file.type || 'application/octet-stream').slice(0, 120),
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

export async function deleteFileFromStorage(storagePath: string): Promise<void> {
  if (!storagePath) return;
  const storageRef = ref(storage, storagePath);
  await deleteObject(storageRef);
}
