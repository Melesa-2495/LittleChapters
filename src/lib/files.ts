import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { LIMITS, type PrivateFileData, type UploadedFilePayload } from '../types/journal';

const memoryCache = new Map<string, PrivateFileData>();
const inflightRequests = new Map<string, Promise<PrivateFileData | null>>();

function makeFileId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `f_${Date.now()}_${rand}`;
}

function sanitizeFileName(name: string): string {
  const cleaned = name.trim().slice(0, LIMITS.FILE_NAME_MAX);
  return cleaned || 'attachment';
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

async function compressImageIfNeeded(
  file: File,
  maxDimension = 1280,
  quality = 0.82
): Promise<{ base64: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; sizeBytes: number }> {
  const supported = ['image/jpeg', 'image/png', 'image/webp'] as const;
  const fallbackMime: 'image/jpeg' | 'image/png' | 'image/webp' =
    supported.includes(file.type as (typeof supported)[number])
      ? (file.type as 'image/jpeg' | 'image/png' | 'image/webp')
      : 'image/jpeg';

  // Read original via Image element and draw onto canvas for reliable compression
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode the selected image file.'));
    el.src = dataUrl;
  });

  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    const scale = Math.min(maxDimension / width, maxDimension / height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image processor.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  // Use JPEG for crisp compact size; keep WebP if original was WebP and small
  const outMime: 'image/jpeg' | 'image/webp' = fallbackMime === 'image/webp' ? 'image/webp' : 'image/jpeg';
  let currentQuality = quality;
  let blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, outMime, currentQuality));

  while (blob && blob.size > 480 * 1024 && currentQuality > 0.5) {
    currentQuality -= 0.1;
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, outMime, currentQuality));
  }

  if (!blob) {
    throw new Error('Could not process image for upload.');
  }
  if (blob.size > LIMITS.MAX_FILE_BYTES) {
    throw new Error('Processed image exceeds the 2 MB limit. Please choose a smaller photo.');
  }

  const buffer = await blob.arrayBuffer();
  return {
    base64: arrayBufferToBase64(buffer),
    mimeType: outMime,
    sizeBytes: blob.size,
  };
}

export async function prepareFileForUpload(
  file: File,
  options: { allowPdf: boolean; maxImageDimension?: number }
): Promise<{
  fileId: string;
  fileName: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
  chunks: string[];
}> {
  const isImage = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
  const isPdf = file.type === 'application/pdf';

  if (!isImage && !(options.allowPdf && isPdf)) {
    throw new Error(
      options.allowPdf
        ? 'Please upload a PDF, JPG, PNG, or WebP file.'
        : 'Please upload a JPG, PNG, or WebP image.'
    );
  }

  let base64: string;
  let mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
  let sizeBytes: number;

  if (isImage) {
    const compressed = await compressImageIfNeeded(file, options.maxImageDimension ?? 1280);
    base64 = compressed.base64;
    mimeType = compressed.mimeType;
    sizeBytes = compressed.sizeBytes;
  } else {
    if (file.size > LIMITS.MAX_FILE_BYTES) {
      throw new Error('PDF files must be 2 MB or smaller on the free tier.');
    }
    if (file.size === 0) {
      throw new Error('The selected file appears to be empty.');
    }
    const buf = await file.arrayBuffer();
    base64 = arrayBufferToBase64(buf);
    mimeType = 'application/pdf';
    sizeBytes = file.size;
  }

  const chunks: string[] = [];
  for (let i = 0; i < base64.length; i += LIMITS.CHUNK_SIZE_CHARS) {
    chunks.push(base64.slice(i, i + LIMITS.CHUNK_SIZE_CHARS));
  }

  if (chunks.length === 0 || chunks.length > LIMITS.MAX_CHUNKS) {
    throw new Error('This file is too large to store on the free tier (max 2 MB).');
  }

  return {
    fileId: makeFileId(),
    fileName: sanitizeFileName(file.name),
    mimeType,
    sizeBytes,
    chunks,
  };
}

