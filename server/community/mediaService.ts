import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import { assertNotInsideReplaceableDeployDir, getCommunityDataDir } from './db';
import {
  CommunityError,
  type CommunityMediaUploadResult,
  type CommunityUploadFolder,
} from './types';

const ALLOWED_FOLDERS = new Set<CommunityUploadFolder>(['avatars', 'covers']);
const MAX_DM_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB static image max for DMs

const BLOCKED_MIME_PATTERNS = [
  'video/',
  'audio/',
  'svg',
  'xml',
  'html',
  'javascript',
  'ecmascript',
  'x-sh',
  'php',
  'x-msdownload',
  'x-executable',
  'application/pdf',
  'application/zip',
];

const MAX_BYTES_BY_FOLDER: Record<CommunityUploadFolder, number> = {
  posts: 5 * 1024 * 1024, // 5 MB
  avatars: 3 * 1024 * 1024, // 3 MB
  covers: 5 * 1024 * 1024, // 5 MB
};

export function getCommunityPublicUploadsRoot(): string {
  const custom = process.env.COMMUNITY_PUBLIC_UPLOADS_DIR?.trim();
  if (custom) {
    return path.resolve(custom);
  }
  return path.resolve(process.cwd(), 'uploads');
}

function decodeBase64ImageInput(rawInput: unknown): { declaredMime: string; buffer: Buffer } {
  if (!rawInput || typeof rawInput !== 'string') {
    throw new CommunityError('لم يتم إرسال بيانات الصورة.', 400, 'EMPTY_IMAGE_PAYLOAD');
  }

  const trimmed = rawInput.trim();
  if (trimmed.length > 14 * 1024 * 1024) {
    throw new CommunityError('حجم ملف الصورة يتجاوز الحد الأقصى المسموح.', 413, 'IMAGE_TOO_LARGE');
  }

  const match = trimmed.match(/^data:([^;,]+);base64,([\s\S]+)$/i);
  let declaredMime = '';
  let b64Payload = trimmed;

  if (match) {
    declaredMime = match[1].trim().toLowerCase();
    b64Payload = match[2].replace(/\s+/g, '');
  } else {
    b64Payload = trimmed.replace(/\s+/g, '');
  }

  if (declaredMime) {
    if (declaredMime.startsWith('video/')) {
      throw new CommunityError(
        'رفع الفيديوهات غير مسموح في مجتمع نبض الذهب مباشر. يُسمح بالصور الثابتة فقط (JPEG, PNG, WebP, AVIF).',
        400,
        'VIDEO_UPLOAD_FORBIDDEN'
      );
    }
    for (const bad of BLOCKED_MIME_PATTERNS) {
      if (declaredMime.includes(bad)) {
        throw new CommunityError(
          'نوع الملف مرفوض لأسباب أمنية. يُسمح بالصور الثابتة الآمنة فقط.',
          400,
          'FORBIDDEN_MEDIA_MIME'
        );
      }
    }
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif'].includes(declaredMime)) {
      throw new CommunityError(
        'صيغة الصورة غير مدعومة. الصيغ المسموحة فقط: JPEG، PNG، WebP، AVIF.',
        400,
        'UNSUPPORTED_IMAGE_MIME'
      );
    }
  }

  if (!b64Payload || !/^[A-Za-z0-9+/=]+$/.test(b64Payload)) {
    throw new CommunityError('ترميز بيانات الصورة غير صالح.', 400, 'INVALID_BASE64');
  }

  const buffer = Buffer.from(b64Payload, 'base64');
  if (!buffer || buffer.length < 16) {
    throw new CommunityError('ملف الصورة تالف أو صغير جدًا.', 400, 'CORRUPT_IMAGE_DATA');
  }
  return { declaredMime, buffer };
}

