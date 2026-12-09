import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export interface OtaSigningKeys {
  algorithm: 'SHA256withECDSA';
  curve: 'P-256';
  keyId: string;
  publicKeySpkiB64: string;
  privateKeyPem: string;
  source: 'env' | 'disk' | 'generated';
}

export interface OtaCanonicalPayloadInput {
  version: string;
  sha256: string;
  sizeBytes: number;
  minAndroidVersionCode: number;
  maxAndroidVersionCode?: number;
}

const DEFAULT_KEYS_PATH = path.join(process.cwd(), 'src', 'data', '.ota_signing_keys.json');
const PUBLIC_KEY_CONFIG_PATH = path.join(process.cwd(), 'src', 'config', 'otaPublicKey.json');

const FORBIDDEN_NATIVE_EXTENSIONS = new Set([
  '.dex',
  '.apk',
  '.aab',
  '.jar',
  '.so',
  '.class',
  '.exe',
  '.dll',
  '.sh',
  '.bat',
  '.ps1',
  '.sqlite',
  '.db',
  '.sqlite-wal',
  '.sqlite-shm',
]);

const FORBIDDEN_ROOT_FILES = new Set([
  'ads.txt',
  'app-ads.txt',
  'robots.txt',
  'sitemap.xml',
  'llms.txt',
  'llms-full.txt',
  'server.cjs',
  'server.cjs.map',
]);

function normalizePrivateKeyPem(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.includes('BEGIN ') && trimmed.includes('PRIVATE KEY')) {
    return trimmed.replace(/\\n/g, '\n');
  }
  try {
    const decoded = Buffer.from(trimmed, 'base64').toString('utf8').trim();
    if (decoded.includes('BEGIN ') && decoded.includes('PRIVATE KEY')) {
      return decoded.replace(/\\n/g, '\n');
    }
  } catch {
    // ignore invalid base64
  }
  return '';
}

function spkiB64FromPrivateKey(privateKeyPem: string): { publicKeySpkiB64: string; keyId: string } {
  const priv = crypto.createPrivateKey(privateKeyPem);
  const pub = crypto.createPublicKey(priv);
  const der = pub.export({ type: 'spki', format: 'der' });
  const b64 = Buffer.from(der).toString('base64');
  const keyId = crypto.createHash('sha256').update(der).digest('hex').slice(0, 16);
  return { publicKeySpkiB64: b64, keyId };
}

function writePublicKeyConfigIfNeeded(publicKeySpkiB64: string, keyId: string): void {
  try {
    fs.mkdirSync(path.dirname(PUBLIC_KEY_CONFIG_PATH), { recursive: true });
    const nextPayload = {
      algorithm: 'SHA256withECDSA',
      curve: 'P-256',
      keyId,
      publicKeySpkiB64,
    };
    const nextStr = JSON.stringify(nextPayload, null, 2) + '\n';
    if (fs.existsSync(PUBLIC_KEY_CONFIG_PATH)) {
      const prevStr = fs.readFileSync(PUBLIC_KEY_CONFIG_PATH, 'utf8');
      if (prevStr === nextStr) return;
    }
    fs.writeFileSync(PUBLIC_KEY_CONFIG_PATH, nextStr, 'utf8');
  } catch {
    // Ignore read-only config path in ephemeral test contexts
  }
}

