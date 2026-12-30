import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const root = process.cwd();
const masterLogoPath = path.join(root, 'public', 'brand', 'goldpulselive-master-logo.jpg');
const masterBuf = fs.readFileSync(masterLogoPath);

async function buildMaskedBuffer(size = 1024, radiusRatio = 0.22, withGoldBorder = false) {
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

  const composites = [{ input: maskSvg, blend: 'dest-in' }];
  if (withGoldBorder) {
    const strokeW = Math.max(2, Math.round(size * 0.012));
    const half = strokeW / 2;
    const borderSvg = Buffer.from(
      `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">` +
        `<defs><linearGradient id="gb" x1="0" y1="0" x2="1" y2="1">` +
        `<stop offset="0%" stop-color="#F7DF8B" stop-opacity="0.72"/>` +
        `<stop offset="50%" stop-color="#D4AF37" stop-opacity="0.45"/>` +
        `<stop offset="100%" stop-color="#10B981" stop-opacity="0.55"/>` +
        `</linearGradient></defs>` +
        `<rect x="${half}" y="${half}" width="${size - strokeW}" height="${size - strokeW}" rx="${radius}" ry="${radius}" fill="none" stroke="url(#gb)" stroke-width="${strokeW}"/>` +
        `</svg>`
    );
    composites.push({ input: borderSvg, blend: 'over' });
  }

  return sharp(full).composite(composites).png({ compressionLevel: 9 }).toBuffer();
}

async function buildOpaqueStoreIconBuffer(size = 1024) {
  return sharp(masterBuf)
    .resize(size, size, { fit: 'cover', kernel: 'lanczos3' })
    .flatten({ background: { r: 5, g: 6, b: 8 } })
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
  const outBuf =
    format === 'webp'
      ? await p.webp({ quality: 95 }).toBuffer()
      : await p.png({ compressionLevel: 9 }).toBuffer();
  fs.writeFileSync(outPath, outBuf);
}

async function buildPaddedCanvas(emblemBuf, canvasW, canvasH, emblemSize, outPath, opts = {}) {
  const { bg, opaque = false, withGlow = false } = opts;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const resized = await sharp(emblemBuf).resize(emblemSize, emblemSize, { kernel: 'lanczos3' }).png().toBuffer();
  const canvasBg = bg || { r: 0, g: 0, b: 0, alpha: 0 };

  const layers = [];
  if (withGlow) {
    const glowR = Math.round(emblemSize * 1.35);
    const glowSvg = Buffer.from(
      `<svg width="${canvasW}" height="${canvasH}" xmlns="http://www.w3.org/2000/svg">` +
        `<defs><radialGradient id="rg" cx="50%" cy="50%" r="50%">` +
        `<stop offset="0%" stop-color="#D4AF37" stop-opacity="0.22"/>` +
        `<stop offset="55%" stop-color="#10B981" stop-opacity="0.06"/>` +
        `<stop offset="100%" stop-color="#050608" stop-opacity="0"/>` +
        `</radialGradient></defs>` +
        `<circle cx="${Math.round(canvasW / 2)}" cy="${Math.round(canvasH / 2)}" r="${glowR}" fill="url(#rg)"/>` +
        `</svg>`
    );
    layers.push({ input: glowSvg, gravity: 'center' });
  }
  layers.push({ input: resized, gravity: 'center' });

  let p = sharp({
    create: { width: canvasW, height: canvasH, channels: 4, background: canvasBg },
  }).composite(layers);
  if (opaque && bg) p = p.flatten({ background: bg }).removeAlpha();
  const outBuf = await p.png({ compressionLevel: 9 }).toBuffer();
  fs.writeFileSync(outPath, outBuf);
}

