import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { spawn } from 'node:child_process';
import { MULTILINGUAL_STORE_DATA } from './build-multilingual-store-pack.mjs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9247;
const root = process.cwd();
const outBase = path.join(root, 'resources', 'stores', 'localized');
const emblemB64 = fs.readFileSync(path.join(root, 'public', 'brand', 'goldpulselive-emblem.png')).toString('base64');

const RAW_ROUTES = [
  { id: '01-live-gold-karats', path: '/', scrollSelector: null, scrollOffsetY: 0 },
  { id: '02-egypt-sagha-gap', path: '/', scrollSelector: 'section[aria-label*="الفجوة"], section[aria-label*="Gap"]', scrollOffsetY: -65 },
  { id: '03-live-chart-technical', path: '/technical-analysis', scrollSelector: null, scrollOffsetY: 0 },
  { id: '04-calculators-bullion-zakat', path: '/tools', scrollSelector: null, scrollOffsetY: 160 },
  { id: '05-global-63-countries', path: '/gold-prices/saudi-arabia', scrollSelector: null, scrollOffsetY: 280 },
  { id: '06-live-portfolio-alerts', path: '/portfolio', scrollSelector: null, scrollOffsetY: 0 },
];

const FORMATS_PRIMARY = [
  { name: 'ios-6.9', width: 1320, height: 2868, phoneW: 1090, phoneH: 2120, titlePx: 62, subPx: 32, badgePx: 26 },
  { name: 'ios-6.5', width: 1284, height: 2778, phoneW: 1058, phoneH: 2050, titlePx: 60, subPx: 31, badgePx: 25 },
  { name: 'android', width: 1080, height: 1920, phoneW: 840, phoneH: 1360, titlePx: 46, subPx: 24, badgePx: 20 },
];

const FORMATS_GLOBAL = [
  { name: 'ios-6.9', width: 1320, height: 2868, phoneW: 1090, phoneH: 2120, titlePx: 62, subPx: 32, badgePx: 26 },
  { name: 'android', width: 1080, height: 1920, phoneW: 840, phoneH: 1360, titlePx: 46, subPx: 24, badgePx: 20 },
];

const FONT_CSS = `<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@700;800;900&family=Noto+Sans+Devanagari:wght@700;800;900&family=Noto+Sans+SC:wght@700;900&family=Plus+Jakarta+Sans:wght@700;800&display=swap" rel="stylesheet" />`;

function fontFamilyFor(localeKey) {
  if (localeKey === 'ar') return "'Cairo', 'Segoe UI', Tahoma, sans-serif";
  if (localeKey === 'hi-IN') return "'Noto Sans Devanagari', 'Segoe UI', sans-serif";
  if (localeKey === 'zh-CN') return "'Noto Sans SC', 'Microsoft YaHei', sans-serif";
  return "'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
}

