import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import type { Response } from 'express';
import type { StoredKycDocumentMeta } from './types';

export type SaghaPublicUploadFolder = 'listings' | 'shops' | 'products';

const ALLOWED_PUBLIC_FOLDERS = new Set<SaghaPublicUploadFolder>(['listings', 'shops', 'products']);

export class SaghaMediaError extends Error {
  public statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'SaghaMediaError';
    this.statusCode = statusCode;
  }
}

export function getSaghaPublicUploadsDir(): string {
  const custom = process.env.SAGHA_PUBLIC_UPLOADS_DIR?.trim();
  if (custom) {
    return path.resolve(custom);
  }
  return path.resolve(process.cwd(), 'uploads');
}

export function getSaghaPrivateKycDir(): string {
  const custom = process.env.SAGHA_PRIVATE_KYC_DIR?.trim();
  const resolved = custom
    ? path.resolve(custom)
    : path.resolve(process.cwd(), 'private_uploads', 'sagha_kyc');

  const publicUploadsRoot = path.resolve(process.cwd(), 'uploads');
  const publicStaticRoot = path.resolve(process.cwd(), 'public');
  const distStaticRoot = path.resolve(process.cwd(), 'dist');
  if (
    resolved === publicUploadsRoot ||
    resolved.startsWith(publicUploadsRoot + path.sep) ||
    resolved === publicStaticRoot ||
    resolved.startsWith(publicStaticRoot + path.sep) ||
    resolved === distStaticRoot ||
    resolved.startsWith(distStaticRoot + path.sep)
  ) {
    throw new SaghaMediaError(
      'Private KYC storage directory must never be located inside public/, uploads/, or dist/.',
      500
    );
  }
  return resolved;
}

function decodeDataUrlOrBase64(rawInput: string): { declaredMime: string; buffer: Buffer } {
  if (!rawInput || typeof rawInput !== 'string') {
    throw new SaghaMediaError('لم يتم إرسال بيانات الملف.', 400);
  }
  const trimmed = rawInput.trim();
  const match = trimmed.match(/^data:([^;,]+);base64,([\s\S]+)$/i);
  let declaredMime = '';
  let b64Payload = trimmed;

  if (match) {
    declaredMime = match[1].trim().toLowerCase();
    b64Payload = match[2].replace(/\s+/g, '');
  } else {
    b64Payload = trimmed.replace(/\s+/g, '');
  }

  if (
    declaredMime.includes('svg') ||
    declaredMime.includes('xml') ||
    declaredMime.includes('html') ||
    declaredMime.includes('javascript') ||
    declaredMime.includes('ecmascript') ||
    declaredMime.includes('x-sh') ||
    declaredMime.includes('php') ||
    declaredMime.includes('x-msdownload')
  ) {
    throw new SaghaMediaError('نوع الملف غير مسموح به لأسباب أمنية.', 400);
  }

  if (!b64Payload || !/^[A-Za-z0-9+/=]+$/.test(b64Payload)) {
    throw new SaghaMediaError('ترميز بيانات الملف غير صالح.', 400);
  }

  const buffer = Buffer.from(b64Payload, 'base64');
  if (!buffer || buffer.length < 12) {
    throw new SaghaMediaError('حجم الملف صغير جداً أو تالف.', 400);
  }
  return { declaredMime, buffer };
}

function assertNotDisguisedScriptOrExecutable(buf: Buffer): void {
  // Windows PE / DOS MZ executable
  if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) {
    throw new SaghaMediaError('ملفات البرامج التنفيذية غير مسموح بها نهائياً.', 400);
  }
  // Shell shebang
  if (buf.length >= 2 && buf[0] === 0x23 && buf[1] === 0x21) {
    throw new SaghaMediaError('الملفات النصية والتنفيذية غير مسموح بها.', 400);
  }

  const headText = buf.subarray(0, Math.min(512, buf.length)).toString('utf8').trimStart().toLowerCase();
  if (
    headText.startsWith('<svg') ||
    headText.startsWith('<?xml') ||
    headText.startsWith('<!doctype') ||
    headText.startsWith('<html') ||
    headText.startsWith('<script') ||
    headText.startsWith('<?php') ||
    headText.includes('<svg') ||
    headText.includes('<script')
  ) {
    throw new SaghaMediaError('محتوى الملف غير مسموح به (SVG / XML / HTML محظور).', 400);
  }
}

export function detectSafeImageFormat(buf: Buffer): 'jpeg' | 'png' | 'webp' | 'avif' {
  assertNotDisguisedScriptOrExecutable(buf);

  // JPEG: FF D8 FF
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: RIFF....WEBP (52 49 46 46 .... 57 45 42 50)
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'webp';
  }

  // AVIF: ....ftypavif / ....ftypavis (bytes 4..8 == 'ftyp', brand contains 'avif' or 'avis')
  if (buf.length >= 16 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brandWindow = buf.subarray(8, Math.min(32, buf.length)).toString('ascii');
    if (brandWindow.includes('avif') || brandWindow.includes('avis')) {
      return 'avif';
    }
  }

  throw new SaghaMediaError(
    'صيغة الصورة غير مدعومة. يرجى رفع صورة حقيقية بصيغة JPEG أو PNG أو WebP أو AVIF.',
    400
  );
}

