import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import sharp from 'sharp';
import { spawn } from 'node:child_process';
import { MULTILINGUAL_STORE_DATA } from './build-multilingual-store-pack.mjs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9254;
const LOCAL_PORT = 19488;

const root = process.cwd();
const outBase = path.join(root, 'resources', 'stores', 'localized');
const scratch = 'C:/Users/ahmed_2znamve/.gemini/antigravity/brain/f6cc22b4-4ac3-4a3a-ad57-f9191afc45d1/scratch';
const iosDistDir = path.join(scratch, 'ios-live-dist');
const threeDir = path.join(scratch, 'three');
const emblemB64 = fs.readFileSync(path.join(root, 'public', 'brand', 'goldpulselive-emblem.png')).toString('base64');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.json': 'application/json; charset=utf-8',
};

// Dynamic studio HTML & raw texture store served over local HTTP
const memoryAssets = new Map();

function startLocalStudioServer() {
  const srv = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url || '/', `http://127.0.0.1:${LOCAL_PORT}`);
      const pathname = decodeURIComponent(u.pathname);

      // 1. In-memory studio render pages & captured raw PNG textures
      if (memoryAssets.has(pathname)) {
        const item = memoryAssets.get(pathname);
        res.writeHead(200, {
          'Content-Type': item.contentType,
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(item.body);
        return;
      }

      // 2. Three.js vendor modules
      if (pathname.startsWith('/three/')) {
        const rel = pathname.replace(/^\/three\//, '');
        const fpath = path.join(threeDir, rel);
        if (fs.existsSync(fpath)) {
          res.writeHead(200, {
            'Content-Type': MIME[path.extname(fpath)] || 'application/octet-stream',
            'Access-Control-Allow-Origin': '*',
          });
          res.end(fs.readFileSync(fpath));
          return;
        }
      }

      // 3. Proxy /api/* to live https://goldpulselive.com so IosApp renders real live gold & Sagha prices
      if (pathname.startsWith('/api/')) {
        const upstream = await fetch(`https://goldpulselive.com${u.pathname}${u.search}`);
        const buf = Buffer.from(await upstream.arrayBuffer());
        res.writeHead(upstream.status, {
          'Content-Type': upstream.headers.get('content-type') || 'application/json',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(buf);
        return;
      }

      // 4. Serve static real IosApp bundle from iosDistDir (with fallback to public/brand)
      let fileCand = path.join(iosDistDir, pathname === '/' ? 'index.html' : pathname.replace(/^\//, ''));
      if (!fs.existsSync(fileCand) || fs.statSync(fileCand).isDirectory()) {
        const publicCand = path.join(root, 'public', pathname.replace(/^\//, ''));
        if (fs.existsSync(publicCand) && fs.statSync(publicCand).isFile()) {
          fileCand = publicCand;
        } else {
          fileCand = path.join(iosDistDir, 'index.html');
        }
      }
      const ext = path.extname(fileCand).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(fs.readFileSync(fileCand));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end(String(err?.message || err));
    }
  });

  return new Promise((resolve) => {
    srv.listen(LOCAL_PORT, '127.0.0.1', () => resolve(srv));
  });
}

function fontFamilyFor(localeKey) {
  if (localeKey === 'ar') return "'Cairo', 'Tajawal', 'Segoe UI', Tahoma, sans-serif";
  if (localeKey === 'hi-IN') return "'Noto Sans Devanagari', 'Segoe UI', sans-serif";
  if (localeKey === 'zh-CN') return "'Noto Sans SC', 'Microsoft YaHei', sans-serif";
  return "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
}

const FONT_CSS = `<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@700;800;900&family=Tajawal:wght@700;800;900&family=Noto+Sans+Devanagari:wght@700;800;900&family=Noto+Sans+SC:wght@700;900&family=Plus+Jakarta+Sans:wght@700;800;900&display=swap" rel="stylesheet" />`;

// 6 distinct 3D studio camera/device poses across the 6 showcase slides!
const SLIDE_3D_POSES = {
  '01-live-gold-karats': {
    dual: true,
    main: { x: -0.34, y: -0.15, z: 0.25, rotX: 0.065, rotY: 0.22, rotZ: -0.022, scale: 1.02 },
    secondary: { x: 1.45, y: -0.32, z: -1.35, rotX: 0.05, rotY: -0.24, rotZ: 0.035, scale: 0.90 },
    secondaryShotId: '01b-dark-hero',
    glowGoldX: '24%',
    glowGreenX: '80%',
  },
  '02-egypt-sagha-gap': {
    dual: false,
    main: { x: 0.05, y: -0.12, z: 0.32, rotX: 0.06, rotY: -0.23, rotZ: 0.018, scale: 1.05 },
    glowGoldX: '76%',
    glowGreenX: '20%',
  },
  '03-live-chart-technical': {
    dual: false,
    main: { x: -0.04, y: -0.12, z: 0.34, rotX: 0.085, rotY: 0.17, rotZ: -0.018, scale: 1.05 },
    glowGoldX: '50%',
    glowGreenX: '82%',
  },
  '04-calculators-bullion-zakat': {
    dual: false,
    main: { x: 0.04, y: -0.12, z: 0.32, rotX: 0.055, rotY: -0.21, rotZ: 0.016, scale: 1.05 },
    glowGoldX: '22%',
    glowGreenX: '78%',
  },
  '05-global-63-countries': {
    dual: false,
    main: { x: -0.05, y: -0.12, z: 0.32, rotX: 0.065, rotY: 0.22, rotZ: -0.016, scale: 1.05 },
    glowGoldX: '78%',
    glowGreenX: '24%',
  },
  '06-live-portfolio-alerts': {
    dual: true,
    main: { x: 0.34, y: -0.15, z: 0.25, rotX: 0.06, rotY: -0.21, rotZ: 0.02, scale: 1.02 },
    secondary: { x: -1.45, y: -0.32, z: -1.35, rotX: 0.05, rotY: 0.24, rotZ: -0.035, scale: 0.90 },
    secondaryShotId: '06b-alerts',
    glowGoldX: '74%',
    glowGreenX: '22%',
  },
};

/**
 * Generates a Three.js WebGL PBR Studio Scene with real extruded 3D Desert-Gold/Black Titanium
 * iPhone 16 Pro Max (or iPad Pro 13" / Android Flagship) hardware, physical 3D side buttons,
 * beveled champagne titanium chamfers, Dynamic Island with sapphire camera lens, and real live UI texture!
 */
function build3DStudioShowcaseHtml({ localeKey, loc, shot, fmt, mainTexUrl, secTexUrl }) {
  const ff = fontFamilyFor(localeKey);
  const pose = SLIDE_3D_POSES[shot.id] || SLIDE_3D_POSES['02-egypt-sagha-gap'];
  const isTablet = fmt.deviceKind === 'ipad';
  const isAndroidDevice = fmt.deviceKind === 'android';

  return `<!DOCTYPE html>
<html lang="${localeKey}" dir="${loc.dir}">
<head>
<meta charset="utf-8" />
${FONT_CSS}
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${fmt.width}px;
    height: ${fmt.height}px;
    overflow: hidden;
    font-family: ${ff};
    background-color: #07090E;
    color: #F8FAFC;
  }
  .studio-backdrop {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(circle at ${pose.glowGoldX} 44%, rgba(212, 175, 55, 0.26) 0%, rgba(212, 175, 55, 0.07) 28%, rgba(7, 9, 14, 0) 58%),
      radial-gradient(circle at ${pose.glowGreenX} 68%, rgba(16, 185, 129, 0.17) 0%, rgba(7, 9, 14, 0) 50%),
      radial-gradient(ellipse at 50% 0%, rgba(244, 211, 114, 0.14) 0%, rgba(7, 9, 14, 0) 48%),
      linear-gradient(180deg, #090C13 0%, #0D121C 46%, #07090E 100%);
    z-index: 0;
  }
  .subtle-grid {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(rgba(212, 175, 55, 0.035) 1px, transparent 1px),
      linear-gradient(90deg, rgba(212, 175, 55, 0.035) 1px, transparent 1px);
    background-size: 64px 64px;
    mask-image: radial-gradient(ellipse at 50% 42%, black 25%, transparent 78%);
    -webkit-mask-image: radial-gradient(ellipse at 50% 42%, black 25%, transparent 78%);
    z-index: 1;
  }
  #webgl-stage {
    position: absolute;
    inset: 0;
    width: ${fmt.width}px;
    height: ${fmt.height}px;
    z-index: 3;
  }
  .header {
    position: relative;
    z-index: 5;
    width: 100%;
    padding: ${Math.round(fmt.height * 0.036)}px ${Math.round(fmt.width * 0.055)}px 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: ${Math.round(fmt.height * 0.010)}px;
    pointer-events: none;
  }
  .brand-pill {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    padding: ${isTablet ? '11px 28px' : '10px 26px'};
    border-radius: 999px;
    font-size: ${fmt.badgePx}px;
    font-weight: 800;
    color: #F7DF94;
    background: linear-gradient(135deg, rgba(212, 175, 55, 0.18) 0%, rgba(15, 20, 30, 0.88) 100%);
    border: 1.5px solid rgba(212, 175, 55, 0.52);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45), inset 0 1px 1px rgba(255, 244, 204, 0.25);
  }
  .pulse-dot {
    width: 13px;
    height: 13px;
    border-radius: 999px;
    background: #10B981;
    box-shadow: 0 0 14px #10B981;
    flex-shrink: 0;
  }
  h1 {
    font-size: ${fmt.titlePx}px;
    font-weight: 900;
    line-height: 1.22;
    max-width: 95%;
    background: linear-gradient(180deg, #FFFFFF 25%, #F6E2A2 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    filter: drop-shadow(0 6px 22px rgba(0, 0, 0, 0.55));
  }
  p.sub {
    font-size: ${fmt.subPx}px;
    font-weight: 700;
    line-height: 1.42;
    color: #B8C4D6;
    max-width: 90%;
  }
</style>
</head>
<body>
  <div class="studio-backdrop"></div>
  <div class="subtle-grid"></div>

  <div class="header">
    <div class="brand-pill">
      <span class="pulse-dot"></span>
      <span>${shot.badge}</span>
    </div>
    <h1>${shot.title}</h1>
    <p class="sub">${shot.subtitle}</p>
  </div>

  <canvas id="webgl-stage"></canvas>

  <script type="module">
    import * as THREE from '/three/three.module.min.js';
    import { RoomEnvironment } from '/three/RoomEnvironment.js';

    function makeRoundedRectShape(w, h, r) {
      const s = new THREE.Shape();
      const x = -w / 2;
      const y = -h / 2;
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y);
      s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
      s.lineTo(x + w, y + h - r);
      s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
      s.lineTo(x + r, y + h);
      s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
      s.lineTo(x, y + r);
      s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
      return s;
    }

    function makeScreenGeometry(w, h, r) {
      const shape = makeRoundedRectShape(w, h, r);
      const geo = new THREE.ShapeGeometry(shape, 48);
      const pos = geo.attributes.position;
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        uvs[i * 2] = (px + w / 2) / w;
        uvs[i * 2 + 1] = (py + h / 2) / h;
      }
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      return geo;
    }

    function loadScreenTexture(renderer, url) {
      return new Promise((resolve, reject) => {
        const loader = new THREE.TextureLoader();
        loader.load(
          url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = true;
            tex.needsUpdate = true;
            resolve(tex);
          },
          undefined,
          reject
        );
      });
    }

    function build3DDeviceMesh({ screenTexture, isTablet, isAndroidDevice }) {
      const group = new THREE.Group();

      // Exact device proportions:
      // iPhone 16 Pro Max: 3.88 x 8.16 x 0.42 (corner R = 0.64)
      // iPad Pro 13" M4:   6.00 x 8.00 x 0.30 (corner R = 0.46)
      // Android Flagship:  3.88 x 8.16 x 0.40 (corner R = 0.48)
      const W = isTablet ? 6.10 : 3.92;
      const H = isTablet ? 8.14 : 8.22;
      const R = isTablet ? 0.46 : (isAndroidDevice ? 0.48 : 0.65);
      const bodyDepth = isTablet ? 0.26 : 0.36;
      const bevel = isTablet ? 0.036 : 0.048;

      // 1. Brushed Dark Desert Titanium Outer Chassis
      const titaniumBodyMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#2B251D'),
        metalness: 0.96,
        roughness: 0.24,
        clearcoat: 0.4,
        clearcoatRoughness: 0.18,
        envMapIntensity: 2.2,
      });

      // 2. Mirror-Polished 24K Champagne Titanium Chamfer Rim
      const goldChamferMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#DFBD72'),
        metalness: 0.99,
        roughness: 0.14,
        clearcoat: 0.6,
        envMapIntensity: 2.6,
      });

      const bodyShape = makeRoundedRectShape(W - bevel * 2, H - bevel * 2, Math.max(0.1, R - bevel));
      const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
        depth: bodyDepth,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 10,
        curveSegments: 48,
      });
      bodyGeo.translate(0, 0, -bodyDepth / 2);

      // Multi-material: group 0 = front/back caps & chamfers (champagne titanium gleam), group 1 = brushed side rails
      const chassisMesh = new THREE.Mesh(bodyGeo, [goldChamferMat, titaniumBodyMat]);
      group.add(chassisMesh);

      // 3. Physical 3D Protruding Titanium Side Buttons
      const buttonMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#C8A55A'),
        metalness: 0.98,
        roughness: 0.18,
        envMapIntensity: 2.5,
      });

      function addSideButton(sideX, centerY, btnHeight, protrusion) {
        const bShape = makeRoundedRectShape(protrusion, btnHeight, protrusion * 0.42);
        const bGeo = new THREE.ExtrudeGeometry(bShape, {
          depth: 0.11,
          bevelEnabled: true,
          bevelThickness: 0.016,
          bevelSize: 0.016,
          bevelSegments: 4,
        });
        bGeo.translate(0, 0, -0.055);
        const m = new THREE.Mesh(bGeo, buttonMat);
        m.position.set(sideX, centerY, 0);
        group.add(m);
      }

      if (!isTablet) {
        // Left Titanium Rail: Action Button + Volume Up + Volume Down
        addSideButton(-W / 2 - 0.018, 2.22, 0.34, 0.075);
        addSideButton(-W / 2 - 0.018, 1.42, 0.64, 0.075);
        addSideButton(-W / 2 - 0.018, 0.56, 0.64, 0.075);
        // Right Titanium Rail: Side Power Button + Camera Control
        addSideButton(W / 2 + 0.018, 1.18, 0.96, 0.075);
        addSideButton(W / 2 + 0.008, -1.15, 0.58, 0.042);
      } else {
        // iPad Pro Top & Upper-Right Volume Buttons
        addSideButton(W / 2 + 0.015, 3.15, 0.48, 0.06);
        addSideButton(W / 2 + 0.015, 2.52, 0.48, 0.06);
      }

      // 4. Ceramic Shield Pitch-Black Front Glass Bezel
      const frontZ = bodyDepth / 2 + bevel + 0.003;
      const bezelW = W - 0.10;
      const bezelH = H - 0.10;
      const bezelR = Math.max(0.1, R - 0.05);
      const bezelGeo = new THREE.ShapeGeometry(makeRoundedRectShape(bezelW, bezelH, bezelR), 48);
      const bezelMat = new THREE.MeshBasicMaterial({ color: 0x050608, toneMapped: false });
      const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
      bezelMesh.position.z = frontZ;
      group.add(bezelMesh);

      // 5. Crisp Retina Emissive OLED Display Mesh
      const borderThickness = isTablet ? 0.19 : 0.13;
      const screenW = bezelW - borderThickness * 2;
      const screenH = bezelH - borderThickness * 2;
      const screenR = Math.max(0.08, bezelR - borderThickness * 0.85);
      const screenGeo = makeScreenGeometry(screenW, screenH, screenR);
      const screenMat = new THREE.MeshBasicMaterial({
        map: screenTexture,
        toneMapped: false,
      });
      const screenMesh = new THREE.Mesh(screenGeo, screenMat);
      screenMesh.position.z = frontZ + 0.004;
      group.add(screenMesh);

      // 6. Authentic iPhone Dynamic Island (or Android Centered Punch-Hole)
      if (!isTablet && !isAndroidDevice) {
        const islandW = 1.06;
        const islandH = 0.27;
        const islandGeo = new THREE.ShapeGeometry(makeRoundedRectShape(islandW, islandH, islandH / 2), 32);
        const islandMat = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
        const islandMesh = new THREE.Mesh(islandGeo, islandMat);
        islandMesh.position.set(0, screenH / 2 - 0.23, frontZ + 0.008);
        group.add(islandMesh);

        // Sapphire Front TrueDepth Camera Lens Ring inside Dynamic Island
        const lensOuter = new THREE.Mesh(
          new THREE.CircleGeometry(0.068, 24),
          new THREE.MeshBasicMaterial({ color: 0x101829, toneMapped: false })
        );
        lensOuter.position.set(islandW / 2 - 0.19, screenH / 2 - 0.23, frontZ + 0.010);
        group.add(lensOuter);

        const lensSpec = new THREE.Mesh(
          new THREE.CircleGeometry(0.026, 16),
          new THREE.MeshBasicMaterial({ color: 0x4E86E4, toneMapped: false })
        );
        lensSpec.position.set(islandW / 2 - 0.205, screenH / 2 - 0.215, frontZ + 0.012);
        group.add(lensSpec);
      } else if (isAndroidDevice) {
        const punch = new THREE.Mesh(
          new THREE.CircleGeometry(0.085, 24),
          new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false })
        );
        punch.position.set(0, screenH / 2 - 0.18, frontZ + 0.008);
        group.add(punch);
      }

      // 7. Subtle Diagonal Optical Glass Glare Strip (gives authentic 3D glass depth without dimming UI)
      const glareCanvas = document.createElement('canvas');
      glareCanvas.width = 256;
      glareCanvas.height = 512;
      const gctx = glareCanvas.getContext('2d');
      const grad = gctx.createLinearGradient(0, 0, 256, 360);
      grad.addColorStop(0.0, 'rgba(255,255,255,0.11)');
      grad.addColorStop(0.24, 'rgba(255,255,255,0.03)');
      grad.addColorStop(0.42, 'rgba(255,255,255,0.0)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, 256, 512);
      const glareTex = new THREE.CanvasTexture(glareCanvas);
      const glareMat = new THREE.MeshBasicMaterial({
        map: glareTex,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      });
      const glareMesh = new THREE.Mesh(makeScreenGeometry(screenW, screenH, screenR), glareMat);
      glareMesh.position.z = frontZ + 0.014;
      group.add(glareMesh);

      return group;
    }

    async function runStudio() {
      await document.fonts.ready;

      const canvas = document.getElementById('webgl-stage');
      const W_PX = canvas.clientWidth;
      const H_PX = canvas.clientHeight;

      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.setPixelRatio(1);
      renderer.setSize(W_PX, H_PX, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

      const fov = ${isTablet ? 30 : 29};
      const camera = new THREE.PerspectiveCamera(fov, W_PX / H_PX, 0.1, 100);
      camera.position.set(0, 0.15, ${isTablet ? 20.6 : (fmt.deviceKind === 'android' ? 19.6 : 19.8)});
      camera.lookAt(0, 0.25, 0);

      // Studio Key, Rim & Accent Lights for Metallic Titanium Gleam
      const keyLight = new THREE.DirectionalLight(0xFFF0C4, 4.2);
      keyLight.position.set(-6, 8, 9);
      scene.add(keyLight);

      const rimRight = new THREE.DirectionalLight(0xDCEBFF, 3.8);
      rimRight.position.set(7, 4, 6);
      scene.add(rimRight);

      const goldRimLeft = new THREE.DirectionalLight(0xF5C95D, 3.4);
      goldRimLeft.position.set(-7, -2, 5);
      scene.add(goldRimLeft);

      const emeraldRim = new THREE.PointLight(0x10B981, 6.0, 22);
      emeraldRim.position.set(4, -5, 4);
      scene.add(emeraldRim);

      const mainTex = await loadScreenTexture(renderer, ${JSON.stringify(mainTexUrl)});
      const mainPhone = build3DDeviceMesh({
        screenTexture: mainTex,
        isTablet: ${isTablet},
        isAndroidDevice: ${isAndroidDevice},
      });

      const yOffset = ${isTablet ? -1.18 : -1.24};
      const pose = ${JSON.stringify(pose)};
      if (!${isTablet} && pose.dual && ${JSON.stringify(Boolean(secTexUrl))}) {
        const secTex = await loadScreenTexture(renderer, ${JSON.stringify(secTexUrl || mainTexUrl)});
        const secPhone = build3DDeviceMesh({
          screenTexture: secTex,
          isTablet: false,
          isAndroidDevice: ${isAndroidDevice},
        });
        secPhone.position.set(pose.secondary.x, pose.secondary.y + yOffset, pose.secondary.z);
        secPhone.rotation.set(pose.secondary.rotX, pose.secondary.rotY, pose.secondary.rotZ);
        secPhone.scale.setScalar(pose.secondary.scale);
        scene.add(secPhone);

        mainPhone.position.set(pose.main.x, pose.main.y + yOffset, pose.main.z);
        mainPhone.rotation.set(pose.main.rotX, pose.main.rotY, pose.main.rotZ);
        mainPhone.scale.setScalar(pose.main.scale);
      } else {
        mainPhone.position.set(isTabletFlag() ? 0 : pose.main.x * 0.4, (isTabletFlag() ? -0.04 : pose.main.y) + yOffset, 0.35);
        mainPhone.rotation.set(pose.main.rotX * 0.85, pose.main.rotY * (isTabletFlag() ? 0.65 : 1.0), pose.main.rotZ * 0.8);
        mainPhone.scale.setScalar(isTabletFlag() ? 1.04 : pose.main.scale);
      }

      function isTabletFlag() { return ${isTablet}; }
      scene.add(mainPhone);

      // Contact Studio Drop Shadow Plane behind/below device
      const shadowCanvas = document.createElement('canvas');
      shadowCanvas.width = 256;
      shadowCanvas.height = 256;
      const sctx = shadowCanvas.getContext('2d');
      const sgrad = sctx.createRadialGradient(128, 128, 12, 128, 128, 124);
      sgrad.addColorStop(0, 'rgba(0,0,0,0.72)');
      sgrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
      sgrad.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = sgrad;
      sctx.fillRect(0, 0, 256, 256);
      const shadowMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 2.2),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
      );
      shadowMesh.position.set(0, -5.65, -0.6);
      scene.add(shadowMesh);

      renderer.render(scene, camera);
      await new Promise((r) => requestAnimationFrame(r));
      renderer.render(scene, camera);
      window.__STUDIO_RENDER_DONE__ = true;
    }

    runStudio().catch((err) => {
      console.error('STUDIO_ERR', err);
      window.__STUDIO_RENDER_ERR__ = String(err?.message || err);
      window.__STUDIO_RENDER_DONE__ = true;
    });
  </script>
</body>
</html>`;
}

function buildFeatureBanner3DHtml(localeKey, loc, heroTexUrl) {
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
      radial-gradient(circle at 76% 45%, rgba(212, 175, 55, 0.28) 0%, rgba(7, 9, 14, 0) 54%),
      radial-gradient(circle at 18% 80%, rgba(16, 185, 129, 0.18) 0%, rgba(7, 9, 14, 0) 46%),
      linear-gradient(135deg, #080B11 0%, #101522 52%, #07090E 100%);
    color: #F8FAFC;
  }
  .wrap {
    position: relative; z-index: 4;
    width: 100%; height: 100%;
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 54px;
  }
  .copy { max-width: 590px; display: flex; flex-direction: column; gap: 14px; }
  .brand-row { display: flex; align-items: center; gap: 14px; }
  .brand-icon { width: 54px; height: 54px; border-radius: 15px; border: 1.5px solid rgba(212,175,55,0.55); box-shadow: 0 8px 24px rgba(0,0,0,0.5); }
  .pill {
    display: inline-flex; align-items: center; gap: 9px;
    padding: 7px 18px; border-radius: 999px; font-size: 17px; font-weight: 800; color: #F7DF94;
    background: rgba(212,175,55,0.14); border: 1.5px solid rgba(212,175,55,0.45);
  }
  .dot { width: 10px; height: 10px; border-radius: 999px; background: #10B981; box-shadow: 0 0 10px #10B981; }
  h1 { font-size: 52px; font-weight: 900; line-height: 1.15; color: #FFFFFF; }
  .gold { background: linear-gradient(135deg, #FCE7A2 0%, #D4AF37 55%, #B8860B 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
  p { font-size: 22px; font-weight: 700; line-height: 1.4; color: #B8C4D6; }
  .domain { font-size: 17px; font-weight: 900; letter-spacing: 0.08em; color: #F3D26B; direction: ltr; align-self: flex-start; }
  #fg-canvas {
    position: absolute;
    ${loc.dir === 'rtl' ? 'left: -20px;' : 'right: -20px;'}
    top: 0;
    width: 470px;
    height: 500px;
    z-index: 3;
  }
</style>
</head>
<body>
  <div class="wrap">
    <div class="copy">
      <div class="brand-row">
        <img class="brand-icon" src="data:image/png;base64,${emblemB64}" />
        <div class="pill"><span class="dot"></span><span>${b.pill}</span></div>
      </div>
      <h1>${b.titleStart}<span class="gold">${b.titleGold}</span></h1>
      <p>${b.subtitle}</p>
      <div class="domain">GOLDPULSELIVE.COM</div>
    </div>
  </div>
  <canvas id="fg-canvas"></canvas>
  <script type="module">
    import * as THREE from '/three/three.module.min.js';
    import { RoomEnvironment } from '/three/RoomEnvironment.js';

    function makeRoundedRectShape(w, h, r) {
      const s = new THREE.Shape();
      const x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y);
      s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
      s.lineTo(x + w, y + h - r);
      s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
      s.lineTo(x + r, y + h);
      s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
      s.lineTo(x, y + r);
      s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
      return s;
    }

    function makeScreenGeo(w, h, r) {
      const geo = new THREE.ShapeGeometry(makeRoundedRectShape(w, h, r), 40);
      const pos = geo.attributes.position;
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uvs[i * 2] = (pos.getX(i) + w / 2) / w;
        uvs[i * 2 + 1] = (pos.getY(i) + h / 2) / h;
      }
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      return geo;
    }

    (async () => {
      await document.fonts.ready;
      const canvas = document.getElementById('fg-canvas');
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setSize(470, 500, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      const scene = new THREE.Scene();
      scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
      const camera = new THREE.PerspectiveCamera(29, 470 / 500, 0.1, 100);
      camera.position.set(0, 0.7, 13.8);
      camera.lookAt(0, 0.4, 0);

      const kl = new THREE.DirectionalLight(0xFFF0C4, 4.2); kl.position.set(-5, 7, 8); scene.add(kl);
      const rl = new THREE.DirectionalLight(0xDCEBFF, 3.6); rl.position.set(6, 4, 6); scene.add(rl);

      const tex = await new Promise((res) => new THREE.TextureLoader().load(${JSON.stringify(heroTexUrl)}, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = renderer.capabilities.getMaxAnisotropy();
        res(t);
      }));

      const grp = new THREE.Group();
      const bodyGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(3.82, 8.12, 0.56), {
        depth: 0.36, bevelEnabled: true, bevelThickness: 0.048, bevelSize: 0.048, bevelSegments: 8, curveSegments: 40
      });
      bodyGeo.translate(0, 0, -0.18);
      const goldMat = new THREE.MeshPhysicalMaterial({ color: 0xDFBD72, metalness: 0.99, roughness: 0.15, envMapIntensity: 2.5 });
      const tiMat = new THREE.MeshPhysicalMaterial({ color: 0x2B251D, metalness: 0.96, roughness: 0.24, envMapIntensity: 2.2 });
      grp.add(new THREE.Mesh(bodyGeo, [goldMat, tiMat]));

      const bezel = new THREE.Mesh(new THREE.ShapeGeometry(makeRoundedRectShape(3.82, 8.12, 0.56), 40), new THREE.MeshBasicMaterial({ color: 0x050608, toneMapped: false }));
      bezel.position.z = 0.231; grp.add(bezel);
      const scr = new THREE.Mesh(makeScreenGeo(3.56, 7.86, 0.46), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      scr.position.z = 0.235; grp.add(scr);

      grp.position.set(0, -1.15, 0);
      grp.rotation.set(0.08, ${loc.dir === 'rtl' ? '0.26' : '-0.26'}, ${loc.dir === 'rtl' ? '-0.04' : '0.04'});
      scene.add(grp);

      renderer.render(scene, camera);
      await new Promise((r) => requestAnimationFrame(r));
      renderer.render(scene, camera);
      window.__STUDIO_RENDER_DONE__ = true;
    })();
  </script>
</body>
</html>`;
}

async function waitForCdp() {
  for (let i = 0; i < 45; i++) {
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitStudioDone(send) {
  for (let i = 0; i < 80; i++) {
    const res = await send('Runtime.evaluate', {
      expression: 'Boolean(window.__STUDIO_RENDER_DONE__)',
      returnByValue: true,
    });
    if (res?.result?.value === true) return;
    await sleep(120);
  }
}

async function captureIosAppScreens(send, langMode) {
  const out = {};
  const samplePortfolio =
    langMode === 'ar'
      ? [
          { id: '1', label: 'سبيكة BTC ذهب خالص 20 جم', karat: '24', grams: 20, buyPricePerGram: 4950, addedAt: '2026-10-01' },
          { id: '2', label: 'جنيه ذهب ملكي (قطعتان)', karat: '21', grams: 16, buyPricePerGram: 4320, addedAt: '2026-09-12' },
          { id: '3', label: 'سبيكة سويسرية 10 جم', karat: '24', grams: 10, buyPricePerGram: 5080, addedAt: '2026-11-05' },
        ]
      : [
          { id: '1', label: '20g Swiss 24K Gold Bar', karat: '24', grams: 20, buyPricePerGram: 4950, addedAt: '2026-10-01' },
          { id: '2', label: '2x Sovereign Gold Coins (21K)', karat: '21', grams: 16, buyPricePerGram: 4320, addedAt: '2026-09-12' },
          { id: '3', label: '10g Bullion Ingot (24K)', karat: '24', grams: 10, buyPricePerGram: 5080, addedAt: '2026-11-05' },
        ];

  async function seedAndCapture({ width, height, scale, theme, country, tabIndex, calcModeIndex, scrollY = 0, openAlertsForm = false }) {
    const isPhone = width < 700;
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: isPhone });
    await send('Page.navigate', { url: `http://127.0.0.1:${LOCAL_PORT}/` });
    await sleep(700);
    await send('Runtime.evaluate', {
      expression: `(() => {
        localStorage.setItem('gp_ios_onboarded', '1');
        localStorage.setItem('gp_ios_lang', ${JSON.stringify(langMode)});
        localStorage.setItem('gp_ios_theme', ${JSON.stringify(theme)});
        localStorage.setItem('gp_ios_theme_v2', ${JSON.stringify(theme)});
        localStorage.setItem('gp_ios_country', ${JSON.stringify(country)});
        localStorage.setItem('gp_ios_karat', '21');
        localStorage.setItem('gp_ios_faceid_enabled', '0');
        localStorage.setItem('gp_ios_local_portfolio_v1', ${JSON.stringify(JSON.stringify(samplePortfolio))});
      })()`,
    });
    await send('Page.reload', {});
    await sleep(3600);

    // Inject authentic iOS Safe-Area top inset + crisp Status Bar (9:41 + Wi-Fi/5G/Battery) so Dynamic Island sits cleanly above app header!
    await send('Runtime.evaluate', {
      expression: `(() => {
        const isDark = ${JSON.stringify(theme === 'dark')};
        const isPhone = ${JSON.stringify(isPhone)};
        if (!document.getElementById('gp-ios-safearea-fix')) {
          const st = document.createElement('style');
          st.id = 'gp-ios-safearea-fix';
          st.textContent = isPhone
            ? 'header.sticky { padding-top: 52px !important; } nav.fixed { padding-bottom: 18px !important; }'
            : 'aside { padding-top: 22px !important; } main { padding-top: 26px !important; }';
          document.head.appendChild(st);
        }
        if (isPhone && !document.getElementById('gp-ios-statusbar')) {
          const sb = document.createElement('div');
          sb.id = 'gp-ios-statusbar';
          sb.setAttribute('dir', 'ltr');
          const fg = isDark ? '#F8FAFC' : '#0F172A';
          sb.style.cssText = 'position:fixed;top:0;left:0;right:0;height:44px;z-index:9999;display:flex;align-items:center;justify-content:space-between;padding:8px 26px 0;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;color:' + fg + ';';
          sb.innerHTML = '<span style="font-size:14.5px;font-weight:700;letter-spacing:-0.02em;">9:41</span>' +
            '<span style="display:inline-flex;align-items:center;gap:6px;">' +
            '<svg width="16" height="11" viewBox="0 0 16 11" fill="currentColor"><rect x="0.5" y="7" width="2.5" height="3.5" rx="0.7"/><rect x="4.5" y="5" width="2.5" height="5.5" rx="0.7"/><rect x="8.5" y="2.8" width="2.5" height="7.7" rx="0.7"/><rect x="12.5" y="0.5" width="2.5" height="10" rx="0.7"/></svg>' +
            '<span style="font-size:11px;font-weight:800;">5G</span>' +
            '<svg width="24" height="12" viewBox="0 0 25 12" fill="none"><rect x="0.75" y="1" width="21" height="10" rx="2.8" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/><rect x="2.3" y="2.5" width="17.8" height="7" rx="1.6" fill="currentColor"/><path d="M23 4.2C23.8 4.6 23.8 7.4 23 7.8V4.2Z" fill="currentColor" fill-opacity="0.5"/></svg>' +
            '</span>';
          document.body.appendChild(sb);
        }
        if (isPhone && !document.getElementById('gp-ios-homebar')) {
          const hb = document.createElement('div');
          hb.id = 'gp-ios-homebar';
          const fg = isDark ? 'rgba(255,255,255,0.68)' : 'rgba(15,23,42,0.55)';
          hb.style.cssText = 'position:fixed;bottom:6px;left:50%;transform:translateX(-50%);width:132px;height:4.5px;border-radius:999px;z-index:9999;pointer-events:none;background:' + fg + ';';
          document.body.appendChild(hb);
        }
      })()`,
    });

    if (typeof tabIndex === 'number' && tabIndex > 0) {
      await send('Runtime.evaluate', {
        expression: `(() => {
          const navBtns = document.querySelectorAll('nav button');
          // Desktop/iPad sidebar has 5 buttons; mobile bottom nav has 5 buttons
          const visibleBtns = Array.from(navBtns).filter((b) => b.offsetParent !== null);
          if (visibleBtns[${tabIndex}]) visibleBtns[${tabIndex}].click();
        })()`,
      });
      await sleep(700);
    }

    if (typeof calcModeIndex === 'number') {
      await send('Runtime.evaluate', {
        expression: `(() => {
          const mainBtns = Array.from(document.querySelectorAll('main button'));
          if (mainBtns[${calcModeIndex}]) mainBtns[${calcModeIndex}].click();
        })()`,
      });
      await sleep(500);
    }

    if (openAlertsForm) {
      await send('Runtime.evaluate', {
        expression: `(() => {
          const btns = Array.from(document.querySelectorAll('main button'));
          const createBtn = btns.find((b) => (b.textContent || '').includes('تنبيه') || (b.textContent || '').includes('New Price Alert'));
          if (createBtn) createBtn.click();
        })()`,
      });
      await sleep(450);
    }

    if (scrollY > 0) {
      await send('Runtime.evaluate', { expression: `window.scrollTo(0, ${scrollY});` });
      await sleep(350);
    }

    const shot = await send('Page.captureScreenshot', { format: 'png' });
    return Buffer.from(shot.data, 'base64');
  }

  // Capture 6 + 2 secondary real iPhone Retina screens (393x852 @ 3x = 1179x2556) — Primary Dark OLED (Concept 1)!
  // Tab indices: 0 = الأسعار, 1 = المحفظة, 2 = الحاسبة, 3 = التنبيهات, 4 = المزيد
  out['01-live-gold-karats'] = await seedAndCapture({ width: 393, height: 852, scale: 3, theme: 'dark', country: 'egypt', tabIndex: 0, scrollY: 0 });
  out['01b-dark-hero'] = await seedAndCapture({ width: 393, height: 852, scale: 3, theme: 'dark', country: 'saudi-arabia', tabIndex: 0, scrollY: 0 });
  out['02-egypt-sagha-gap'] = await seedAndCapture({ width: 393, height: 852, scale: 3, theme: 'dark', country: 'egypt', tabIndex: 0, scrollY: 135 });
  out['03-live-chart-technical'] = await seedAndCapture({ width: 393, height: 852, scale: 3, theme: 'dark', country: 'saudi-arabia', tabIndex: 0, scrollY: 0 });
  out['04-calculators-bullion-zakat'] = await seedAndCapture({ width: 393, height: 852, scale: 3, theme: 'dark', country: 'egypt', tabIndex: 2, calcModeIndex: 0, scrollY: 0 });
  out['05-global-63-countries'] = await seedAndCapture({ width: 393, height: 852, scale: 3, theme: 'dark', country: 'uae', tabIndex: 2, calcModeIndex: 1, scrollY: 0 });
  out['06-live-portfolio-alerts'] = await seedAndCapture({ width: 393, height: 852, scale: 3, theme: 'dark', country: 'egypt', tabIndex: 1, scrollY: 0 });
  out['06b-alerts'] = await seedAndCapture({ width: 393, height: 852, scale: 3, theme: 'dark', country: 'egypt', tabIndex: 3, openAlertsForm: true, scrollY: 0 });

  // Capture 3 real iPad Pro 13" screens (1024x1366 @ 2x) in Dark OLED
  out['ipad-01'] = await seedAndCapture({ width: 1024, height: 1366, scale: 2, theme: 'dark', country: 'egypt', tabIndex: 0 });
  out['ipad-02'] = await seedAndCapture({ width: 1024, height: 1366, scale: 2, theme: 'dark', country: 'egypt', tabIndex: 2, calcModeIndex: 0 });
  out['ipad-03'] = await seedAndCapture({ width: 1024, height: 1366, scale: 2, theme: 'dark', country: 'egypt', tabIndex: 1 });

  console.log(`CAPTURED_REAL_IOS_SCREENS_${langMode.toUpperCase()}=OK`);
  return out;
}

async function captureAndroidWebScreens(send, langMode) {
  const out = {};
  const prefix = langMode === 'en' ? '/en' : '';
  const routes = [
    { id: '01-live-gold-karats', path: '/', scrollY: 0 },
    { id: '01b-dark-hero', path: '/gold-prices/egypt', scrollY: 0 },
    { id: '02-egypt-sagha-gap', path: '/gold-prices/egypt', scrollY: 220 },
    { id: '03-live-chart-technical', path: '/technical-analysis', scrollY: 0 },
    { id: '04-calculators-bullion-zakat', path: '/tools', scrollY: 120 },
    { id: '05-global-63-countries', path: '/gold-prices/saudi-arabia', scrollY: 160 },
    { id: '06-live-portfolio-alerts', path: '/portfolio', scrollY: 0 },
    { id: '06b-alerts', path: '/bullion', scrollY: 120 },
  ];

  await send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 3, mobile: true });
  for (const r of routes) {
    const targetPath = r.path === '/' ? (prefix || '/') : `${prefix}${r.path}`;
    await send('Page.navigate', { url: `https://goldpulselive.com${targetPath}` });
    await sleep(3800);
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
        // Hide web download banner & web Get-App dropdown inside phone mockup screenshot so it looks 100% native app
        document.querySelectorAll('section[aria-label*="تحميل تطبيق"], section[aria-label*="Download Official"]').forEach((el) => {
          el.style.display = 'none';
        });
        document.querySelectorAll('header button').forEach((b) => {
          const t = (b.textContent || '').trim();
          if (t === 'التطبيق' || t === 'Get App') b.style.display = 'none';
        });
        window.scrollTo(0, ${r.scrollY});
      })()`,
    });
    await sleep(700);
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    out[r.id] = Buffer.from(data, 'base64');
  }
  console.log(`CAPTURED_REAL_ANDROID_SCREENS_${langMode.toUpperCase()}=OK`);
  return out;
}

const FORMATS_IOS_AND_ANDROID = [
  { name: 'ios-6.9', deviceKind: 'iphone', width: 1320, height: 2868, titlePx: 60, subPx: 30, badgePx: 25 },
  { name: 'ios-6.5', deviceKind: 'iphone', width: 1284, height: 2778, titlePx: 58, subPx: 29, badgePx: 24 },
  { name: 'android', deviceKind: 'android', width: 1080, height: 1920, titlePx: 44, subPx: 22, badgePx: 19 },
];

const FORMAT_IPAD = {
  name: 'ipad-13',
  deviceKind: 'ipad',
  width: 2048,
  height: 2732,
  titlePx: 72,
  subPx: 36,
  badgePx: 28,
};

async function main() {
  const onlyPrimary = process.argv.includes('--primary-only');
  const bannersOnly = process.argv.includes('--banners-only');
  const server = await startLocalStudioServer();
  const profile = path.join(scratch, 'chrome-3d-studio-profile');
  fs.mkdirSync(profile, { recursive: true });
  fs.mkdirSync(outBase, { recursive: true });

  const chrome = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--enable-unsafe-swiftshader',
      '--no-sandbox',
      '--hide-scrollbars',
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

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
    const send = (method, params = {}) =>
      new Promise((res, rej) => {
        const cid = ++id;
        pending.set(cid, { res, rej });
        ws.send(JSON.stringify({ id: cid, method, params }));
      });
    await send('Page.enable');
    await send('Runtime.enable');
    // Rewrite cross-origin https://goldpulselive.com/api/* inside local IosApp capture to same-origin /api/* proxy so live prices load with zero CORS issues!
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => {
        if (location.hostname === '127.0.0.1') {
          const origFetch = window.fetch.bind(window);
          window.fetch = (input, init) => {
            if (typeof input === 'string' && input.startsWith('https://goldpulselive.com/api/')) {
              return origFetch(input.replace('https://goldpulselive.com/api/', '/api/'), init);
            }
            return origFetch(input, init);
          };
        }
      })();`,
    });

    // Step 1: Capture real live Unified Obsidian OLED App screens in Arabic & English (shared across iOS & Android!)
    const sharedDarkScreens = {
      ar: await captureIosAppScreens(send, 'ar'),
      en: await captureIosAppScreens(send, 'en'),
    };
    const iosScreens = sharedDarkScreens;
    const androidScreens = sharedDarkScreens;

    // Register all raw PNG buffers on the local HTTP server for instant Three.js TextureLoader access
    for (const lang of ['ar', 'en']) {
      for (const [k, buf] of Object.entries(iosScreens[lang])) {
        memoryAssets.set(`/tex/ios/${lang}/${k}.png`, { contentType: 'image/png', body: buf });
      }
      for (const [k, buf] of Object.entries(androidScreens[lang])) {
        memoryAssets.set(`/tex/android/${lang}/${k}.png`, { contentType: 'image/png', body: buf });
      }
    }

    const localesToRender = onlyPrimary
      ? Object.entries(MULTILINGUAL_STORE_DATA).filter(([k]) => k === 'ar' || k === 'en-US')
      : Object.entries(MULTILINGUAL_STORE_DATA);

    let totalRendered = 0;

    for (const [localeKey, loc] of localesToRender) {
      const langKey = localeKey === 'ar' ? 'ar' : 'en';
      const locDir = path.join(outBase, localeKey);
      fs.mkdirSync(locDir, { recursive: true });

      // 1. 3D Feature Graphic 1024x500
      memoryAssets.set('/studio/fg.html', {
        contentType: 'text/html; charset=utf-8',
        body: buildFeatureBanner3DHtml(localeKey, loc, `/tex/android/${langKey}/01-live-gold-karats.png`),
      });
      await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 500, deviceScaleFactor: 1, mobile: false });
      await send('Page.navigate', { url: `http://127.0.0.1:${LOCAL_PORT}/studio/fg.html` });
      await waitStudioDone(send);
      const fgShot = await send('Page.captureScreenshot', { format: 'png' });
      const fgOut = path.join(locDir, 'feature-graphic-1024x500.png');
      await sharp(Buffer.from(fgShot.data, 'base64')).removeAlpha().png({ compressionLevel: 9 }).toFile(fgOut);
      if (localeKey === 'ar') {
        await sharp(Buffer.from(fgShot.data, 'base64'))
          .removeAlpha()
          .png({ compressionLevel: 9 })
          .toFile(path.join(root, 'resources', 'stores', 'google-play-feature-graphic-1024x500.png'));
      }
      totalRendered++;

      if (bannersOnly) {
        console.log(`RENDERED_3D_BANNER_ONLY=${localeKey}`);
        continue;
      }

      // 2. iPhone 6.9", iPhone 6.5" (for primary ar/en-US), and Android 3D Mockup Showcases
      const formats =
        localeKey === 'ar' || localeKey === 'en-US'
          ? FORMATS_IOS_AND_ANDROID
          : FORMATS_IOS_AND_ANDROID.filter((f) => f.name !== 'ios-6.5');

      for (const fmt of formats) {
        const fmtDir = path.join(locDir, fmt.name);
        fs.mkdirSync(fmtDir, { recursive: true });
        await send('Emulation.setDeviceMetricsOverride', {
          width: fmt.width,
          height: fmt.height,
          deviceScaleFactor: 1,
          mobile: false,
        });

        const texKind = fmt.deviceKind === 'android' ? 'android' : 'ios';
        for (const shot of loc.shots) {
          const pose = SLIDE_3D_POSES[shot.id];
          // Adjust iOS slide 3 copy cleanly if needed so headline matches iOS screen accurately
          const effectiveShot =
            texKind === 'ios' && shot.id === '03-live-chart-technical'
              ? localeKey === 'ar'
                ? {
                    ...shot,
                    badge: 'أسعار الخليج والعالم • تحديث لحظي',
                    title: 'أسعار الذهب في السعودية والإمارات و63 دولة بالثانية',
                    subtitle: 'بدّل بين الدول بلمسة واحدة وتابع عيارات 24 و22 و21 و18 ومؤشر الأونصة',
                  }
                : {
                    ...shot,
                    badge: 'GULF & GLOBAL GOLD • REAL-TIME',
                    title: 'Live Gold Prices in Saudi Arabia, UAE & 63+ Markets',
                    subtitle: 'Switch countries in one tap for instant 24K, 22K, 21K & 18K gram rates',
                  }
              : shot;

          const mainTexUrl = `/tex/${texKind}/${langKey}/${shot.id}.png`;
          const secTexUrl = pose?.dual && pose.secondaryShotId ? `/tex/${texKind}/${langKey}/${pose.secondaryShotId}.png` : null;

          memoryAssets.set('/studio/slide.html', {
            contentType: 'text/html; charset=utf-8',
            body: build3DStudioShowcaseHtml({
              localeKey,
              loc,
              shot: effectiveShot,
              fmt,
              mainTexUrl,
              secTexUrl,
            }),
          });
          await send('Page.navigate', { url: `http://127.0.0.1:${LOCAL_PORT}/studio/slide.html` });
          await waitStudioDone(send);
          const sShot = await send('Page.captureScreenshot', { format: 'png' });
          await sharp(Buffer.from(sShot.data, 'base64'))
            .removeAlpha()
            .png({ compressionLevel: 9 })
            .toFile(path.join(fmtDir, `${shot.id}.png`));
          totalRendered++;
        }
      }

      // 3. iPad Pro 13" 3D Mockup Showcases (for ar & en-US)
      if (localeKey === 'ar' || localeKey === 'en-US') {
        const ipadDir = path.join(locDir, 'ipad-13');
        fs.mkdirSync(ipadDir, { recursive: true });
        await send('Emulation.setDeviceMetricsOverride', {
          width: FORMAT_IPAD.width,
          height: FORMAT_IPAD.height,
          deviceScaleFactor: 1,
          mobile: false,
        });
        const ipadSlides = [
          { file: 'ipad-13-01.png', tex: 'ipad-01', shot: loc.shots[0] },
          { file: 'ipad-13-02.png', tex: 'ipad-02', shot: loc.shots[3] },
          { file: 'ipad-13-03.png', tex: 'ipad-03', shot: loc.shots[5] },
        ];
        for (const sl of ipadSlides) {
          memoryAssets.set('/studio/ipad.html', {
            contentType: 'text/html; charset=utf-8',
            body: build3DStudioShowcaseHtml({
              localeKey,
              loc,
              shot: sl.shot,
              fmt: FORMAT_IPAD,
              mainTexUrl: `/tex/ios/${langKey}/${sl.tex}.png`,
              secTexUrl: null,
            }),
          });
          await send('Page.navigate', { url: `http://127.0.0.1:${LOCAL_PORT}/studio/ipad.html` });
          await waitStudioDone(send);
          const pShot = await send('Page.captureScreenshot', { format: 'png' });
          await sharp(Buffer.from(pShot.data, 'base64'))
            .removeAlpha()
            .png({ compressionLevel: 9 })
            .toFile(path.join(ipadDir, sl.file));
          totalRendered++;
        }
      }

      console.log(`RENDERED_3D_LOCALE=${localeKey}`);
    }

    ws.close();
    console.log(`ALL_3D_SHOWCASE_COMPLETE=OK TOTAL_PNGS=${totalRendered}`);
  } finally {
    try { chrome.kill(); } catch {}
    try { server.close(); } catch {}
  }
}

main().catch((err) => {
  console.error('BUILD_3D_VISUALS_ERR:', err);
  process.exit(1);
});