async function main() {
  const pub = path.join(root, 'public');
  const resourcesDir = path.join(root, 'resources');
  const storesDir = path.join(resourcesDir, 'stores');
  // Match exact Obsidian OLED #050608 across iOS & Android shells
  const obsidianBg = { r: 5, g: 6, b: 8 };

  const cutout1024 = await buildMaskedBuffer(1024, 0.22, false);
  const splashEmblem1024 = await buildMaskedBuffer(1024, 0.24, true);
  const circle1024 = await buildMaskedBuffer(1024, 0.5, false);
  const circleBordered1024 = await buildMaskedBuffer(1024, 0.5, true);
  const opaque1024 = await buildOpaqueStoreIconBuffer(1024);

  // 1. Web Header, Footer & Brand Logo Cutouts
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
  await buildPaddedCanvas(opaque1024, 1024, 1024, 720, path.join(resourcesDir, 'icon-foreground.png'), {
    bg: obsidianBg,
    opaque: false,
  });
  const bg1024 = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: obsidianBg } })
    .png({ compressionLevel: 9 })
    .toBuffer();
  fs.writeFileSync(path.join(resourcesDir, 'icon-background.png'), bg1024);
  await buildPaddedCanvas(splashEmblem1024, 2732, 2732, 560, path.join(resourcesDir, 'splash.png'), {
    bg: obsidianBg,
    opaque: true,
    withGlow: true,
  });
  fs.copyFileSync(path.join(resourcesDir, 'splash.png'), path.join(resourcesDir, 'splash-dark.png'));

  // 4. iOS Xcode AppIcon + Both Splash.imageset AND Cache-Busting SplashGP.imageset
  const iosAssetsDir = path.join(root, 'ios', 'App', 'App', 'Assets.xcassets');
  const iosAppIconPath = path.join(iosAssetsDir, 'AppIcon.appiconset', 'AppIcon-512@2x.png');
  if (fs.existsSync(path.dirname(iosAppIconPath))) {
    fs.writeFileSync(iosAppIconPath, opaque1024);
  }

  if (fs.existsSync(iosAssetsDir)) {
    const splash1xPath = path.join(resourcesDir, '_tmp_ios_splash_1x.png');
    const splash2xPath = path.join(resourcesDir, '_tmp_ios_splash_2x.png');
    const splash3xPath = path.join(resourcesDir, '_tmp_ios_splash_3x.png');
    await buildPaddedCanvas(splashEmblem1024, 1366, 1366, 260, splash1xPath, { bg: obsidianBg, opaque: true, withGlow: true });
    await buildPaddedCanvas(splashEmblem1024, 2048, 2048, 390, splash2xPath, { bg: obsidianBg, opaque: true, withGlow: true });
    await buildPaddedCanvas(splashEmblem1024, 2732, 2732, 520, splash3xPath, { bg: obsidianBg, opaque: true, withGlow: true });

    const splashContentsJson = JSON.stringify(
      {
        images: [
          { idiom: 'universal', filename: 'Default@1x~universal~anyany.png', scale: '1x' },
          { idiom: 'universal', filename: 'Default@2x~universal~anyany.png', scale: '2x' },
          { idiom: 'universal', filename: 'Default@3x~universal~anyany.png', scale: '3x' },
          {
            appearances: [{ appearance: 'luminosity', value: 'dark' }],
            idiom: 'universal',
            scale: '1x',
            filename: 'Default@1x~universal~anyany-dark.png',
          },
          {
            appearances: [{ appearance: 'luminosity', value: 'dark' }],
            idiom: 'universal',
            scale: '2x',
            filename: 'Default@2x~universal~anyany-dark.png',
          },
          {
            appearances: [{ appearance: 'luminosity', value: 'dark' }],
            idiom: 'universal',
            scale: '3x',
            filename: 'Default@3x~universal~anyany-dark.png',
          },
        ],
        info: { version: 1, author: 'xcode' },
      },
      null,
      2
    );

    for (const setName of ['Splash.imageset', 'SplashGP.imageset']) {
      const setDir = path.join(iosAssetsDir, setName);
      fs.mkdirSync(setDir, { recursive: true });
      fs.writeFileSync(path.join(setDir, 'Contents.json'), splashContentsJson, 'utf8');
      fs.copyFileSync(splash1xPath, path.join(setDir, 'Default@1x~universal~anyany.png'));
      fs.copyFileSync(splash1xPath, path.join(setDir, 'Default@1x~universal~anyany-dark.png'));
      fs.copyFileSync(splash2xPath, path.join(setDir, 'Default@2x~universal~anyany.png'));
      fs.copyFileSync(splash2xPath, path.join(setDir, 'Default@2x~universal~anyany-dark.png'));
      fs.copyFileSync(splash3xPath, path.join(setDir, 'Default@3x~universal~anyany.png'));
      fs.copyFileSync(splash3xPath, path.join(setDir, 'Default@3x~universal~anyany-dark.png'));

      for (const stale of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
        const stalePath = path.join(setDir, stale);
        if (fs.existsSync(stalePath)) fs.unlinkSync(stalePath);
      }
    }

    fs.unlinkSync(splash1xPath);
    fs.unlinkSync(splash2xPath);
    fs.unlinkSync(splash3xPath);
  }

  // 5. Android Mipmap Launcher Icons + All Drawable Splash Screens + Android 12+ SplashScreen Icon
  const androidRes = path.join(root, 'android', 'app', 'src', 'main', 'res');
  if (fs.existsSync(androidRes)) {
    // Remove stale default Android green-robot vector drawables from initial Capacitor template
    for (const staleRel of [
      path.join('drawable-v24', 'ic_launcher_foreground.xml'),
      path.join('drawable', 'ic_launcher_background.xml'),
    ]) {
      const staleFull = path.join(androidRes, staleRel);
      if (fs.existsSync(staleFull)) fs.unlinkSync(staleFull);
    }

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
        `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#050608</color>\n</resources>\n`,
        'utf8'
      );
    }

    // Android 12+ (Theme.SplashScreen) 288x288 icon with 184x184 inner safe circle
    await buildPaddedCanvas(
      circleBordered1024,
      288,
      288,
      184,
      path.join(androidRes, 'drawable-nodpi', 'splash_icon.png'),
      { opaque: false }
    );

    // All 25 Android Capacitor SplashScreen drawables on #050608 Obsidian OLED
    const androidSplashes = [
      { dir: 'drawable', w: 480, h: 800, logo: 168 },
      { dir: 'drawable-night', w: 480, h: 800, logo: 168 },
      { dir: 'drawable-port-ldpi', w: 240, h: 320, logo: 88 },
      { dir: 'drawable-port-mdpi', w: 320, h: 480, logo: 118 },
      { dir: 'drawable-port-hdpi', w: 480, h: 800, logo: 176 },
      { dir: 'drawable-port-xhdpi', w: 720, h: 1280, logo: 256 },
      { dir: 'drawable-port-xxhdpi', w: 960, h: 1600, logo: 340 },
      { dir: 'drawable-port-xxxhdpi', w: 1280, h: 1920, logo: 430 },
      { dir: 'drawable-port-night-ldpi', w: 240, h: 320, logo: 88 },
      { dir: 'drawable-port-night-mdpi', w: 320, h: 480, logo: 118 },
      { dir: 'drawable-port-night-hdpi', w: 480, h: 800, logo: 176 },
      { dir: 'drawable-port-night-xhdpi', w: 720, h: 1280, logo: 256 },
      { dir: 'drawable-port-night-xxhdpi', w: 960, h: 1600, logo: 340 },
      { dir: 'drawable-port-night-xxxhdpi', w: 1280, h: 1920, logo: 430 },
      { dir: 'drawable-land-ldpi', w: 320, h: 240, logo: 88 },
      { dir: 'drawable-land-mdpi', w: 480, h: 320, logo: 118 },
      { dir: 'drawable-land-hdpi', w: 800, h: 480, logo: 168 },
      { dir: 'drawable-land-xhdpi', w: 1280, h: 720, logo: 240 },
      { dir: 'drawable-land-xxhdpi', w: 1600, h: 960, logo: 310 },
      { dir: 'drawable-land-xxxhdpi', w: 1920, h: 1280, logo: 390 },
      { dir: 'drawable-land-night-ldpi', w: 320, h: 240, logo: 88 },
      { dir: 'drawable-land-night-mdpi', w: 480, h: 320, logo: 118 },
      { dir: 'drawable-land-night-hdpi', w: 800, h: 480, logo: 168 },
      { dir: 'drawable-land-night-xhdpi', w: 1280, h: 720, logo: 240 },
      { dir: 'drawable-land-night-xxhdpi', w: 1600, h: 960, logo: 310 },
      { dir: 'drawable-land-night-xxxhdpi', w: 1920, h: 1280, logo: 390 },
    ];
    for (const s of androidSplashes) {
      await buildPaddedCanvas(
        splashEmblem1024,
        s.w,
        s.h,
        s.logo,
        path.join(androidRes, s.dir, 'splash.png'),
        { bg: obsidianBg, opaque: true, withGlow: true }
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
  console.log(
    'BRAND_ASSETS_ALL_PLATFORMS_AND_SPLASHES_OK',
    JSON.stringify({ appStoreIcon: { w: meta.width, h: meta.height, channels: meta.channels, hasAlpha: meta.hasAlpha } })
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