function isSafeGenuinePdf(buf: Buffer): boolean {
  if (buf.length < 16) return false;
  // %PDF-1.
  const magic = buf.subarray(0, 7).toString('ascii');
  if (magic !== '%PDF-1.') return false;

  const fullLatin1 = buf.toString('latin1');
  // Decode PDF hex name escapes (#XX) before scanning for active/script actions
  const normalizedPdf = fullLatin1.replace(/#([0-9a-fA-F]{2})/g, (_m, hex) =>
    String.fromCharCode(parseInt(hex, 16))
  );
  // Block embedded PDF JavaScript / Launch / Auto-Action / RichMedia active payloads
  if (/\/JavaScript\b|\/JS\b|\/Launch\b|\/OpenAction\b|\/AA\b|\/RichMedia\b|<script\b/i.test(normalizedPdf)) {
    throw new SaghaMediaError(
      'تم رفض ملف PDF لاحتوائه على عناصر نشطة أو برمجية غير مسموح بها (/JavaScript).',
      400
    );
  }
  return true;
}

export async function savePublicSaghaImage(params: {
  dataUrl: string;
  folder: string;
  maxImageSizeMb?: number;
}): Promise<{
  success: true;
  url: string;
  width: number;
  height: number;
  sizeBytes: number;
}> {
  const folder = String(params.folder || 'listings').trim().toLowerCase() as SaghaPublicUploadFolder;
  if (!ALLOWED_PUBLIC_FOLDERS.has(folder)) {
    throw new SaghaMediaError('مجلد الرفع غير صالح (المسموح: listings, shops, products).', 400);
  }

  const maxMb = Math.max(1, Math.min(20, Number(params.maxImageSizeMb) || 8));
  const { buffer } = decodeDataUrlOrBase64(params.dataUrl);

  if (buffer.length > maxMb * 1024 * 1024) {
    throw new SaghaMediaError(`حجم الصورة يتجاوز الحد الأقصى المسموح (${maxMb} ميجابايت).`, 400);
  }

  detectSafeImageFormat(buffer);

  let processed: { data: Buffer; info: { width: number; height: number; size: number } };
  try {
    processed = await sharp(buffer, {
      failOn: 'error',
      limitInputPixels: 40_000_000,
    })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new SaghaMediaError('تعذر معالجة الصورة؛ يرجى التأكد من سلامة ملف الصورة.', 400);
  }

  const publicRoot = getSaghaPublicUploadsDir();
  const targetDir = path.resolve(publicRoot, 'sagha', folder);
  if (!targetDir.startsWith(publicRoot + path.sep)) {
    throw new SaghaMediaError('مسار حفظ غير صالح.', 400);
  }
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const rand = crypto.randomBytes(5).toString('hex');
  const fileName = `${folder}_${Date.now()}_${rand}.webp`;
  const fullPath = path.join(targetDir, fileName);

  fs.writeFileSync(fullPath, processed.data);

  return {
    success: true,
    url: `/uploads/sagha/${folder}/${fileName}`,
    width: processed.info.width,
    height: processed.info.height,
    sizeBytes: processed.info.size,
  };
}

function sanitizeOriginalFileName(raw?: string, fallbackExt = 'webp'): string {
  const base = String(raw || `document.${fallbackExt}`)
    .replace(/[^a-zA-Z0-9._-\u0600-\u06FF]/g, '_')
    .slice(0, 80);
  return base || `document.${fallbackExt}`;
}

