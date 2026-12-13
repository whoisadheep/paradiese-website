import crypto from 'node:crypto';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { sanitizePlainText } from './schemas.js';

const DEFAULT_NEON_S3_ENDPOINT =
  'https://br-dark-wind-biyhz5cr.storage.c-5.ap-southeast-1.aws.neon.tech';
const DEFAULT_NEON_REGION = 'ap-southeast-1';
const DEFAULT_BUCKET = 'product-images';
const MAX_UPLOAD_BYTES = 2_200_000;

const MIME_TO_EXT = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

export function getStorageConfig() {
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID || '';
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY || '';
  const endpoint = (process.env.AWS_ENDPOINT_URL_S3 || DEFAULT_NEON_S3_ENDPOINT).replace(
    /\/+$/,
    ''
  );
  const region = process.env.AWS_REGION || DEFAULT_NEON_REGION;
  const bucket = process.env.NEON_STORAGE_BUCKET || DEFAULT_BUCKET;

  return {
    configured: Boolean(accessKeyId && secretAccessKey),
    accessKeyId,
    secretAccessKey,
    endpoint,
    region,
    bucket,
  };
}

export function isStorageConfigured() {
  return getStorageConfig().configured;
}

export function stripBase64Prefix(raw) {
  if (typeof raw !== 'string') return '';
  const commaIdx = raw.indexOf(',');
  if (raw.startsWith('data:') && commaIdx !== -1) {
    return raw.slice(commaIdx + 1).trim();
  }
  return raw.trim();
}

export function createNeonS3Client(config = getStorageConfig()) {
  if (!config.configured) return null;
  return new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

export async function uploadProductImage({ base64Data, mimeType, fileName = 'product.webp' }) {
  const config = getStorageConfig();
  if (!config.configured) {
    const err = new Error(
      'Neon Object Storage keys are not configured. Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in Vercel.'
    );
    err.code = 'STORAGE_NOT_CONFIGURED';
    throw err;
  }

  const ext = MIME_TO_EXT[mimeType];
  if (!ext) {
    const err = new Error('Unsupported image MIME type. Use WebP, JPEG, or PNG.');
    err.code = 'UNSUPPORTED_IMAGE_TYPE';
    throw err;
  }

  const cleanBase64 = stripBase64Prefix(base64Data);
  const buffer = Buffer.from(cleanBase64, 'base64');
  if (!buffer.length || buffer.length > MAX_UPLOAD_BYTES) {
    const err = new Error('Uploaded image must be between 1 byte and 2.2 MB.');
    err.code = 'INVALID_IMAGE_SIZE';
    throw err;
  }

  const safeBaseName = sanitizePlainText(fileName, 60)
    .replace(/\.[a-z0-9]+$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'product';

  const uniquePart = crypto.randomBytes(6).toString('hex');
  const key = `products/${Date.now()}-${uniquePart}-${safeBaseName}.${ext}`;

  const client = createNeonS3Client(config);
  await client.send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  return {
    key,
    bucket: config.bucket,
    url: `${config.endpoint}/${config.bucket}/${key}`,
    bytes: buffer.length,
  };
}

export async function deleteProductImage(key) {
  const config = getStorageConfig();
  if (!config.configured || !key) return;
  const client = createNeonS3Client(config);
  await client.send(
    new DeleteObjectCommand({
      Bucket: config.bucket,
      Key: key,
    })
  );
}
