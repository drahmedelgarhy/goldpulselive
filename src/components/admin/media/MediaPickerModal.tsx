import React, { useState, useEffect } from'react';
import {
  X,
  Search,
  Upload,
  Check,
  Folder,
  Image as ImageIcon,
  Film,
  FileText,
  Plus,
  ShieldCheck,
  AlertCircle,
  Crosshair} from'lucide-react';
import { adminService, MediaFile, MediaFolder } from'../../../services/adminService';

interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMedia: (media: MediaFile) => void;
  filterType?:'image' |'video' |'pdf' |'document' |'all';
  title?: string;
}

export const MediaPickerModal: React.FC<MediaPickerModalProps> = ({
  isOpen,
  onClose,
  onSelectMedia,
  filterType ='all',
  title ='اختيار ملف من مكتبة الوسائط المركزية',
}) => {
  const [activeTab, setActiveTab] = useState<'library' |'upload'>('library');
  const [mediaList, setMediaList] = useState<MediaFile[]>([]);
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<string>('All');
  const [search, setSearch] = useState<string>('');
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);

  // Upload tab state
  const [uploadFolder, setUploadFolder] = useState<string>('General');
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setMediaList(adminService.getMediaList());
      setFolders(adminService.getMediaFolders());
      setSelectedMediaId(null);
      setUploadError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = mediaList.filter((m) => {
    const matchFolder = selectedFolder ==='All' || m.folder === selectedFolder;
    const matchSearch = m.name.toLowerCase().includes(search.toLowerCase());
    const matchType =
      filterType ==='all' ||
      (filterType ==='image' && (m.type ==='image' || m.type ==='icon' || m.type ==='logo')) ||
      (filterType ==='video' && m.type ==='video') ||
      (filterType ==='document' && (m.type ==='pdf' || m.type ==='document' || m.type ==='archive'));
    return matchFolder && matchSearch && matchType;
  });

  const selectedMedia = mediaList.find((m) => m.id === selectedMediaId);

  // Handle local File Upload
  const handleProcessFiles = async (files: FileList | File[]) => {
    setUploadError(null);
    setIsUploading(true);

    const fileArray = Array.from(files);
    for (const file of fileArray) {
      // Validate
      const validation = adminService.validateAndScanFile(file);
      if (!validation.isValid) {
        setUploadError(validation.errorMessage ||'ملف غير مسموح به');
        setIsUploading(false);
        return;
      }

      // Convert File to Data URL
      await new Promise<void>((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const dataUrl = e.target?.result as string;

          // Estimate image dimensions if image
          if (file.type.startsWith('image/')) {
            const img = new Image();
            img.onload = () => {
              adminService.addMediaFile({
                name: file.name,
                originalName: file.name,
                url: dataUrl,
                type: validation.detectedType,
                mimeType: file.type,
                extension: validation.extension,
                sizeBytes: file.size,
                folder: uploadFolder,
                dimensions:`${img.width}x${img.height}`,
                usedInCount: 1,
                securityStatus:'scanned_clean',
              });
              resolve();
            };
            img.onerror = () => {
              adminService.addMediaFile({
                name: file.name,
                originalName: file.name,
                url: dataUrl,
                type: validation.detectedType,
                mimeType: file.type,
                extension: validation.extension,
                sizeBytes: file.size,
                folder: uploadFolder,
                usedInCount: 1,
                securityStatus:'scanned_clean',
              });
              resolve();
            };
            img.src = dataUrl;
          } else {
            adminService.addMediaFile({
              name: file.name,
              originalName: file.name,
              url: dataUrl,
              type: validation.detectedType,
              mimeType: file.type,
              extension: validation.extension,
              sizeBytes: file.size,
              folder: uploadFolder,
              usedInCount: 1,
              securityStatus:'scanned_clean',
            });
            resolve();
          }
        };
        reader.readAsDataURL(file);
      });
    }

    const updatedList = adminService.getMediaList();
    setMediaList(updatedList);
    setIsUploading(false);
    if (updatedList.length > 0) {
      setSelectedMediaId(updatedList[0].id);
    }
    setActiveTab('library');
  };

  const handleConfirmSelect = () => {
    if (selectedMedia) {
      onSelectMedia(selectedMedia);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 dir-rtl font-sans">
      <div className="bg-[#0A0A0D] w-full max-w-5xl max-h-[88vh] rounded-3xl border border-white/15 shadow-2xl flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="p-4 px-6 border-b border-white/15 flex items-center justify-between bg-[#0A0A0D]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-2xl bg-[#111115] text-[#F5F6F8]">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-white">{title}</h2>
              <p className="text-[11px] text-gray-400">اختر أصلًا رقميًا متوافقًا للاستخدام المباشر في هذا النموذج</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-[#111115] text-gray-400 hover:text-white transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation & Filters */}
        <div className="p-4 px-6 bg-[#0A0A0D] border-b border-white/15 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          
          <div className="flex items-center gap-2 bg-[#050506] p-1 rounded-2xl border border-white/15">
            <button
              onClick={() => setActiveTab('library')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab ==='library'
                  ?'bg-[#C9A24B] text-[#050506] shadow-md'
                  :'text-gray-400 hover:text-white'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>المكتبة المركزية ({filtered.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('upload')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab ==='upload'
                  ?'bg-[#C9A24B] text-[#050506] shadow-md'
                  :'text-gray-400 hover:text-white'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>رفع ملف جديد</span>
            </button>
          </div>

          {activeTab ==='library' && (
            <div className="flex items-center gap-2">
              {/* Folder Selector */}
              <select
                value={selectedFolder}
                onChange={(e) => setSelectedFolder(e.target.value)}
                className="p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
              >
                <option value="All">كل المجلدات �</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.name}>
                    {f.name}
                  </option>
                ))}
              </select>

              {/* Search Box */}
              <div className="relative w-48">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="بحث باسم الملف..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pr-8 pl-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
            </div>
          )}

        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-[#050506]">
          
          {activeTab ==='library' && (
            <div>
              {filtered.length === 0 ? (
                <div className="py-16 text-center text-gray-400">
                  <Folder className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                  <p className="text-xs font-bold">لا توجد وسائط طابقت معايير البحث والفلترة</p>
                  <button
                    onClick={() => setActiveTab('upload')}
                    className="mt-3 px-4 py-2 rounded-xl bg-[#C9A24B] text-[#050506] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>رفع ملف لهذه المكتبة</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {filtered.map((item) => {
                    const isSelected = selectedMediaId === item.id;
                    return (
                      <div
                        key={item.id}
                        onClick={() => setSelectedMediaId(item.id)}
                        className={`bg-[#0A0A0D] rounded-2xl border overflow-hidden cursor-pointer group transition-all relative ${
                          isSelected
                            ?'border-[#C9A24B]/35 ring-2 ring-[#C9A24B]/30 shadow-xl'
                            :'border-white/15 hover:border-[#C9A24B]/45'
                        }`}
                      >
                        {/* Check badge */}
                        {isSelected && (
                          <div className="absolute top-2 right-2 z-10 bg-[#C9A24B] text-[#050506] p-1 rounded-full shadow-lg">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </div>
                        )}

                        <div className="h-28 bg-[#050506] relative overflow-hidden flex items-center justify-center p-1">
                          {item.type ==='video' ? (
                            <div className="flex flex-col items-center justify-center text-[#F5F6F8]">
                              <Film className="w-8 h-8 mb-1" />
                              <span className="text-[9px] font-mono">فيديو MP4</span>
                            </div>
                          ) : item.type ==='pdf' || item.type ==='document' ? (
                            <div className="flex flex-col items-center justify-center text-[#F5F6F8]">
                              <FileText className="w-8 h-8 mb-1" />
                              <span className="text-[9px] font-mono uppercase">{item.extension ||'DOC'}</span>
                            </div>
                          ) : (
                            <img
                              src={item.url}
                              alt={item.name}
                              className="w-full h-full object-cover rounded-xl group-hover:scale-105 transition-transform"
                            />
                          )}
                        </div>

                        <div className="p-2.5">
                          <p className="text-[11px] font-bold text-white truncate" title={item.name}>
                            {item.name}
                          </p>
                          <div className="flex items-center justify-between mt-1 text-[9px] text-gray-400">
                            <span>{item.folder}</span>
                            <span className="font-mono text-gray-500">
                              {Math.round(item.sizeBytes / 1024)} KB
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab ==='upload' && (
            <div className="max-w-xl mx-auto space-y-4">
              
              <div className="flex items-center justify-between bg-[#0A0A0D] p-3 rounded-2xl border border-white/15">
                <label className="text-xs font-bold text-gray-300">اختر مجلد الحفظ المطلوب:</label>
                <select
                  value={uploadFolder}
                  onChange={(e) => setUploadFolder(e.target.value)}
                  className="p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                >
                  {folders.map((f) => (
                    <option key={f.id} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Drag & Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (e.dataTransfer.files) handleProcessFiles(e.dataTransfer.files);
                }}
                className={`p-10 rounded-3xl border-2 border-dashed text-center transition-all flex flex-col items-center justify-center gap-3 ${
                  dragActive
                    ?'border-[#C9A24B]/35 bg-[#111115]'
                    :'border-white/15 bg-[#0A0A0D] hover:border-[#C9A24B]/45'
                }`}
              >
                <div className="p-4 rounded-full bg-[#050506] border border-white/15 text-[#F5F6F8]">
                  <Upload className="w-8 h-8" />
                </div>

                <div>
                  <h3 className="text-sm font-black text-white">اسحب الملفات وأفلتها هنا للرفع الفوري</h3>
                  <p className="text-xs text-gray-400 mt-1">
                    يدعم الصور (PNG, WEBP, JPG, SVG)، الفيديوهات (MP4)، المستندات (PDF, XLSX, CSV)
                  </p>
                </div>

                <label className="cursor-pointer px-5 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#C9A24B] transition-all shadow-lg shadow-black/40">
                  <span>تصفح جهاز الكمبيوتر / الجوال</span>
                  <input
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) handleProcessFiles(e.target.files);
                    }}
                  />
                </label>
              </div>

              {uploadError && (
                <div className="p-3.5 rounded-2xl bg-[#111115] border border-white/15 text-[#D4D7DE] text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}

              {isUploading && (
                <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 text-center text-xs text-[#F5F6F8] flex items-center justify-center gap-2">
                  <Crosshair className="w-4 h-4 animate-spin" />
                  <span>جاري فحص الملف ومعالجته أمنياً وحفظه بالمنصة...</span>
                </div>
              )}

            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 px-6 border-t border-white/15 bg-[#0A0A0D] flex items-center justify-between">
          <div className="text-xs text-gray-400">
            {selectedMedia ? (
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#F5F6F8]" />
                <span>تم تحديد:<strong className="text-white">{selectedMedia.name}</strong> ({selectedMedia.folder})</span>
              </span>
            ) : (
              <span>يرجى اختيار أصل ميديا من القائمة أعلاه للمتابعة</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#111115] text-gray-300 text-xs font-bold hover:text-white"
            >
              إلغاء
            </button>
            <button
              onClick={handleConfirmSelect}
              disabled={!selectedMedia}
              className="px-5 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs disabled:opacity-50 hover:bg-[#C9A24B] transition-all shadow-lg shadow-black/40"
            >
              تأكيد واستخدام
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