export function ensureOrLoadOtaSigningKeys(dataDir?: string): OtaSigningKeys {
  const envRaw = process.env.OTA_SIGNING_PRIVATE_KEY?.trim() || '';
  if (envRaw) {
    const pem = normalizePrivateKeyPem(envRaw);
    if (!pem) {
      throw new Error('Invalid OTA_SIGNING_PRIVATE_KEY format');
    }
    const { publicKeySpkiB64, keyId } = spkiB64FromPrivateKey(pem);
    if (!dataDir) {
      writePublicKeyConfigIfNeeded(publicKeySpkiB64, keyId);
    }
    return {
      algorithm: 'SHA256withECDSA',
      curve: 'P-256',
      keyId,
      publicKeySpkiB64,
      privateKeyPem: pem,
      source: 'env',
    };
  }

  const persistentKeysPath = path.resolve(
    process.cwd(),
    '..',
    'goldpulselive_persistent_data',
    'ota',
    '.ota_signing_keys.json'
  );
  const candidateKeyFiles = dataDir
    ? [path.join(dataDir, '.ota_signing_keys.json')]
    : [
        ...(process.env.OTA_SIGNING_KEY_FILE?.trim()
          ? [path.resolve(process.env.OTA_SIGNING_KEY_FILE.trim())]
          : []),
        persistentKeysPath,
        DEFAULT_KEYS_PATH,
      ];
  const keysFile = candidateKeyFiles[0];
  for (const candidateFile of candidateKeyFiles) {
    if (!fs.existsSync(candidateFile)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(candidateFile, 'utf8'));
      const pem = normalizePrivateKeyPem(parsed?.privateKeyPem || '');
      if (pem) {
        const { publicKeySpkiB64, keyId } = spkiB64FromPrivateKey(pem);
        if (!dataDir) {
          writePublicKeyConfigIfNeeded(publicKeySpkiB64, keyId);
        }
        return {
          algorithm: 'SHA256withECDSA',
          curve: 'P-256',
          keyId,
          publicKeySpkiB64,
          privateKeyPem: pem,
          source: 'disk',
        };
      }
    } catch {
      // Try next candidate
    }
  }

  if (!dataDir && process.env.OTA_REQUIRE_PINNED_KEY === 'true') {
    throw new Error(
      `OTA_SIGNING_KEY_MISSING: refusing to auto-generate an unpinned OTA key when OTA_REQUIRE_PINNED_KEY=true. Place the pinned key at ${keysFile} (chmod 600).`
    );
  }

  const { privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'der' },
  });
  const { publicKeySpkiB64, keyId } = spkiB64FromPrivateKey(privateKey);
  fs.mkdirSync(path.dirname(keysFile), { recursive: true });
  const tmpFile = `${keysFile}.tmp_${process.pid}_${Date.now()}`;
  fs.writeFileSync(
    tmpFile,
    JSON.stringify(
      {
        algorithm: 'SHA256withECDSA',
        curve: 'P-256',
        keyId,
        publicKeySpkiB64,
        privateKeyPem: privateKey,
        createdAt: new Date().toISOString(),
      },
      null,
      2
    ),
    { mode: 0o600 }
  );
  fs.renameSync(tmpFile, keysFile);

  if (!dataDir) {
    writePublicKeyConfigIfNeeded(publicKeySpkiB64, keyId);
  }

  return {
    algorithm: 'SHA256withECDSA',
    curve: 'P-256',
    keyId,
    publicKeySpkiB64,
    privateKeyPem: privateKey,
    source: 'generated',
  };
}

export function buildCanonicalOtaSigningPayload(input: OtaCanonicalPayloadInput): string {
  const maxVc = Number.isFinite(Number(input.maxAndroidVersionCode))
    ? Math.max(0, Math.floor(Number(input.maxAndroidVersionCode)))
    : 0;
  return [
    'GoldPulse Live-OTA-V1',
    String(input.version).trim(),
    String(input.sha256).trim().toLowerCase(),
    String(Math.floor(Number(input.sizeBytes))),
    String(Math.floor(Number(input.minAndroidVersionCode))),
    String(maxVc),
  ].join('\n');
}

export function signOtaPayload(input: OtaCanonicalPayloadInput, privateKeyPem: string): string {
  const canonical = buildCanonicalOtaSigningPayload(input);
  const sig = crypto.sign('sha256', Buffer.from(canonical, 'utf8'), privateKeyPem);
  return sig.toString('base64');
}