function buildFrameHtml(localeKey, loc, shot, fmt, rawImgBase64) {
  const ff = fontFamilyFor(localeKey);
  return `<!DOCTYPE html>
<html lang="${localeKey}" dir="${loc.dir}">
<head>
<meta charset="utf-8" />
${FONT_CSS}
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${fmt.width}px; height: ${fmt.height}px; overflow: hidden;
    font-family: ${ff};
    background:
      radial-gradient(circle at 18% 12%, rgba(243, 214, 130, 0.42) 0%, rgba(255,255,255,0) 46%),
      radial-gradient(circle at 86% 22%, rgba(16, 185, 129, 0.14) 0%, rgba(255,255,255,0) 44%),
      linear-gradient(165deg, #FFFDF8 0%, #F7F1E2 48%, #EFE4C8 100%);
    color: #151412;
  }
  .canvas {
    width: 100%; height: 100%;
    display: flex; flex-direction: column; align-items: center; justify-content: space-between;
    padding: ${Math.round(fmt.height * 0.034)}px ${Math.round(fmt.width * 0.055)}px 0;
  }
  .header {
    width: 100%; text-align: center;
    display: flex; flex-direction: column; align-items: center;
    gap: ${Math.round(fmt.height * 0.011)}px;
  }
  .badge {
    display: inline-flex; align-items: center; gap: 12px;
    padding: 11px 28px; border-radius: 999px;
    font-size: ${fmt.badgePx}px; font-weight: 800; color: #241905;
    background: linear-gradient(135deg, #FCEEB5 0%, #DFB349 52%, #C48F22 100%);
    box-shadow: 0 10px 26px rgba(184, 134, 28, 0.26), inset 0 2px 2px rgba(255,255,255,0.85);
    border: 2px solid rgba(255, 252, 240, 0.85);
  }
  .dot { width: 13px; height: 13px; border-radius: 999px; background: #10B981; box-shadow: 0 0 12px rgba(16,185,129,0.9); }
  h1 {
    font-size: ${fmt.titlePx}px; font-weight: 900; line-height: 1.22; color: #161513;
    max-width: 96%; text-shadow: 0 2px 10px rgba(255,255,255,0.8);
  }
  p.sub {
    font-size: ${fmt.subPx}px; font-weight: 700; line-height: 1.4; color: #574E3B; max-width: 92%;
  }
  .phone-wrap {
    width: ${fmt.phoneW}px; height: ${fmt.phoneH}px;
    margin-top: ${Math.round(fmt.height * 0.016)}px;
    padding: 18px 18px 0 18px;
    border-radius: 68px 68px 0 0;
    background: linear-gradient(145deg, #FBF2D5 0%, #CFA03B 35%, #8D6517 65%, #F2D788 100%);
    box-shadow: 0 -8px 40px rgba(154, 112, 22, 0.22), 0 26px 70px rgba(24, 19, 10, 0.25);
  }
  .phone-bezel {
    width: 100%; height: 100%; border-radius: 54px 54px 0 0;
    background: #101012; padding: 14px 14px 0 14px; overflow: hidden; position: relative;
  }
  .notch {
    position: absolute; top: 24px; left: 50%; transform: translateX(-50%);
    width: 210px; height: 36px; border-radius: 999px; background: #0B0B0D; z-index: 5;
  }
  .screen { width: 100%; height: 100%; border-radius: 42px 42px 0 0; overflow: hidden; background: #FAF8F3; }
  .screen img { width: 100%; height: 100%; object-fit: cover; object-position: top center; display: block; }
</style>
</head>
<body>
  <div class="canvas">
    <div class="header">
      <div class="badge"><span class="dot"></span><span>${shot.badge}</span></div>
      <h1>${shot.title}</h1>
      <p class="sub">${shot.subtitle}</p>
    </div>
    <div class="phone-wrap">
      <div class="phone-bezel">
        <div class="notch"></div>
        <div class="screen"><img src="data:image/png;base64,${rawImgBase64}" /></div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function buildFeatureBannerHtml(localeKey, loc) {
  const ff = fontFamilyFor(localeKey);
  const b = loc.banner;
  return `<!DOCTYPE html>
<html lang="${localeKey}" dir="${loc.dir}">
<head>
<meta charset="utf-8" />
${FONT_CSS}
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1024px; height: 500px; overflow: hidden;
    font-family: ${ff};
    background:
      radial-gradient(circle at 18% 22%, rgba(16, 185, 129, 0.14) 0%, rgba(255,255,255,0) 44%),
      radial-gradient(circle at 82% 25%, rgba(212, 169, 68, 0.28) 0%, rgba(255,255,255,0) 48%),
      linear-gradient(135deg, #FFFDF8 0%, #F7EFE0 55%, #EFE3C7 100%);
    color: #141416;
  }
  .wrap { width: 100%; height: 100%; display: flex; align-items: center; justify-content: space-between; padding: 0 64px; gap: 44px; }
  .copy { flex: 1; display: flex; flex-direction: column; gap: 16px; }
  .pill {
    display: inline-flex; align-items: center; gap: 10px; align-self: flex-start;
    padding: 8px 20px; border-radius: 999px; font-size: 20px; font-weight: 800; color: #064E3B;
    background: rgba(255,255,255,0.88); border: 2px solid rgba(16,185,129,0.45);
  }
  .dot { width: 11px; height: 11px; border-radius: 999px; background: #10B981; box-shadow: 0 0 10px #10B981; }
  h1 { font-size: 56px; font-weight: 900; line-height: 1.15; color: #121214; }
  .gold { background: linear-gradient(135deg, #B8860B 0%, #DFB349 50%, #8A5D08 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
  p { font-size: 26px; font-weight: 700; line-height: 1.4; color: #4A4438; }
  .domain { font-size: 20px; font-weight: 900; letter-spacing: 0.05em; color: #7B5610; direction: ltr; align-self: flex-start; }
  .logo-box { width: 280px; height: 280px; flex-shrink: 0; filter: drop-shadow(0 24px 44px rgba(18,14,6,0.28)); }
  .logo-box img { width: 100%; height: 100%; object-fit: contain; }
</style>
</head>
<body>
  <div class="wrap">
    <div class="copy">
      <div class="pill"><span class="dot"></span><span>${b.pill}</span></div>
      <h1>${b.titleStart}<span class="gold">${b.titleGold}</span></h1>
      <p>${b.subtitle}</p>
      <div class="domain">GOLDPULSELIVE.COM</div>
    </div>
    <div class="logo-box"><img src="data:image/png;base64,${emblemB64}" /></div>
  </div>
</body>
</html>`;
}

async function waitForCdp() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      if (r.ok) {
        const list = await r.json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('CDP timeout');
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function main() {
  const scratch = 'C:/Users/ahmed_2znamve/.gemini/antigravity/brain/f6cc22b4-4ac3-4a3a-ad57-f9191afc45d1/scratch';
  const profile = path.join(scratch, 'chrome-multilocale-profile');
  fs.mkdirSync(profile, { recursive: true });
  fs.mkdirSync(outBase, { recursive: true });

  const chrome = spawn(CHROME_PATH, ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });

  try {
    const wsUrl = await waitForCdp();
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const m = JSON.parse(String(ev.data));
      if (m.id && pending.has(m.id)) {
        const { res, rej } = pending.get(m.id);
        pending.delete(m.id);
        m.error ? rej(new Error(m.error.message)) : res(m.result);
      }
    };
    const send = (method, params = {}) => new Promise((res, rej) => {
      const cid = ++id;
      pending.set(cid, { res, rej });
      ws.send(JSON.stringify({ id: cid, method, params }));
    });
    await send('Page.enable');
    await send('Runtime.enable');

    // Step 1: Capture live Arabic & live English raw UI screens from https://goldpulselive.com
    const rawByLang = { ar: {}, en: {} };
    for (const langMode of ['ar', 'en']) {
      await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 860, deviceScaleFactor: 3, mobile: true });
      for (const route of RAW_ROUTES) {
        const prefix = langMode === 'en' ? '/en' : '';
        const targetPath = route.path === '/' ? (prefix || '/') : `${prefix}${route.path}`;
        await send('Page.navigate', { url: `https://goldpulselive.com${targetPath}` });
        await sleep(5000);
        await send('Runtime.evaluate', {
          expression: `(() => {
            try {
              localStorage.setItem('goldprice_push_prompt_dismissed_at', String(Date.now()));
              localStorage.setItem('goldpulse_push_prompt_dismissed', '1');
              localStorage.setItem('goldprice_cookie_consent_v1', 'accepted');
            } catch {}
            document.querySelectorAll('button').forEach((b) => {
              const t = (b.textContent || '').trim();
              if (['لاحقاً','Later','موافق','قبول الكل','Accept','Close','إغلاق'].includes(t)) { try { b.click(); } catch {} }
            });
            document.querySelectorAll('div').forEach((d) => {
              const txt = d.textContent || '';
              if ((txt.includes('تفعيل إشعارات') || txt.includes('Enable Push') || txt.includes('Enable Notifications')) && getComputedStyle(d).position === 'fixed') {
                d.style.display = 'none';
              }
            });
            const sel = ${JSON.stringify(route.scrollSelector)};
            if (sel) {
              const el = document.querySelector(sel);
              if (el) {
                const y = el.getBoundingClientRect().top + window.scrollY + (${route.scrollOffsetY});
                window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
              }
            } else {
              window.scrollTo(0, ${route.scrollOffsetY || 0});
            }
          })()`,
        });
        await sleep(1200);
        const { data } = await send('Page.captureScreenshot', { format: 'png' });
        rawByLang[langMode][route.id] = data;
        console.log(`CAPTURED_RAW_${langMode.toUpperCase()}=${route.id}`);
      }
    }

    // Step 2: Render localized Feature Graphic + Screenshots for all 10 languages
    let totalPngs = 0;
    for (const [localeKey, loc] of Object.entries(MULTILINGUAL_STORE_DATA)) {
      const locDir = path.join(outBase, localeKey);
      fs.mkdirSync(locDir, { recursive: true });

      // 2A. Feature Graphic 1024x500 (opaque RGB)
      await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 500, deviceScaleFactor: 1, mobile: false });
      const tmpBanner = path.join(scratch, `fg_${localeKey}.html`);
      fs.writeFileSync(tmpBanner, buildFeatureBannerHtml(localeKey, loc), 'utf-8');
      await send('Page.navigate', { url: 'file:///' + tmpBanner.replace(/\\/g, '/') });
      await sleep(700);
      const bShot = await send('Page.captureScreenshot', { format: 'png' });
      await sharp(Buffer.from(bShot.data, 'base64')).removeAlpha().png({ compressionLevel: 9 }).toFile(path.join(locDir, 'feature-graphic-1024x500.png'));
      fs.unlinkSync(tmpBanner);
      totalPngs++;

      // 2B. Screenshots (6 per format)
      const formats = localeKey === 'ar' || localeKey === 'en-US' ? FORMATS_PRIMARY : FORMATS_GLOBAL;
      const rawSet = localeKey === 'ar' ? rawByLang.ar : rawByLang.en;

      for (const fmt of formats) {
        const fmtDir = path.join(locDir, fmt.name);
        fs.mkdirSync(fmtDir, { recursive: true });
        await send('Emulation.setDeviceMetricsOverride', { width: fmt.width, height: fmt.height, deviceScaleFactor: 1, mobile: false });
        for (const shot of loc.shots) {
          const tmpHtml = path.join(scratch, `sc_${localeKey}_${fmt.name}_${shot.id}.html`);
          fs.writeFileSync(tmpHtml, buildFrameHtml(localeKey, loc, shot, fmt, rawSet[shot.id]), 'utf-8');
          await send('Page.navigate', { url: 'file:///' + tmpHtml.replace(/\\/g, '/') });
          await sleep(550);
          const sShot = await send('Page.captureScreenshot', { format: 'png' });
          await sharp(Buffer.from(sShot.data, 'base64')).removeAlpha().png({ compressionLevel: 9 }).toFile(path.join(fmtDir, `${shot.id}.png`));
          fs.unlinkSync(tmpHtml);
          totalPngs++;
        }
      }
      console.log(`LOCALE_RENDERED=${localeKey}`);
    }

    ws.close();
    console.log(`ALL_MULTILINGUAL_VISUALS_COMPLETE=OK TOTAL_FILES=${totalPngs}`);
  } finally {
    try { chrome.kill(); } catch {}
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
