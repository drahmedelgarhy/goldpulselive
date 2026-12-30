import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const root = process.cwd();
const masterLogoPath = path.join(root, 'public', 'brand', 'goldpulselive-master-logo.jpg');
const masterBuf = fs.readFileSync(masterLogoPath);

async function buildMaskedBuffer(size = 1024, radiusRatio = 0.22) {
  const radius = Math.round(size * radiusRatio);
  const maskSvg = Buffer.from(
    `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">` +
      `<rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="#ffffff"/>` +
      `</svg>`
  );

  const full = await sharp(masterBuf)
    .resize(size, size, { fit: 'cover', kernel: 'lanczos3' })
    .ensureAlpha()
    .png()
    .toBuffer();

  return sharp(full)
    .composite([{ input: maskSvg, blend: 'dest-in' }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function buildOpaqueStoreIconBuffer(size = 1024) {
  return sharp(masterBuf)
    .resize(size, size, { fit: 'cover', kernel: 'lanczos3' })
    .flatten({ background: { r: 8, g: 6, b: 4 } })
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
  const outBuf = format === 'webp' ? await p.webp({ quality: 95 }).toBuffer() : await p.png({ compressionLevel: 9 }).toBuffer();
  fs.writeFileSync(outPath, outBuf);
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
  const outBuf = await p.png({ compressionLevel: 9 }).toBuffer();
  fs.writeFileSync(outPath, outBuf);
}

async function main() {
  const pub = path.join(root, 'public');
  const resourcesDir = path.join(root, 'resources');
  const storesDir = path.join(resourcesDir, 'stores');
  const obsidianBg = { r: 8, g: 6, b: 4 };

  const cutout1024 = await buildMaskedBuffer(1024, 0.22);
  const circle1024 = await buildMaskedBuffer(1024, 0.5);
  const opaque1024 = await buildOpaqueStoreIconBuffer(1024);

  // 1. Web Header, Footer & Brand Logo Cutouts (True Transparent Squircle + High-Res SVG Wrapper)
  await writeResized(cutout1024, 512, path.join(pub, 'brand', 'goldpulselive-emblem.png'));
  await writeResized(cutout1024, 512, path.join(pub, 'brand', 'goldpulselive-emblem.webp'), { format: 'webp' });
  await writeResized(cutout1024, 160, path.join(pub, 'brand', 'goldpulselive-emblem-sm.webp'), { format: 'webp' });
  await writeResized(cutout1024, 512, path.join(pub, 'logo-goldpulselive.png'));

  const svgPng256 = await sharp(cutout1024).resize(256, 256, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();
  const svgWrapper =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">\n` +
    `  <image href="data:image/png;base64,${svgPng256.toString('base64')}" x="0" y="0" width="512" height="512" preserveAspectRatio="xMidYMid slice"/>\n` +
    `</svg>\n`;
  fs.writeFileSync(path.join(pub, 'brand', 'goldpulselive-emblem.svg'), svgWrapper, 'utf8');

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

  // 3. Capacitor Native Resources
  fs.mkdirSync(resourcesDir, { recursive: true });
  fs.writeFileSync(path.join(resourcesDir, 'icon.png'), opaque1024);
  fs.writeFileSync(path.join(resourcesDir, 'icon-only.png'), opaque1024);
  await buildPaddedCanvas(opaque1024, 1024, 720, path.join(resourcesDir, 'icon-foreground.png'), { bg: obsidianBg, opaque: false });
  const bg1024 = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: obsidianBg } })
    .png({ compressionLevel: 9 })
    .toBuffer();
  fs.writeFileSync(path.join(resourcesDir, 'icon-background.png'), bg1024);
  await buildPaddedCanvas(cutout1024, 2732, 680, path.join(resourcesDir, 'splash.png'), { bg: obsidianBg, opaque: true });
  await buildPaddedCanvas(cutout1024, 2732, 680, path.join(resourcesDir, 'splash-dark.png'), { bg: obsidianBg, opaque: true });

  // 4. iOS Xcode AppIcon (1024x1024 Opaque 3-channel RGB)
  const iosAppIconPath = path.join(root, 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset', 'AppIcon-512@2x.png');
  if (fs.existsSync(path.dirname(iosAppIconPath))) {
    fs.writeFileSync(iosAppIconPath, opaque1024);
  }

  // 5. Android Mipmap Launcher Icons (Legacy, Round & Adaptive Foreground/Background)
  const androidRes = path.join(root, 'android', 'app', 'src', 'main', 'res');
  if (fs.existsSync(androidRes)) {
    const mipmaps = [
      { dir: 'mipmap-ldpi', legacy: 36, adaptive: 81 },
      { dir: 'mipmap-mdpi', legacy: 48, adaptive: 108 },
      { dir: 'mipmap-hdpi', legacy: 72, adaptive: 162 },
      { dir: 'mipmap-xhdpi', legacy: 96, adaptive: 216 },
      { dir: 'mipmap-xxhdpi', legacy: 144, adaptive: 324 },
      { dir: 'mipmap-xxxhdpi', legacy: 192, adaptive: 432 },
    ];
    const fg1024 = fs.readFileSync(path.join(resourcesDir, 'icon-foreground.png'));
    for (const m of mipmaps) {
      const mDir = path.join(androidRes, m.dir);
      await writeResized(cutout1024, m.legacy, path.join(mDir, 'ic_launcher.png'));
      await writeResized(circle1024, m.legacy, path.join(mDir, 'ic_launcher_round.png'));
      await writeResized(fg1024, m.adaptive, path.join(mDir, 'ic_launcher_foreground.png'));
      await writeResized(bg1024, m.adaptive, path.join(mDir, 'ic_launcher_background.png'), { opaque: true });
    }
    const bgXml = path.join(androidRes, 'values', 'ic_launcher_background.xml');
    if (fs.existsSync(path.dirname(bgXml))) {
      fs.writeFileSync(
        bgXml,
        `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#080604</color>\n</resources>\n`,
        'utf8'
      );
    }
  }

  // 6. Store Submission Icons (Apple App Store opaque RGB, Google Play, Huawei AppGallery)
  fs.mkdirSync(storesDir, { recursive: true });
  fs.writeFileSync(path.join(storesDir, 'app-store-icon-1024x1024.png'), opaque1024);
  await writeResized(opaque1024, 512, path.join(storesDir, 'google-play-icon-512x512.png'), { opaque: true });
  await writeResized(opaque1024, 512, path.join(storesDir, 'huawei-appgallery-icon-512x512.png'), { opaque: true });
  await writeResized(opaque1024, 216, path.join(storesDir, 'huawei-appgallery-icon-216x216.png'), { opaque: true });

  const meta = await sharp(fs.readFileSync(path.join(storesDir, 'app-store-icon-1024x1024.png'))).metadata();
  console.log('BRAND_ASSETS_ALL_PLATFORMS_OK', JSON.stringify({ appStoreIcon: { w: meta.width, h: meta.height, channels: meta.channels, hasAlpha: meta.hasAlpha } }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
