import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const root = process.cwd();
const masterLogoPath = path.join(root, 'public', 'brand', 'goldpulselive-master-logo.jpg');

// Exact symmetrical crystal squircle bounds on 1024x1024 master image (excluding outer studio drop shadow)
const CROP_TIGHT = { left: 204, top: 199, width: 616, height: 616 };
const CROP_FULL_BLEED = { left: 178, top: 173, width: 668, height: 668 };

async function buildTransparentCutoutBuffer(size = 1024) {
  // Smooth squircle alpha mask matching the outer 3D crystal bevel cleanly (zero white corner artifacts)
  const radius = Math.round(size * 0.215);
  const maskSvg = Buffer.from(
    `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">` +
      `<rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="#ffffff"/>` +
      `</svg>`
  );

  const cropped = await sharp(masterLogoPath)
    .extract(CROP_TIGHT)
    .resize(size, size, { kernel: 'lanczos3' })
    .ensureAlpha()
    .png()
    .toBuffer();

  return sharp(cropped)
    .composite([{ input: maskSvg, blend: 'dest-in' }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function buildOpaqueStoreIconBuffer(size = 1024) {
  // Opaque 3-channel RGB (no alpha channel) for Apple App Store & full-bleed store listings
  return sharp(masterLogoPath)
    .extract(CROP_FULL_BLEED)
    .resize(size, size, { kernel: 'lanczos3' })
    .flatten({ background: { r: 250, g: 249, b: 246 } })
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function buildIco(png32Path, outIcoPath) {
  const pngBuf = fs.readFileSync(png32Path);
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);

  const entry = Buffer.alloc(16);
  entry.writeUInt8(32, 0);
  entry.writeUInt8(32, 1);
  entry.writeUInt8(0, 2);
  entry.writeUInt8(0, 3);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(pngBuf.length, 8);
  entry.writeUInt32LE(22, 12);

  fs.writeFileSync(outIcoPath, Buffer.concat([header, entry, pngBuf]));
}

async function writeResized(buf, size, outPath, opts = {}) {
  const { format = 'png', bg, opaque = false } = opts;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  let p = sharp(buf).resize(size, size, { kernel: 'lanczos3' });
  if (bg) p = p.flatten({ background: bg });
  if (opaque) p = p.removeAlpha();
  if (format === 'webp') {
    await p.webp({ quality: 94 }).toFile(outPath);
  } else {
    await p.png({ compressionLevel: 9 }).toFile(outPath);
  }
}

async function buildPaddedCanvas(emblemBuf, canvasSize, emblemSize, outPath, opts = {}) {
  const { bg, opaque = false } = opts;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const resized = await sharp(emblemBuf).resize(emblemSize, emblemSize, { kernel: 'lanczos3' }).png().toBuffer();
  const canvasBg = bg || { r: 0, g: 0, b: 0, alpha: 0 };
  let p = sharp({
    create: { width: canvasSize, height: canvasSize, channels: 4, background: canvasBg },
  }).composite([{ input: resized, gravity: 'center' }]);
  if (opaque && bg) p = p.flatten({ background: bg }).removeAlpha();
  await p.png({ compressionLevel: 9 }).toFile(outPath);
}

async function main() {
  const pub = path.join(root, 'public');
  const resourcesDir = path.join(root, 'resources');
  const storesDir = path.join(resourcesDir, 'stores');
  const whiteBg = { r: 255, g: 255, b: 255 };
  const marbleBg = { r: 250, g: 248, b: 244 };
  const darkBg = { r: 11, g: 11, b: 13 };

  const cutout1024 = await buildTransparentCutoutBuffer(1024);
  const opaque1024 = await buildOpaqueStoreIconBuffer(1024);

  // 1. Web Header, Footer & Brand Logo Cutouts (True Transparent Squircle!)
  await writeResized(cutout1024, 512, path.join(pub, 'brand', 'goldpulselive-emblem.png'));
  await writeResized(cutout1024, 512, path.join(pub, 'brand', 'goldpulselive-emblem.webp'), { format: 'webp' });
  await writeResized(cutout1024, 160, path.join(pub, 'brand', 'goldpulselive-emblem-sm.webp'), { format: 'webp' });
  await writeResized(cutout1024, 512, path.join(pub, 'logo-goldpulselive.png'));

  // Legacy editorial/seal aliases synced to new logo
  await writeResized(cutout1024, 128, path.join(pub, 'assets', 'goldprice', 'goldprice-gp-icon-sm.webp'), { format: 'webp' });
  await writeResized(cutout1024, 256, path.join(pub, 'assets', 'goldprice', 'processed', 'goldprice-gp-icon.png'));

  // 2. Favicons & PWA App Icons
  await writeResized(cutout1024, 16, path.join(pub, 'favicon-16x16.png'));
  await writeResized(cutout1024, 32, path.join(pub, 'favicon-32x32.png'));
  await writeResized(cutout1024, 48, path.join(pub, 'favicon-48x48.png'));
  await buildIco(path.join(pub, 'favicon-32x32.png'), path.join(pub, 'favicon.ico'));
  await writeResized(opaque1024, 180, path.join(pub, 'apple-touch-icon.png'), { opaque: true });
  await writeResized(cutout1024, 192, path.join(pub, 'icon-192.png'));
  await writeResized(cutout1024, 512, path.join(pub, 'icon-512.png'));

  // 3. Capacitor Native Assets (resources/ for @capacitor/assets generate --ios --android)
  fs.mkdirSync(resourcesDir, { recursive: true });
  fs.writeFileSync(path.join(resourcesDir, 'icon.png'), opaque1024);
  fs.writeFileSync(path.join(resourcesDir, 'icon-only.png'), cutout1024);
  // Safe-zone Android Adaptive Icon foreground (66% inside 1024x1024 so round/squircle launchers never clip crystal bezel)
  await buildPaddedCanvas(cutout1024, 1024, 672, path.join(resourcesDir, 'icon-foreground.png'));
  await sharp({
    create: { width: 1024, height: 1024, channels: 3, background: marbleBg },
  })
    .png({ compressionLevel: 9 })
    .toFile(path.join(resourcesDir, 'icon-background.png'));
  await buildPaddedCanvas(cutout1024, 2732, 680, path.join(resourcesDir, 'splash.png'), { bg: whiteBg, opaque: true });
  await buildPaddedCanvas(cutout1024, 2732, 680, path.join(resourcesDir, 'splash-dark.png'), { bg: darkBg, opaque: true });

  // 4. Store Submission Icons (Apple App Store opaque RGB, Google Play, Huawei AppGallery)
  fs.mkdirSync(storesDir, { recursive: true });
  fs.writeFileSync(path.join(storesDir, 'app-store-icon-1024x1024.png'), opaque1024);
  await writeResized(opaque1024, 512, path.join(storesDir, 'google-play-icon-512x512.png'), { opaque: true });
  await writeResized(opaque1024, 512, path.join(storesDir, 'huawei-appgallery-icon-512x512.png'), { opaque: true });
  await writeResized(opaque1024, 216, path.join(storesDir, 'huawei-appgallery-icon-216x216.png'), { opaque: true });

  const meta = await sharp(path.join(storesDir, 'app-store-icon-1024x1024.png')).metadata();
  console.log('BRAND_ASSETS_BUILT_OK', JSON.stringify({ appStoreIcon: { w: meta.width, h: meta.height, channels: meta.channels, hasAlpha: meta.hasAlpha } }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