function assertNotVideoOrDangerousBinary(buf: Buffer): void {
  // Windows PE / MZ executable
  if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) {
    throw new CommunityError('الملفات التنفيذية محظورة نهائيًا.', 400, 'EXECUTABLE_BLOCKED');
  }
  // ELF Linux executable
  if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) {
    throw new CommunityError('الملفات التنفيذية محظورة نهائيًا.', 400, 'EXECUTABLE_BLOCKED');
  }
  // Shell script shebang
  if (buf.length >= 2 && buf[0] === 0x23 && buf[1] === 0x21) {
    throw new CommunityError('الملفات النصية والبرمجية محظورة نهائيًا.', 400, 'SCRIPT_BLOCKED');
  }
  // ZIP / JAR / Office / APK archive (PK\x03\x04)
  if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
    throw new CommunityError('الملفات المضغوطة غير مسموح برفعها كصور.', 400, 'ARCHIVE_BLOCKED');
  }
  // WebM / Matroska video (EBML header 1A 45 DF A3)
  if (buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    throw new CommunityError('رفع الفيديوهات (WebM/MKV) ممنوع في مجتمع نبض الذهب مباشر.', 400, 'VIDEO_UPLOAD_FORBIDDEN');
  }
  // FLV video
  if (buf.length >= 3 && buf[0] === 0x46 && buf[1] === 0x4c && buf[2] === 0x56) {
    throw new CommunityError('رفع الفيديوهات (FLV) ممنوع في مجتمع نبض الذهب مباشر.', 400, 'VIDEO_UPLOAD_FORBIDDEN');
  }
  // AVI video (RIFF....AVI )
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'AVI '
  ) {
    throw new CommunityError('رفع الفيديوهات (AVI) ممنوع في مجتمع نبض الذهب مباشر.', 400, 'VIDEO_UPLOAD_FORBIDDEN');
  }
  // OGG media
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'OggS') {
    throw new CommunityError('ملفات الفيديو والصوت ممنوعة في مجتمع نبض الذهب مباشر.', 400, 'VIDEO_UPLOAD_FORBIDDEN');
  }
  // ISO BMFF / MP4 / MOV / M4V / 3GP check (ftyp box with non-AVIF brand)
  if (buf.length >= 16 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brandWindow = buf.subarray(8, Math.min(32, buf.length)).toString('ascii').toLowerCase();
    const isAvif = brandWindow.includes('avif') || brandWindow.includes('avis');
    if (!isAvif) {
      throw new CommunityError(
        'رفع الفيديوهات (MP4/MOV/M4V) ممنوع تمامًا في مجتمع نبض الذهب مباشر. الصور الثابتة فقط مسموحة.',
        400,
        'VIDEO_UPLOAD_FORBIDDEN'
      );
    }
  }

  // SVG / XML / HTML / PHP / JS disguise check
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
    throw new CommunityError('ملفات SVG وXML وHTML والسكربتات محظورة أمنيًا.', 400, 'SVG_OR_SCRIPT_BLOCKED');
  }
}

export function detectGenuineCommunityImageFormat(buf: Buffer): 'jpeg' | 'png' | 'webp' | 'avif' {
  assertNotVideoOrDangerousBinary(buf);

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
  // WebP: RIFF....WEBP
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
  // AVIF: ....ftypavif / ....ftypavis
  if (buf.length >= 16 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brandWindow = buf.subarray(8, Math.min(32, buf.length)).toString('ascii').toLowerCase();
    if (brandWindow.includes('avif') || brandWindow.includes('avis')) {
      return 'avif';
    }
  }

  throw new CommunityError(
    'التوقيع الفعلي للملف (Magic Bytes) لا يطابق صورة صالحة. يُسمح فقط بـ JPEG أو PNG أو WebP أو AVIF.',
    400,
    'INVALID_IMAGE_MAGIC_BYTES'
  );
}

/**
 * Validates and processes a community image strictly via Sharp:
 * - Magic bytes + MIME verification (never trusting filename extensions)
 * - Blocks videos, SVG, HTML, executables, and polyglots
 * - Strips EXIF/metadata via Sharp re-encoding to WebP
 * - Creates optimized display version + thumbnail (for posts)
 * - Safe UUID filenames with strict Path Traversal containment
 */
