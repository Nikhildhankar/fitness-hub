import sharp from 'sharp';

const ALLOWED_FORMATS = ['jpeg', 'png', 'webp'];
const MAX_DIMENSION = 4096;

export class MediaValidationError extends Error {
  constructor(message, code = 'VALIDATION_FAILED') {
    super(message);
    this.name = 'MediaValidationError';
    this.code = code;
    this.status = 400;
  }
}

/**
 * Validates, strips all EXIF/GPS metadata, and re-encodes user image media (SECURITY Section 8).
 *
 * @param {Buffer} buffer - Raw uploaded image buffer
 * @returns {Promise<{ sanitizedBuffer: Buffer, thumbBuffer: Buffer, width: number, height: number, format: string, bytes: number }>}
 */
export async function processAndSanitizeImage(buffer) {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new MediaValidationError('Empty or invalid image data');
  }

  let metadata;
  try {
    const probe = sharp(buffer, { failOnError: true });
    metadata = await probe.metadata();
  } catch (err) {
    throw new MediaValidationError(`Invalid or corrupt image format: ${err.message}`);
  }

  const format = (metadata.format || '').toLowerCase();
  if (!ALLOWED_FORMATS.includes(format)) {
    throw new MediaValidationError(
      `Unsupported image format '${format}'. Allowed formats: ${ALLOWED_FORMATS.join(', ')}`
    );
  }

  if (metadata.width > MAX_DIMENSION || metadata.height > MAX_DIMENSION) {
    throw new MediaValidationError(
      `Image dimensions (${metadata.width}x${metadata.height}) exceed maximum allowed (${MAX_DIMENSION}px)`
    );
  }

  // 1. Auto-orient based on orientation EXIF tag if present, then re-encode cleanly.
  // Sharp by default NEVER includes EXIF/GPS metadata in output unless .withMetadata() is explicitly called.
  const sanitizedPipeline = sharp(buffer)
    .rotate() // Auto-orient
    .webp({ quality: 85, effort: 4 });

  const sanitizedBuffer = await sanitizedPipeline.toBuffer();
  const sanitizedMeta = await sharp(sanitizedBuffer).metadata();

  // 2. Generate thumbnail derivative (max 320x320 inside)
  const thumbBuffer = await sharp(sanitizedBuffer)
    .resize(320, 320, { fit: 'inside' })
    .webp({ quality: 80 })
    .toBuffer();

  return {
    sanitizedBuffer,
    thumbBuffer,
    width: sanitizedMeta.width || metadata.width,
    height: sanitizedMeta.height || metadata.height,
    format: 'webp',
    bytes: sanitizedBuffer.length
  };
}