export function stageFileInBatch(
  batch: WriteBatch,
  userId: string,
  prepared: Awaited<ReturnType<typeof prepareFileForUpload>>
): UploadedFilePayload {
  const metaRef = doc(db, 'users', userId, 'files', prepared.fileId);
  batch.set(metaRef, {
    ownerId: userId,
    fileName: prepared.fileName,
    mimeType: prepared.mimeType,
    sizeBytes: Math.round(prepared.sizeBytes),
    totalChunks: prepared.chunks.length,
    createdAt: serverTimestamp(),
  });

  prepared.chunks.forEach((chunkData, index) => {
    const chunkRef = doc(db, 'users', userId, 'fileChunks', `${prepared.fileId}_${index}`);
    batch.set(chunkRef, {
      ownerId: userId,
      fileId: prepared.fileId,
      chunkIndex: index,
      data: chunkData,
      createdAt: serverTimestamp(),
    });
  });

  // Prime in-memory cache immediately after upload
  const blob = base64ToBlob(prepared.chunks.join(''), prepared.mimeType);
  const objectUrl = URL.createObjectURL(blob);
  memoryCache.set(`${userId}:${prepared.fileId}`, {
    fileId: prepared.fileId,
    fileName: prepared.fileName,
    mimeType: prepared.mimeType,
    sizeBytes: prepared.sizeBytes,
    objectUrl,
  });

  return {
    fileId: prepared.fileId,
    fileName: prepared.fileName,
    mimeType: prepared.mimeType,
    sizeBytes: Math.round(prepared.sizeBytes),
  };
}

export async function uploadPrivateFile(
  userId: string,
  file: File,
  options: { allowPdf: boolean; maxImageDimension?: number }
): Promise<UploadedFilePayload> {
  const prepared = await prepareFileForUpload(file, options);
  const batch = writeBatch(db);
  const payload = stageFileInBatch(batch, userId, prepared);
  try {
    await batch.commit();
    return payload;
  } catch (err) {
    memoryCache.delete(`${userId}:${prepared.fileId}`);
    handleFirestoreError(err, OperationType.WRITE, `users/${userId}/files/${prepared.fileId}`);
  }
}

export async function loadPrivateFile(userId: string, fileId: string): Promise<PrivateFileData | null> {
  if (!userId || !fileId) return null;
  const cacheKey = `${userId}:${fileId}`;
  const cached = memoryCache.get(cacheKey);
  if (cached) return cached;

  const existing = inflightRequests.get(cacheKey);
  if (existing) return existing;

  const promise = (async (): Promise<PrivateFileData | null> => {
    const metaPath = `users/${userId}/files/${fileId}`;
    try {
      const metaSnap = await getDoc(doc(db, 'users', userId, 'files', fileId));
      if (!metaSnap.exists()) return null;
      const meta = metaSnap.data() as {
        fileName: string;
        mimeType: string;
        sizeBytes: number;
        totalChunks: number;
      };

      const chunksQuery = query(
        collection(db, 'users', userId, 'fileChunks'),
        where('ownerId', '==', userId),
        where('fileId', '==', fileId)
      );
      const chunksSnap = await getDocs(chunksQuery);
      const ordered = chunksSnap.docs
        .map((d) => d.data() as { chunkIndex: number; data: string })
        .sort((a, b) => a.chunkIndex - b.chunkIndex);

      if (ordered.length === 0) return null;
      const fullBase64 = ordered.map((c) => c.data).join('');
      const blob = base64ToBlob(fullBase64, meta.mimeType);
      const objectUrl = URL.createObjectURL(blob);

      const result: PrivateFileData = {
        fileId,
        fileName: meta.fileName,
        mimeType: meta.mimeType,
        sizeBytes: meta.sizeBytes,
        objectUrl,
      };
      memoryCache.set(cacheKey, result);
      return result;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, metaPath);
    } finally {
      inflightRequests.delete(cacheKey);
    }
  })();

  inflightRequests.set(cacheKey, promise);
  return promise;
}

export async function deletePrivateFile(userId: string, fileId: string): Promise<void> {
  if (!userId || !fileId) return;
  const cacheKey = `${userId}:${fileId}`;
  const cached = memoryCache.get(cacheKey);
  if (cached) {
    URL.revokeObjectURL(cached.objectUrl);
    memoryCache.delete(cacheKey);
  }

  try {
    const chunksQuery = query(
      collection(db, 'users', userId, 'fileChunks'),
      where('ownerId', '==', userId),
      where('fileId', '==', fileId)
    );
    const chunksSnap = await getDocs(chunksQuery);
    const batch = writeBatch(db);
    chunksSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', userId, 'files', fileId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${userId}/files/${fileId}`);
  }
}

export function triggerFileDownload(file: PrivateFileData): void {
  const link = document.createElement('a');
  link.href = file.objectUrl;
  link.download = file.fileName || 'download';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function clearFileCache(): void {
  memoryCache.forEach((entry) => URL.revokeObjectURL(entry.objectUrl));
  memoryCache.clear();
  inflightRequests.clear();
}