export async function saveCommunityImage(params: {
  dataUrl: unknown;
  folder?: unknown;
  userId: string;
}): Promise<CommunityMediaUploadResult> {
  const rawFolder = String(params.folder || 'avatars').trim().toLowerCase() as CommunityUploadFolder;
  if (rawFolder === 'posts') {
    throw new CommunityError(
      'المنشورات في مجتمع نبض الذهب مباشر نصية فقط — يُسمح برفع الصور للملف الشخصي والغلاف أو داخل الرسائل الخاصة فقط.',
      400,
      'POST_IMAGES_FORBIDDEN'
    );
  }
  if (!ALLOWED_FOLDERS.has(rawFolder)) {
    throw new CommunityError(
      'مجلد الرفع غير مسموح (المتاح فقط: avatars, covers).',
      400,
      'INVALID_UPLOAD_FOLDER'
    );
  }

  const { buffer } = decodeBase64ImageInput(params.dataUrl);
  const maxBytes = MAX_BYTES_BY_FOLDER[rawFolder];
  if (buffer.length > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new CommunityError(
      `حجم الصورة يتجاوز الحد الأقصى المسموح (${maxMb} ميجابايت).`,
      413,
      'IMAGE_TOO_LARGE'
    );
  }

  detectGenuineCommunityImageFormat(buffer);

  // Verify real decoded dimensions via Sharp before writing anything
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>;
  try {
    meta = await sharp(buffer, { failOn: 'error', limitInputPixels: 36_000_000 }).metadata();
  } catch {
    throw new CommunityError('ملف الصورة تالف أو غير قابل للمعالجة الآمنة.', 400, 'SHARP_DECODE_FAILED');
  }

  const rawW = Number(meta.width || 0);
  const rawH = Number(meta.height || 0);
  if (rawW < 16 || rawH < 16 || rawW > 10000 || rawH > 10000) {
    throw new CommunityError(
      'أبعاد الصورة غير صالحة (يجب أن تكون بين 16×16 و 10000×10000 بكسل).',
      400,
      'INVALID_IMAGE_DIMENSIONS'
    );
  }

  // Reject multi-page animated WebP/AVIF acting as video loops
  if (Number(meta.pages || 1) > 1) {
    throw new CommunityError(
      'الصور المتحركة ومقاطع الفيديو غير مسموحة. يرجى رفع صورة ثابتة فقط.',
      400,
      'ANIMATED_MEDIA_FORBIDDEN'
    );
  }

  let mainOut: { data: Buffer; info: { width: number; height: number; size: number } };
  let thumbOut: { data: Buffer } | null = null;

  try {
    const pipeline = sharp(buffer, { failOn: 'error', limitInputPixels: 36_000_000 }).rotate();

    if (rawFolder === 'avatars') {
      mainOut = await pipeline
        .resize({ width: 400, height: 400, fit: 'cover', position: 'centre' })
        .webp({ quality: 84 })
        .toBuffer({ resolveWithObject: true });
    } else if (rawFolder === 'covers') {
      mainOut = await pipeline
        .resize({ width: 1440, height: 480, fit: 'cover', position: 'centre' })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
    } else {
      mainOut = await pipeline
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });

      thumbOut = await sharp(buffer, { failOn: 'error', limitInputPixels: 36_000_000 })
        .rotate()
        .resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 74 })
        .toBuffer({ resolveWithObject: true });
    }
  } catch {
    throw new CommunityError('تعذر معالجة الصورة؛ يرجى تجربة صورة أخرى صالحة.', 400, 'SHARP_PROCESS_FAILED');
  }

  const uploadsRoot = getCommunityPublicUploadsRoot();
  const communityRoot = path.resolve(uploadsRoot, 'community');
  const targetDir = path.resolve(communityRoot, rawFolder);

  // Path Traversal containment guarantee
  if (!targetDir.startsWith(communityRoot + path.sep)) {
    throw new CommunityError('مسار حفظ غير مصرح به.', 400, 'PATH_TRAVERSAL_BLOCKED');
  }
  fs.mkdirSync(targetDir, { recursive: true });

  const idPart = `${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  const mainFileName = `${rawFolder}_${idPart}.webp`;
  const mainFullPath = path.resolve(targetDir, mainFileName);
  if (!mainFullPath.startsWith(targetDir + path.sep)) {
    throw new CommunityError('اسم ملف غير آمن.', 400, 'PATH_TRAVERSAL_BLOCKED');
  }
  fs.writeFileSync(mainFullPath, mainOut.data);

  let thumbUrl: string | null = null;
  if (thumbOut) {
    const thumbFileName = `${rawFolder}_${idPart}_thumb.webp`;
    const thumbFullPath = path.resolve(targetDir, thumbFileName);
    if (thumbFullPath.startsWith(targetDir + path.sep)) {
      fs.writeFileSync(thumbFullPath, thumbOut.data);
      thumbUrl = `/uploads/community/${rawFolder}/${thumbFileName}`;
    }
  }

  return {
    success: true,
    url: `/uploads/community/${rawFolder}/${mainFileName}`,
    thumbUrl,
    mimeType: 'image/webp',
    width: mainOut.info.width,
    height: mainOut.info.height,
    sizeBytes: mainOut.info.size,
    folder: rawFolder,
  };
}

export function isStrictCommunityPostImageUrl(url: string): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.includes('..')) return false;
  return /^\/uploads\/community\/posts\/posts_[0-9]+_[a-f0-9]{16}\.webp$/.test(trimmed);
}

export function isStrictCommunityPostThumbUrl(url: string): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.includes('..')) return false;
  return /^\/uploads\/community\/posts\/posts_[0-9]+_[a-f0-9]{16}_thumb\.webp$/.test(trimmed);
}

export function removeCommunityUploadedFileSafely(publicUrl: string | null | undefined): boolean {
  if (!publicUrl || typeof publicUrl !== 'string') return false;
  const trimmed = publicUrl.trim();
  if (!/^\/uploads\/community\/(posts|avatars|covers)\/[a-zA-Z0-9._-]+\.webp$/.test(trimmed)) {
    return false;
  }
  if (trimmed.includes('..')) return false;

  const rel = trimmed.replace(/^\/uploads\//, '');
  const uploadsRoot = getCommunityPublicUploadsRoot();
  const communityRoot = path.resolve(uploadsRoot, 'community');
  const fullPath = path.resolve(uploadsRoot, rel);
  if (!fullPath.startsWith(communityRoot + path.sep)) {
    return false;
  }
  try {
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
      fs.unlinkSync(fullPath);
      return true;
    }
  } catch {
    // non-fatal cleanup error
  }
  return false;
}

/**
 * Private Direct Message media directory — strictly outside public uploads/, dist/, build/, public/.
 * Files here are NEVER served statically; they are streamed ONLY via authenticated participant checks.
 */
export function getCommunityPrivateDmMediaDir(): string {
  const dir = path.resolve(getCommunityDataDir(), 'dm_media');
  assertNotInsideReplaceableDeployDir(dir);
  return dir;
}

export async function savePrivateDmImage(params: {
  dataUrl: unknown;
  userId: string;
}): Promise<{
  mediaId: string;
  filename: string;
  mimeType: 'image/webp';
  width: number;
  height: number;
  sizeBytes: number;
}> {
  const { buffer } = decodeBase64ImageInput(params.dataUrl);
  if (buffer.length > MAX_DM_IMAGE_BYTES) {
    throw new CommunityError('حجم الصورة يتجاوز الحد الأقصى المسموح في الرسائل الخاصة (5 ميجابايت).', 413, 'IMAGE_TOO_LARGE');
  }

  detectGenuineCommunityImageFormat(buffer);

  let meta: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>;
  try {
    meta = await sharp(buffer, { failOn: 'error', limitInputPixels: 36_000_000 }).metadata();
  } catch {
    throw new CommunityError('ملف الصورة تالف أو غير قابل للمعالجة الآمنة.', 400, 'SHARP_DECODE_FAILED');
  }

  const rawW = Number(meta.width || 0);
  const rawH = Number(meta.height || 0);
  if (rawW < 16 || rawH < 16 || rawW > 10000 || rawH > 10000) {
    throw new CommunityError(
      'أبعاد الصورة غير صالحة (يجب أن تكون بين 16×16 و 10000×10000 بكسل).',
      400,
      'INVALID_IMAGE_DIMENSIONS'
    );
  }

  if (Number(meta.pages || 1) > 1) {
    throw new CommunityError(
      'الصور المتحركة ومقاطع الفيديو غير مسموحة في الرسائل الخاصة. يُسمح بالصور الثابتة فقط.',
      400,
      'ANIMATED_MEDIA_FORBIDDEN'
    );
  }

  let mainOut: { data: Buffer; info: { width: number; height: number; size: number } };
  try {
    mainOut = await sharp(buffer, { failOn: 'error', limitInputPixels: 36_000_000 })
      .rotate()
      .resize({ width: 1440, height: 1440, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new CommunityError('تعذر معالجة الصورة؛ يرجى تجربة صورة أخرى صالحة.', 400, 'SHARP_PROCESS_FAILED');
  }

  const targetDir = getCommunityPrivateDmMediaDir();
  fs.mkdirSync(targetDir, { recursive: true });

  const mediaId = `dmm_${Date.now()}_${crypto.randomBytes(10).toString('hex')}`;
  const filename = `${mediaId}.webp`;
  const fullPath = path.resolve(targetDir, filename);
  if (!fullPath.startsWith(targetDir + path.sep)) {
    throw new CommunityError('مسار حفظ غير مصرح به.', 400, 'PATH_TRAVERSAL_BLOCKED');
  }
  fs.writeFileSync(fullPath, mainOut.data);

  return {
    mediaId,
    filename,
    mimeType: 'image/webp',
    width: mainOut.info.width,
    height: mainOut.info.height,
    sizeBytes: mainOut.info.size,
  };
}

export function resolvePrivateDmMediaFilePath(filename: string | null | undefined): string | null {
  if (!filename || typeof filename !== 'string') return null;
  const trimmed = filename.trim();
  if (!/^dmm_[0-9]+_[a-f0-9]{20}\.webp$/.test(trimmed)) {
    return null;
  }
  const targetDir = getCommunityPrivateDmMediaDir();
  const fullPath = path.resolve(targetDir, trimmed);
  if (!fullPath.startsWith(targetDir + path.sep)) {
    return null;
  }
  return fullPath;
}

export function removePrivateDmMediaFileSafely(filename: string | null | undefined): boolean {
  const fullPath = resolvePrivateDmMediaFilePath(filename);
  if (!fullPath) return false;
  try {
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
      fs.unlinkSync(fullPath);
      return true;
    }
  } catch {
    // non-fatal cleanup error
  }
  return false;
}
