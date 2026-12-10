import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const root = process.cwd();
const emblemSvgPath = path.join(root, 'public', 'brand', 'goldpulselive-emblem.svg');
const ogSvgPath = path.join(root, 'public', 'brand', 'goldpulselive-og.svg');

const emblemSvg = fs.readFileSync(emblemSvgPath);
const ogSvg = fs.readFileSync(ogSvgPath);

async function buildIcon(size, outPath, opts = {}) {
  const { bg, format = 'png' } = opts;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  let pipeline = sharp(emblemSvg, { density: 300 }).resize(size, size, { fit: 'contain', background: bg || { r: 0, g: 0, b: 0, alpha: 0 } });
  if (bg) {
    pipeline = pipeline.flatten({ background: bg });
  }
  if (format === 'webp') {
    await pipeline.webp({ quality: 92 }).toFile(outPath);
  } else {
    await pipeline.png({ compressionLevel: 9 }).toFile(outPath);
  }
}

async function buildIco(png32Path, outIcoPath) {
  const pngBuf = fs.readFileSync(png32Path);
  // Standard single-image PNG-in-ICO container (supported by all modern browsers & Windows)
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(1, 4); // count = 1

  const entry = Buffer.alloc(16);
  entry.writeUInt8(32, 0); // width
  entry.writeUInt8(32, 1); // height
  entry.writeUInt8(0, 2);  // color count
  entry.writeUInt8(0, 3);  // reserved
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(32, 6); // bit count
  entry.writeUInt32LE(pngBuf.length, 8); // bytes in res
  entry.writeUInt32LE(22, 12); // image offset

  fs.writeFileSync(outIcoPath, Buffer.concat([header, entry, pngBuf]));
}

async function buildPaddedCanvasIcon(size, emblemSize, outPath, opts = {}) {
  const { bg, opaque = false } = opts;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const emblemPng = await sharp(emblemSvg, { density: 300 })
    .resize(emblemSize, emblemSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const canvasBg = bg || { r: 0, g: 0, b: 0, alpha: 0 };
  let pipeline = sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: canvasBg,
    },
  }).composite([{ input: emblemPng, gravity: 'center' }]);

  if (opaque && bg) {
    pipeline = pipeline.flatten({ background: bg }).removeAlpha();
  }
  await pipeline.png({ compressionLevel: 9 }).toFile(outPath);
}

async function main() {
  const pub = path.join(root, 'public');
  const resourcesDir = path.join(root, 'resources');
  const storesDir = path.join(resourcesDir, 'stores');
  const whiteBg = { r: 255, g: 255, b: 255 };
  const darkBg = { r: 18, g: 16, b: 12 };
  const ogBg = { r: 255, g: 253, b: 247 };

  // Pure transparent emblem cutouts
  await buildIcon(512, path.join(pub, 'brand', 'goldpulselive-emblem.png'));
  await buildIcon(512, path.join(pub, 'brand', 'goldpulselive-emblem.webp'), { format: 'webp' });
  await buildIcon(128, path.join(pub, 'brand', 'goldpulselive-emblem-sm.webp'), { format: 'webp' });

  // Editorial cover seal & legacy fallback asset aliases (replaced with new GoldPulse Live emblem!)
  await buildIcon(128, path.join(pub, 'assets', 'goldprice', 'goldprice-gp-icon-sm.webp'), { format: 'webp' });
  await buildIcon(256, path.join(pub, 'assets', 'goldprice', 'processed', 'goldprice-gp-icon.png'));

  // Favicons & PWA App Icons on pure luminous white
  await buildIcon(16, path.join(pub, 'favicon-16x16.png'));
  await buildIcon(32, path.join(pub, 'favicon-32x32.png'));
  await buildIcon(48, path.join(pub, 'favicon-48x48.png'));
  await buildIco(path.join(pub, 'favicon-32x32.png'), path.join(pub, 'favicon.ico'));
  await buildIcon(180, path.join(pub, 'apple-touch-icon.png'), { bg: whiteBg });
  await buildIcon(192, path.join(pub, 'icon-192.png'), { bg: whiteBg });
  await buildIcon(512, path.join(pub, 'icon-512.png'), { bg: whiteBg });

  // Open Graph Share Banner (1200x630 Pure White & Radiant Gold)
  await sharp(ogSvg, { density: 180 })
    .resize(1200, 630)
    .png({ compressionLevel: 9 })
    .toFile(path.join(pub, 'og-goldpulselive.png'));

  await sharp(ogSvg, { density: 180 })
    .resize(1200, 630)
    .webp({ quality: 92 })
    .toFile(path.join(pub, 'og-goldpulselive.webp'));

  // Capacitor Assets Source Pack (resources/ for @capacitor/assets generate --ios --android)
  await buildPaddedCanvasIcon(1024, 860, path.join(resourcesDir, 'icon.png'), { bg: whiteBg, opaque: true });
  await buildIcon(1024, path.join(resourcesDir, 'icon-only.png'));
  await buildPaddedCanvasIcon(1024, 660, path.join(resourcesDir, 'icon-foreground.png'));
  await sharp({
    create: { width: 1024, height: 1024, channels: 3, background: whiteBg },
  })
    .png({ compressionLevel: 9 })
    .toFile(path.join(resourcesDir, 'icon-background.png'));
  await buildPaddedCanvasIcon(2732, 640, path.join(resourcesDir, 'splash.png'), { bg: whiteBg, opaque: true });
  await buildPaddedCanvasIcon(2732, 640, path.join(resourcesDir, 'splash-dark.png'), { bg: darkBg, opaque: true });

  // Store Submission Icon & Feature Graphic Pack (Apple App Store, Google Play, Huawei AppGallery)
  await buildPaddedCanvasIcon(1024, 860, path.join(storesDir, 'app-store-icon-1024x1024.png'), {
    bg: whiteBg,
    opaque: true,
  });
  await buildPaddedCanvasIcon(512, 430, path.join(storesDir, 'google-play-icon-512x512.png'), {
    bg: whiteBg,
    opaque: true,
  });
  await buildPaddedCanvasIcon(512, 430, path.join(storesDir, 'huawei-appgallery-icon-512x512.png'), {
    bg: whiteBg,
    opaque: true,
  });
  await buildPaddedCanvasIcon(216, 182, path.join(storesDir, 'huawei-appgallery-icon-216x216.png'), {
    bg: whiteBg,
    opaque: true,
  });
  await sharp(ogSvg, { density: 180 })
    .resize(1024, 500, { fit: 'contain', background: ogBg })
    .flatten({ background: ogBg })
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toFile(path.join(storesDir, 'google-play-feature-graphic-1024x500.png'));

  console.log('BRAND_ASSETS_BUILT_OK');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
