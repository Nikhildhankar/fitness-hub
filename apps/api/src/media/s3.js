import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../config/env.js';
import { logger } from '../logger/logger.js';

export const s3Client = new S3Client({
  endpoint: config.S3_ENDPOINT,
  region: config.S3_REGION,
  credentials: {
    accessKeyId: config.S3_ACCESS_KEY_ID,
    secretAccessKey: config.S3_SECRET_ACCESS_KEY
  },
  forcePathStyle: true
});

// Fallback in-memory storage buffer map for offline testing / development
const memoryStorage = new Map();
let useMemoryFallback = false;

export function enableMemoryStorage(enabled = true) {
  useMemoryFallback = enabled;
}

export function clearMemoryStorage() {
  memoryStorage.clear();
}

/**
 * Generates a presigned S3 PUT URL for uploading media.
 */
export async function getPresignedUploadUrl({ objectKey, contentType, expiresIn = 900 }) {
  if (useMemoryFallback) {
    return `http://localhost:3000/api/v1/mock-s3-upload/${objectKey}`;
  }

  try {
    const command = new PutObjectCommand({
      Bucket: config.S3_BUCKET_NAME,
      Key: objectKey,
      ContentType: contentType
    });

    return await getSignedUrl(s3Client, command, { expiresIn });
  } catch (err) {
    if (config.NODE_ENV === 'production') {
      logger.error({ err }, 'S3 presigned upload URL generation failed in production');
      const s3Err = new Error('Object storage service unavailable');
      s3Err.status = 503;
      s3Err.code = 'STORAGE_UNAVAILABLE';
      throw s3Err;
    }
    logger.warn({ err }, 'S3 presigned URL generation failed, falling back to memory storage mock');
    useMemoryFallback = true;
    return `http://localhost:3000/api/v1/mock-s3-upload/${objectKey}`;
  }
}

/**
 * Generates a presigned S3 GET URL for securely viewing private media.
 * Max expiration is strictly 10 minutes (600s) (SECURITY S-52, S-21).
 */
export async function getPresignedDownloadUrl({ objectKey, expiresIn = 600 }) {
  const cappedExpiresIn = Math.min(expiresIn, 600);

  if (useMemoryFallback) {
    return `http://localhost:3000/api/v1/mock-s3-download/${objectKey}?expires=${cappedExpiresIn}`;
  }

  try {
    const command = new GetObjectCommand({
      Bucket: config.S3_BUCKET_NAME,
      Key: objectKey,
      ResponseCacheControl: 'private, no-store'
    });

    return await getSignedUrl(s3Client, command, { expiresIn: cappedExpiresIn });
  } catch (err) {
    if (config.NODE_ENV === 'production') {
      logger.error({ err }, 'S3 presigned download URL generation failed in production');
      const s3Err = new Error('Object storage service unavailable');
      s3Err.status = 503;
      s3Err.code = 'STORAGE_UNAVAILABLE';
      throw s3Err;
    }
    logger.warn(
      { err },
      'S3 presigned download URL generation failed, falling back to memory storage mock'
    );
    useMemoryFallback = true;
    return `http://localhost:3000/api/v1/mock-s3-download/${objectKey}?expires=${cappedExpiresIn}`;
  }
}

/**
 * Generates a presigned S3 GET URL for downloading exported user data archives.
 * Link is valid for up to 24 hours (86,400s) (SECURITY S-63).
 */
export async function getExportDownloadUrl({ objectKey, expiresIn = 86400 }) {
  const cappedExpiresIn = Math.min(expiresIn, 86400);

  if (useMemoryFallback) {
    return `http://localhost:3000/api/v1/mock-s3-download/${objectKey}?expires=${cappedExpiresIn}`;
  }

  try {
    const command = new GetObjectCommand({
      Bucket: config.S3_BUCKET_NAME,
      Key: objectKey,
      ResponseCacheControl: 'private, no-store'
    });

    return await getSignedUrl(s3Client, command, { expiresIn: cappedExpiresIn });
  } catch (err) {
    if (config.NODE_ENV === 'production') {
      logger.error({ err }, 'S3 presigned export download URL failed in production');
      const s3Err = new Error('Object storage service unavailable');
      s3Err.status = 503;
      s3Err.code = 'STORAGE_UNAVAILABLE';
      throw s3Err;
    }
    logger.warn(
      { err },
      'S3 presigned export download URL failed, falling back to memory storage mock'
    );
    useMemoryFallback = true;
    return `http://localhost:3000/api/v1/mock-s3-download/${objectKey}?expires=${cappedExpiresIn}`;
  }
}

/**
 * Downloads object from S3/storage into memory Buffer.
 */
export async function getObjectBuffer(objectKey) {
  if (useMemoryFallback || memoryStorage.has(objectKey)) {
    const item = memoryStorage.get(objectKey);
    if (!item) {
      throw new Error(`Object not found: ${objectKey}`);
    }
    return item.buffer;
  }

  try {
    const command = new GetObjectCommand({
      Bucket: config.S3_BUCKET_NAME,
      Key: objectKey
    });

    const response = await s3Client.send(command);
    const byteArray = await response.Body.transformToByteArray();
    return Buffer.from(byteArray);
  } catch (err) {
    if (memoryStorage.has(objectKey)) {
      return memoryStorage.get(objectKey).buffer;
    }
    throw err;
  }
}

/**
 * Puts object into S3/storage.
 */
export async function putObjectBuffer({ objectKey, buffer, contentType }) {
  // Always keep in memory storage for fast test retrieval / fallback
  memoryStorage.set(objectKey, { buffer, contentType });

  if (useMemoryFallback) {
    return;
  }

  try {
    const command = new PutObjectCommand({
      Bucket: config.S3_BUCKET_NAME,
      Key: objectKey,
      Body: buffer,
      ContentType: contentType
    });

    await s3Client.send(command);
  } catch (err) {
    logger.warn({ err }, 'S3 putObject failed, cached in memory fallback');
    useMemoryFallback = true;
  }
}

/**
 * Deletes object from S3/storage.
 */
export async function deleteObject(objectKey) {
  memoryStorage.delete(objectKey);

  if (useMemoryFallback) {
    return;
  }

  try {
    const command = new DeleteObjectCommand({
      Bucket: config.S3_BUCKET_NAME,
      Key: objectKey
    });

    await s3Client.send(command);
  } catch (err) {
    logger.warn({ err }, 'S3 deleteObject failed');
  }
}

export const putObject = putObjectBuffer;
export const getObject = getObjectBuffer;