export async function savePrivateKycDocument(params: {
  dataUrl: string;
  fileName?: string;
  docType?: string;
  shopId: string;
  userId: string;
  index?: number;
  maxSizeMb?: number;
}): Promise<StoredKycDocumentMeta> {
  const safeShopId = String(params.shopId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeShopId) {
    throw new SaghaMediaError('معرف المحل غير صالح.', 400);
  }

  const maxMb = Math.max(1, Math.min(15, Number(params.maxSizeMb) || 8));
  const { buffer } = decodeDataUrlOrBase64(params.dataUrl);
  if (buffer.length > maxMb * 1024 * 1024) {
    throw new SaghaMediaError(`حجم مستند التوثيق يتجاوز الحد الأقصى (${maxMb} ميجابايت).`, 400);
  }

  assertNotDisguisedScriptOrExecutable(buffer);

  const privateRoot = getSaghaPrivateKycDir();
  if (!fs.existsSync(privateRoot)) {
    fs.mkdirSync(privateRoot, { recursive: true, mode: 0o700 });
  }
  const shopDir = path.resolve(privateRoot, safeShopId);
  if (!shopDir.startsWith(privateRoot + path.sep)) {
    throw new SaghaMediaError('مسار التوثيق غير مصرح به.', 400);
  }
  if (!fs.existsSync(shopDir)) {
    fs.mkdirSync(shopDir, { recursive: true, mode: 0o700 });
  }

  const rand = crypto.randomBytes(6).toString('hex');
  let outBuffer: Buffer;
  let ext: 'pdf' | 'webp';
  let mimeType: 'application/pdf' | 'image/webp';

  if (isSafeGenuinePdf(buffer)) {
    outBuffer = buffer;
    ext = 'pdf';
    mimeType = 'application/pdf';
  } else {
    // Must be a valid raster image (JPEG/PNG/WebP), re-encoded to WebP stripping EXIF
    const fmt = detectSafeImageFormat(buffer);
    if (!['jpeg', 'png', 'webp', 'avif'].includes(fmt)) {
      throw new SaghaMediaError('يرجى رفع صورة واضحة (JPG/PNG/WebP) أو ملف PDF رسمي.', 400);
    }
    try {
      outBuffer = await sharp(buffer, {
        failOn: 'error',
        limitInputPixels: 40_000_000,
      })
        .rotate()
        .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 84 })
        .toBuffer();
    } catch {
      throw new SaghaMediaError('تعذر معالجة صورة المستند؛ يرجى رفع ملف سليم.', 400);
    }
    ext = 'webp';
    mimeType = 'image/webp';
  }

  const storedName = `kyc_${Date.now()}_${rand}.${ext}`;
  const fullPath = path.resolve(shopDir, storedName);
  if (!fullPath.startsWith(shopDir + path.sep)) {
    throw new SaghaMediaError('مسار حفظ المستند غير صالح.', 400);
  }

  fs.writeFileSync(fullPath, outBuffer, { mode: 0o600 });

  const storageKey = `${safeShopId}/${storedName}`;
  return {
    index: Number(params.index ?? 0),
    storageKey,
    fileName: sanitizeOriginalFileName(params.fileName, ext),
    docType: String(params.docType || 'commercial_doc').trim().slice(0, 60),
    mimeType,
    sizeBytes: outBuffer.length,
    uploadedAt: new Date().toISOString(),
  };
}

export function streamPrivateKycDocument(
  res: Response,
  docMeta: StoredKycDocumentMeta
): Response | void {
  const privateRoot = getSaghaPrivateKycDir();
  const normalizedKey = String(docMeta.storageKey || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalizedKey || normalizedKey.includes('..')) {
    return res.status(400).json({ success: false, error: 'مسار المستند غير صالح.' });
  }

  const fullPath = path.resolve(privateRoot, normalizedKey);
  if (!fullPath.startsWith(privateRoot + path.sep)) {
    return res.status(403).json({ success: false, error: 'غير مصرح بالوصول إلى هذا المسار.' });
  }

  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    return res.status(404).json({ success: false, error: 'ملف المستند غير موجود على الخادم.' });
  }

  const safeDispName = String(docMeta.fileName || path.basename(fullPath)).replace(/[^a-zA-Z0-9._-]/g, '_');
  const contentType = docMeta.mimeType === 'application/pdf' ? 'application/pdf' : 'image/webp';

  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'"
  );
  res.setHeader('Content-Disposition', `inline; filename="${safeDispName}"`);

  const stream = fs.createReadStream(fullPath);
  stream.on('error', () => {
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: 'تعذر قراءة ملف المستند.' });
    } else {
      res.end();
    }
  });
  stream.pipe(res);
}

export function removePublicSaghaUploadByUrl(rawUrl?: string | null): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('/uploads/sagha/')) return false;
  try {
    const publicRoot = getSaghaPublicUploadsDir();
    const saghaRoot = path.resolve(publicRoot, 'sagha');
    const relInsideUploads = trimmed.replace(/^\/uploads\//, '');
    const fullPath = path.resolve(publicRoot, relInsideUploads);
    if (!fullPath.startsWith(saghaRoot + path.sep)) return false;
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
      fs.unlinkSync(fullPath);
      return true;
    }
  } catch {
    // ignore unlink error
  }
  return false;
}

export function removePrivateShopKycFiles(shopId: string): number {
  let removed = 0;
  const safeShopId = String(shopId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeShopId) return 0;
  try {
    const privateRoot = getSaghaPrivateKycDir();
    const shopDir = path.resolve(privateRoot, safeShopId);
    if (!shopDir.startsWith(privateRoot + path.sep) || !fs.existsSync(shopDir)) {
      return 0;
    }
    const entries = fs.readdirSync(shopDir);
    for (const entry of entries) {
      const fp = path.resolve(shopDir, entry);
      if (fp.startsWith(shopDir + path.sep) && fs.existsSync(fp) && fs.statSync(fp).isFile()) {
        fs.unlinkSync(fp);
        removed += 1;
      }
    }
    try {
      fs.rmdirSync(shopDir);
    } catch {
      // ignore non-empty dir
    }
  } catch {
    // ignore fs error
  }
  return removed;
}
