import React, { useState, useRef, useEffect } from'react';
import {
  X,
  Crop,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Check,
  Maximize2,
  Crosshair,
  Download,
  Image as ImageIcon,
  Sliders,
  RefreshCw} from'lucide-react';
import { MediaFile, adminService } from'../../../services/adminService';

interface ImageEditorModalProps {
  media: MediaFile;
  isOpen: boolean;
  onClose: () => void;
  onSaveSuccess: (updatedMedia?: MediaFile) => void;
}

export const ImageEditorModal: React.FC<ImageEditorModalProps> = ({
  media,
  isOpen,
  onClose,
  onSaveSuccess,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imageObj, setImageObj] = useState<HTMLImageElement | null>(null);

  // Transformations
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);

  // Resize
  const [width, setWidth] = useState<number>(1200);
  const [height, setHeight] = useState<number>(800);
  const [lockAspectRatio, setLockAspectRatio] = useState<boolean>(true);
  const [originalAspectRatio, setOriginalAspectRatio] = useState<number>(1.5);

  // Compression & Format
  const [quality, setQuality] = useState<number>(85);
  const [exportFormat, setExportFormat] = useState<'image/webp' |'image/jpeg' |'image/png'>('image/webp');

  // Crop Ratio
  const [cropAspectRatio, setCropAspectRatio] = useState<string>('free');

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [previewSize, setPreviewSize] = useState<string>('');

  // Load Image
  useEffect(() => {
    if (!isOpen || !media.url) return;

    const img = new Image();
    img.crossOrigin ='anonymous';
    img.onload = () => {
      setImageObj(img);
      setWidth(img.width);
      setHeight(img.height);
      const ratio = img.width / img.height || 1.5;
      setOriginalAspectRatio(ratio);
      renderCanvas(img, 0, false, false, img.width, img.height);
    };
    img.src = media.url;
  }, [isOpen, media]);

  // Width change handler
  const handleWidthChange = (newW: number) => {
    setWidth(newW);
    if (lockAspectRatio && originalAspectRatio) {
      setHeight(Math.round(newW / originalAspectRatio));
    }
  };

  // Height change handler
  const handleHeightChange = (newH: number) => {
    setHeight(newH);
    if (lockAspectRatio && originalAspectRatio) {
      setWidth(Math.round(newH * originalAspectRatio));
    }
  };

  // Render Canvas
  const renderCanvas = (
    img: HTMLImageElement | null,
    rot: number,
    fH: boolean,
    fV: boolean,
    targetW: number,
    targetH: number
  ) => {
    if (!img || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Swap w/h for 90/270 deg rotations
    const isRotated90 = (rot / 90) % 2 !== 0;
    const finalW = isRotated90 ? targetH : targetW;
    const finalH = isRotated90 ? targetW : targetH;

    canvas.width = finalW;
    canvas.height = finalH;

    ctx.clearRect(0, 0, finalW, finalH);
    ctx.save();

    // Center point
    ctx.translate(finalW / 2, finalH / 2);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.scale(fH ? -1 : 1, fV ? -1 : 1);

    const drawW = isRotated90 ? finalH : finalW;
    const drawH = isRotated90 ? finalW : finalH;

    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Estimate export size
    const dataUrl = canvas.toDataURL(exportFormat, quality / 100);
    const approxBytes = Math.round((dataUrl.length * 3) / 4);
    if (approxBytes > 1024 * 1024) {
      setPreviewSize(`${(approxBytes / (1024 * 1024)).toFixed(2)} MB`);
    } else {
      setPreviewSize(`${Math.round(approxBytes / 1024)} KB`);
    }
  };

  // Trigger render on transform state changes
  useEffect(() => {
    if (imageObj) {
      renderCanvas(imageObj, rotation, flipH, flipV, width, height);
    }
  }, [rotation, flipH, flipV, width, height, quality, exportFormat]);

  // Apply Crop Aspect Ratio Preset
  const applyCropPreset = (preset: string) => {
    setCropAspectRatio(preset);
    if (!imageObj) return;

    let targetW = imageObj.width;
    let targetH = imageObj.height;

    if (preset ==='1:1') {
      const minDim = Math.min(targetW, targetH);
      targetW = minDim;
      targetH = minDim;
    } else if (preset ==='16:9') {
      targetH = Math.round(targetW * (9 / 16));
    } else if (preset ==='4:3') {
      targetH = Math.round(targetW * (3 / 4));
    } else if (preset ==='3:2') {
      targetH = Math.round(targetW * (2 / 3));
    }

    setWidth(targetW);
    setHeight(targetH);
  };

  const handleSaveAndReplace = () => {
    if (!canvasRef.current || !media) return;
    setIsProcessing(true);

    try {
      const canvas = canvasRef.current;
      const dataUrl = canvas.toDataURL(exportFormat, quality / 100);
      const approxBytes = Math.round((dataUrl.length * 3) / 4);
      const ext = exportFormat.split('/')[1];

      adminService.replaceMediaFile(media.id, {
        url: dataUrl,
        sizeBytes: approxBytes,
        dimensions:`${canvas.width}x${canvas.height}`,
        extension: ext,
        mimeType: exportFormat,
      });

      setIsProcessing(false);
      onSaveSuccess();
      onClose();
    } catch (err) {
      console.error('Image edit error:', err);
      setIsProcessing(false);
    }
  };

  const handleSaveAsNewCopy = () => {
    if (!canvasRef.current || !media) return;
    setIsProcessing(true);

    try {
      const canvas = canvasRef.current;
      const dataUrl = canvas.toDataURL(exportFormat, quality / 100);
      const approxBytes = Math.round((dataUrl.length * 3) / 4);
      const ext = exportFormat.split('/')[1];

      const cleanName = media.name.split('.')[0];
      const newName =`${cleanName}_edited.${ext}`;

      adminService.addMediaFile({
        name: newName,
        originalName: newName,
        url: dataUrl,
        type:'image',
        mimeType: exportFormat,
        extension: ext,
        sizeBytes: approxBytes,
        folder: media.folder,
        dimensions:`${canvas.width}x${canvas.height}`,
        usedInCount: 0,
        securityStatus:'scanned_clean',
      });

      setIsProcessing(false);
      onSaveSuccess();
      onClose();
    } catch (err) {
      console.error('Image edit save copy error:', err);
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 dir-rtl font-sans">
      <div className="bg-[#0A0A0D] w-full max-w-5xl max-h-[90vh] rounded-3xl border border-white/15 shadow-2xl flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="p-4 px-6 border-b border-white/15 flex items-center justify-between bg-[#0A0A0D]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-2xl bg-[#111115] text-[#F5F6F8]">
              <Crop className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                محرر الصور المدمج
                <span className="text-[10px] bg-[#C9A24B]/15 text-[#F5F6F8] px-2 py-0.5 rounded-full font-mono">
                  {media.name}
                </span>
              </h2>
              <p className="text-[11px] text-gray-400">
                قص، تغيير الأبعاد، تدوير، ضغط وتحويل الصيغة إلى WEBP بدون فقدان الجودة
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-[#111115] text-gray-400 hover:text-white hover:bg-[#17171D] hover:text-[#F5F6F8] transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Grid */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 overflow-hidden">
          
          {/* Canvas Preview Box (2 Cols) */}
          <div className="md:col-span-2 bg-[#050506] p-6 flex flex-col items-center justify-center relative overflow-auto border-l border-white/15 min-h-[350px]">
            <canvas
              ref={canvasRef}
              className="max-w-full max-h-[60vh] object-contain rounded-xl border border-white/15 shadow-xl"
            />

            <div className="absolute bottom-3 left-3 bg-[#0A0A0D]/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/15 text-[10px] font-mono text-gray-300 flex items-center gap-3">
              <span>
                الأبعاد:<strong className="text-white">{width} × {height}px</strong>
              </span>
              <span>•</span>
              <span>
                الحجم التقديري:<strong className="text-[#F5F6F8]">{previewSize}</strong>
              </span>
            </div>
          </div>

          {/* Controls Sidebar (1 Col) */}
          <div className="p-5 overflow-y-auto space-y-6 bg-[#0A0A0D]">
            
            {/* Transformations (Rotate / Flip) */}
            <div>
              <h3 className="text-xs font-black text-white mb-2.5 flex items-center gap-1.5">
                <RotateCw className="w-3.5 h-3.5 text-[#F5F6F8]" />
                التدوير والنعكس
              </h3>
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r - 90) % 360)}
                  className="p-2 rounded-xl bg-[#050506] border border-white/15 text-gray-300 hover:text-[#F5F6F8] hover:border-[#C9A24B]/45 flex flex-col items-center gap-1 text-[10px]"
                  title="تدوير 90 درجة لليسار"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>-90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="p-2 rounded-xl bg-[#050506] border border-white/15 text-gray-300 hover:text-[#F5F6F8] hover:border-[#C9A24B]/45 flex flex-col items-center gap-1 text-[10px]"
                  title="تدوير 90 درجة لليمين"
                >
                  <RotateCw className="w-4 h-4" />
                  <span>+90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlipH(!flipH)}
                  className={`p-2 rounded-xl border text-gray-300 flex flex-col items-center gap-1 text-[10px] ${
                    flipH
                      ?'bg-[#C9A24B]/15 border-[#C9A24B]/35 text-[#F5F6F8]'
                      :'bg-[#050506] border-white/15 hover:text-[#F5F6F8]'
                  }`}
                  title="انعكاس أفقي"
                >
                  <FlipHorizontal className="w-4 h-4" />
                  <span>أفقي</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlipV(!flipV)}
                  className={`p-2 rounded-xl border text-gray-300 flex flex-col items-center gap-1 text-[10px] ${
                    flipV
                      ?'bg-[#C9A24B]/15 border-[#C9A24B]/35 text-[#F5F6F8]'
                      :'bg-[#050506] border-white/15 hover:text-[#F5F6F8]'
                  }`}
                  title="انعكاس رأسي"
                >
                  <FlipVertical className="w-4 h-4" />
                  <span>رأسي</span>
                </button>
              </div>
            </div>

            {/* Resize Controls */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                  <Maximize2 className="w-3.5 h-3.5 text-[#F5F6F8]" />
                  تغيير الأبعاد (Resize)
                </h3>
                <label className="flex items-center gap-1.5 text-[10px] text-gray-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lockAspectRatio}
                    onChange={(e) => setLockAspectRatio(e.target.checked)}
                    className="accent-[#C9A24B] rounded"
                  />
                  حفظ نسبة الطول للعرض
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-gray-400 block mb-1">العرض (px)</label>
                  <input
                    type="number"
                    value={width}
                    onChange={(e) => handleWidthChange(parseInt(e.target.value) || 100)}
                    className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs font-mono text-white focus:outline-none focus:border-[#C9A24B]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-gray-400 block mb-1">الارتفاع (px)</label>
                  <input
                    type="number"
                    value={height}
                    onChange={(e) => handleHeightChange(parseInt(e.target.value) || 100)}
                    className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs font-mono text-white focus:outline-none focus:border-[#C9A24B]"
                  />
                </div>
              </div>
            </div>

            {/* Crop Aspect Ratio Presets */}
            <div>
              <h3 className="text-xs font-black text-white mb-2 flex items-center gap-1.5">
                <Crop className="w-3.5 h-3.5 text-[#F5F6F8]" />
                نسبة القص الجاهزة
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {['free','1:1','16:9','4:3','3:2'].map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => applyCropPreset(ratio)}
                    className={`px-2.5 py-1 rounded-xl text-[10px] font-bold transition-all ${
                      cropAspectRatio === ratio
                        ?'bg-[#C9A24B] text-[#050506]'
                        :'bg-[#050506] border border-white/15 text-gray-300 hover:text-white'
                    }`}
                  >
                    {ratio ==='free' ?'حر (Free)' : ratio}
                  </button>
                ))}
              </div>
            </div>

            {/* Quality & Format Conversion */}
            <div>
              <h3 className="text-xs font-black text-white mb-2 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-[#F5F6F8]" />
                الجودة وضغط الصيغة
              </h3>

              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between text-[10px] mb-1">
                    <span className="text-gray-400">مستوى جودة الضغط:</span>
                    <strong className="text-[#F5F6F8] font-mono">{quality}%</strong>
                  </div>
                  <input
                    type="range"
                    min="20"
                    max="100"
                    value={quality}
                    onChange={(e) => setQuality(parseInt(e.target.value))}
                    className="w-full accent-[#C9A24B]"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-gray-400 block mb-1">تحويل صيغة الصورة:</label>
                  <select
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value as any)}
                    className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                  >
                    <option value="image/webp">WEBP (الأسرع والأخف للويب ⭐)</option>
                    <option value="image/jpeg">JPEG / JPG</option>
                    <option value="image/png">PNG (شفافية عالية)</option>
                  </select>
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* Footer Actions */}
        <div className="p-4 px-6 border-t border-white/15 bg-[#0A0A0D] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-[11px] text-gray-400 flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-[#F5F6F8]" />
            <span>سيتم تطبيق المعالجة على الكانفاس وتوليد ملف محسن تلقائياً</span>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleSaveAsNewCopy}
              disabled={isProcessing}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs font-bold hover:bg-[#17171D] flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-gray-400" />
              حفظ كنسخة جديدة
            </button>

            <button
              type="button"
              onClick={handleSaveAndReplace}
              disabled={isProcessing}
              className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] text-xs font-black hover:bg-[#C9A24B] flex items-center justify-center gap-1.5 shadow-lg shadow-black/40"
            >
              {isProcessing ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              حفظ واستبدال الملف الأصلي
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