export function verifyOtaPayloadSignature(
  input: OtaCanonicalPayloadInput,
  signatureB64: string,
  publicKeySpkiB64: string
): boolean {
  try {
    const canonical = buildCanonicalOtaSigningPayload(input);
    const pubDer = Buffer.from(publicKeySpkiB64.trim(), 'base64');
    const pubKey = crypto.createPublicKey({ key: pubDer, format: 'der', type: 'spki' });
    const sigBuf = Buffer.from(String(signatureB64 || '').trim(), 'base64');
    return crypto.verify('sha256', Buffer.from(canonical, 'utf8'), pubKey, sigBuf);
  } catch {
    return false;
  }
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildDeterministicZipBuffer(
  entries: Array<{ name: string; data: Buffer }>
): Buffer {
  const sorted = [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  // Fixed DOS timestamp (2026-01-01 00:00:00) for reproducible builds
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;

  for (const entry of sorted) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const rawBuf = entry.data;
    const uncompressedSize = rawBuf.length;
    const crc = crc32(rawBuf);
    const compressedBuf = zlib.deflateRawSync(rawBuf, { level: 6 });
    const useDeflate = compressedBuf.length < rawBuf.length;
    const method = useDeflate ? 8 : 0;
    const payloadBuf = useDeflate ? compressedBuf : rawBuf;
    const compressedSize = payloadBuf.length;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4); // version needed
    lfh.writeUInt16LE(0x0800, 6); // UTF-8 flag
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(dosTime, 10);
    lfh.writeUInt16LE(dosDate, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(compressedSize, 18);
    lfh.writeUInt32LE(uncompressedSize, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    const lfhOffset = offset;
    localParts.push(lfh, nameBuf, payloadBuf);
    offset += lfh.length + nameBuf.length + payloadBuf.length;

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4); // version made by
    cdh.writeUInt16LE(20, 6); // version needed
    cdh.writeUInt16LE(0x0800, 8); // UTF-8 flag
    cdh.writeUInt16LE(method, 10);
    cdh.writeUInt16LE(dosTime, 12);
    cdh.writeUInt16LE(dosDate, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(compressedSize, 20);
    cdh.writeUInt32LE(uncompressedSize, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(lfhOffset, 42);
    centralParts.push(cdh, nameBuf);
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(sorted.length, 8);
  eocd.writeUInt16LE(sorted.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

function sanitizeIndexHtmlForMobileBundle(rawHtml: string): string {
  const adsenseScriptRegex =
    /^[ \t]*<script\b[^>]*googlesyndication\.com\/pagead\/js\/adsbygoogle\.js[^>]*>\s*<\/script>[ \t]*\r?\n?/gim;
  const sanitized = rawHtml.replace(adsenseScriptRegex, '');
  if (/googlesyndication|adsbygoogle|pagead2|ca-pub-/i.test(sanitized)) {
    throw new Error('Residual AdSense reference detected in index.html; refusing to package OTA bundle');
  }
  return sanitized;
}

function shouldExcludeRelativePath(relPosix: string): boolean {
  const lower = relPosix.toLowerCase();
  if (!lower || lower.startsWith('uploads/') || lower === 'uploads') return true;
  if (lower.startsWith('.env') || lower.includes('/.env')) return true;
  if (FORBIDDEN_ROOT_FILES.has(lower)) return true;
  if (lower.endsWith('-sitemap.xml') || lower.endsWith('.map')) return true;
  for (const ext of FORBIDDEN_NATIVE_EXTENSIONS) {
    if (lower.endsWith(ext)) return true;
  }
  return false;
}

export async function createSignedWebBundleFromDir(opts: {
  sourceDir: string;
  outZipPath: string;
  version: string;
  minAndroidVersionCode: number;
  maxAndroidVersionCode?: number;
  keys: OtaSigningKeys;
}): Promise<{
  sizeBytes: number;
  sha256: string;
  fileCount: number;
  signature: string;
  keyId: string;
  publicKeySpkiB64: string;
}> {
  const indexFile = path.join(opts.sourceDir, 'index.html');
  if (!fs.existsSync(indexFile)) {
    throw new Error(`Missing index.html in sourceDir: ${opts.sourceDir}`);
  }

  const entries: Array<{ name: string; data: Buffer }> = [];
  const walk = (dir: string) => {
    for (const dirent of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, dirent.name);
      const rel = path.relative(opts.sourceDir, fullPath).replace(/\\/g, '/');
      if (shouldExcludeRelativePath(rel)) continue;
      if (dirent.isDirectory()) {
        walk(fullPath);
      } else if (dirent.isFile()) {
        if (rel === 'index.html') {
          const cleanHtml = sanitizeIndexHtmlForMobileBundle(fs.readFileSync(fullPath, 'utf8'));
          entries.push({ name: rel, data: Buffer.from(cleanHtml, 'utf8') });
        } else {
          entries.push({ name: rel, data: fs.readFileSync(fullPath) });
        }
      }
    }
  };
  walk(opts.sourceDir);

  entries.push({
    name: 'ota-bundle-meta.json',
    data: Buffer.from(
      JSON.stringify(
        {
          version: String(opts.version).trim(),
          minAndroidVersionCode: Math.floor(Number(opts.minAndroidVersionCode)),
          maxAndroidVersionCode: Math.max(0, Math.floor(Number(opts.maxAndroidVersionCode || 0))),
          builtAt: new Date().toISOString(),
        },
        null,
        2
      ),
      'utf8'
    ),
  });

  const zipBuf = buildDeterministicZipBuffer(entries);
  fs.mkdirSync(path.dirname(opts.outZipPath), { recursive: true });
  const tmpZip = `${opts.outZipPath}.tmp_${process.pid}_${Date.now()}`;
  fs.writeFileSync(tmpZip, zipBuf);
  fs.renameSync(tmpZip, opts.outZipPath);

  const sha256 = crypto.createHash('sha256').update(zipBuf).digest('hex').toLowerCase();
  const sizeBytes = zipBuf.length;
  const signature = signOtaPayload(
    {
      version: opts.version,
      sha256,
      sizeBytes,
      minAndroidVersionCode: opts.minAndroidVersionCode,
      maxAndroidVersionCode: opts.maxAndroidVersionCode || 0,
    },
    opts.keys.privateKeyPem
  );

  // Cryptographic self-verification before releasing artifact
  const verified = verifyOtaPayloadSignature(
    {
      version: opts.version,
      sha256,
      sizeBytes,
      minAndroidVersionCode: opts.minAndroidVersionCode,
      maxAndroidVersionCode: opts.maxAndroidVersionCode || 0,
    },
    signature,
    opts.keys.publicKeySpkiB64
  );
  if (!verified) {
    try {
      fs.rmSync(opts.outZipPath, { force: true });
    } catch {
      // ignore cleanup error
    }
    throw new Error('OTA bundle ECDSA self-verification failed; artifact discarded.');
  }

  return {
    sizeBytes,
    sha256,
    fileCount: entries.length,
    signature,
    keyId: opts.keys.keyId,
    publicKeySpkiB64: opts.keys.publicKeySpkiB64,
  };
}
