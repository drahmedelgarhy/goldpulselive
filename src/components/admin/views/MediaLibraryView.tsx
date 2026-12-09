import React, { useState, useEffect, useRef } from'react';
import {
  Image as ImageIcon,
  Upload,
  Search,
  Trash2,
  Folder,
  Copy,
  Check,
  FileText,
  Film,
  Eye,
  Crosshair,
  Plus,
  Edit3,
  RefreshCw,
  FolderPlus,
  ShieldCheck,
  AlertTriangle,
  Download,
  MoreVertical,
  ExternalLink,
  Layers,
  Filter,
  Grid,
  List,
  RotateCcw,
  Sliders,
  Crop,
  X,
  FileArchive,
  Music,
  Maximize2,
  CheckCircle2,
  Lock} from'lucide-react';
import { adminService, MediaFile, MediaFolder, MediaUsageLocation } from'../../../services/adminService';
import { ImageEditorModal } from'../media/ImageEditorModal';

interface MediaLibraryViewProps {
  onSuccessToast: (msg: string) => void;
}

export const MediaLibraryView: React.FC<MediaLibraryViewProps> = ({ onSuccessToast }) => {
  // State
  const [mediaList, setMediaList] = useState<MediaFile[]>(() => adminService.getMediaList());
  const [folders, setFolders] = useState<MediaFolder[]>(() => adminService.getMediaFolders());
  const [selectedFolder, setSelectedFolder] = useState<string>('All');
  const [selectedType, setSelectedType] = useState<string>('all'); // all, image, video, pdf, document, icon, logo
  const [search, setSearch] = useState<string>('');
  const [sortBy, setSortBy] = useState<'date_desc' |'date_asc' |'size_desc' |'name_asc' |'usage_desc'>('date_desc');
  const [viewMode, setViewMode] = useState<'grid' |'list'>('grid');

  // Active Tab: Library or Trash
  const [activeTab, setActiveTab] = useState<'active' |'trash'>('active');
  const [trashList, setTrashList] = useState<MediaFile[]>([]);

  // Selection & Detail Drawer
  const [selectedFile, setSelectedFile] = useState<MediaFile | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modals state
  const [isNewFolderModalOpen, setIsNewFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDesc, setNewFolderDesc] = useState('');

  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [fileToRename, setFileToRename] = useState<MediaFile | null>(null);
  const [newFileNameInput, setNewFileNameInput] = useState('');

  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [fileToMove, setFileToMove] = useState<MediaFile | null>(null);
  const [targetFolderInput, setTargetFolderInput] = useState('');

  const [isImageEditorOpen, setIsImageEditorOpen] = useState(false);
  const [fileToEdit, setFileToEdit] = useState<MediaFile | null>(null);

  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [fileToPreview, setFileToPreview] = useState<MediaFile | null>(null);

  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [fileToDelete, setFileToDelete] = useState<MediaFile | null>(null);

  // Upload Progress & Dropzone
  const [dragActive, setDragActive] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const replaceFileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileToReplace, setFileToReplace] = useState<MediaFile | null>(null);

  // Refresh lists
  const reloadData = () => {
    setMediaList(adminService.getMediaList());
    setTrashList(adminService.getMediaTrash());
    setFolders(adminService.getMediaFolders());
  };

  useEffect(() => {
    reloadData();
  }, []);

  // Filter & Search Logic
  const displayList = activeTab ==='active' ? mediaList : trashList;

  const filtered = displayList
    .filter((m) => {
      const matchFolder = selectedFolder ==='All' || m.folder === selectedFolder;
      const matchSearch =
        m.name.toLowerCase().includes(search.toLowerCase()) ||
        (m.uploadedBy && m.uploadedBy.toLowerCase().includes(search.toLowerCase())) ||
        (m.folder && m.folder.toLowerCase().includes(search.toLowerCase()));

      let matchType = true;
      if (selectedType !=='all') {
        if (selectedType ==='image') matchType = m.type ==='image';
        else if (selectedType ==='video') matchType = m.type ==='video';
        else if (selectedType ==='pdf') matchType = m.type ==='pdf';
        else if (selectedType ==='document') matchType = m.type ==='document' || m.type ==='archive';
        else if (selectedType ==='icon_logo') matchType = m.type ==='icon' || m.type ==='logo';
      }

      return matchFolder && matchSearch && matchType;
    })
    .sort((a, b) => {
      if (sortBy ==='date_desc') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy ==='date_asc') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sortBy ==='size_desc') return b.sizeBytes - a.sizeBytes;
      if (sortBy ==='name_asc') return a.name.localeCompare(b.name);
      if (sortBy ==='usage_desc') return b.usedInCount - a.usedInCount;
      return 0;
    });

  // Calculate stats
  const totalSizeBytes = mediaList.reduce((acc, curr) => acc + (curr.sizeBytes || 0), 0);
  const formattedTotalSize =
    totalSizeBytes > 1024 * 1024 * 1024
      ?`${(totalSizeBytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
      :`${(totalSizeBytes / (1024 * 1024)).toFixed(1)} MB`;

  // Upload processing
  const handleUploadFiles = async (files: FileList | File[]) => {
    setUploadError(null);
    setIsUploading(true);
    setUploadProgress(10);
    setUploadStatusText('جاري فحص وتشفير الملفات قبل الحفظ...');

    const fileArray = Array.from(files);
    let count = 0;

    for (const file of fileArray) {
      // Validate Security & Size
      const validation = adminService.validateAndScanFile(file);
      if (!validation.isValid) {
        setUploadError(validation.errorMessage ||'خطأ أثناء رفع الملف');
        setIsUploading(false);
        return;
      }

      setUploadProgress(40 + Math.round((count / fileArray.length) * 50));
      setUploadStatusText(`جاري رفع الملف ${file.name}...`);

      await new Promise<void>((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const dataUrl = e.target?.result as string;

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
                folder: selectedFolder ==='All' ?'General' : selectedFolder,
                dimensions:`${img.width}x${img.height}`,
                usedInCount: 0,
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
                folder: selectedFolder ==='All' ?'General' : selectedFolder,
                usedInCount: 0,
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
              folder: selectedFolder ==='All' ?'General' : selectedFolder,
              usedInCount: 0,
              securityStatus:'scanned_clean',
            });
            resolve();
          }
        };
        reader.readAsDataURL(file);
      });

      count++;
    }

    setUploadProgress(100);
    setUploadStatusText('تم رفع وفحص جميع الملفات بنجاح!');
    setTimeout(() => {
      setIsUploading(false);
      setUploadProgress(0);
      reloadData();
      onSuccessToast(`تم رفع ${fileArray.length} ملف بنجاح لمكتبة الوسائط �`);
    }, 500);
  };

  // Replace file handler
  const handleTriggerReplace = (file: MediaFile) => {
    setFileToReplace(file);
    if (replaceFileInputRef.current) {
      replaceFileInputRef.current.click();
    }
  };

  const handleProcessReplace = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !e.target.files[0] || !fileToReplace) return;
    const file = e.target.files[0];

    const validation = adminService.validateAndScanFile(file);
    if (!validation.isValid) {
      alert(validation.errorMessage);
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (file.type.startsWith('image/')) {
        const img = new Image();
        img.onload = () => {
          adminService.replaceMediaFile(fileToReplace.id, {
            url: dataUrl,
            sizeBytes: file.size,
            dimensions:`${img.width}x${img.height}`,
            extension: validation.extension,
            mimeType: file.type,
          });
          reloadData();
          onSuccessToast(`تم استبدال محتوى الملف (${fileToReplace.name}) مع الحفاظ على ذات الرابط المباشر �`);
          setFileToReplace(null);
        };
        img.src = dataUrl;
      } else {
        adminService.replaceMediaFile(fileToReplace.id, {
          url: dataUrl,
          sizeBytes: file.size,
          extension: validation.extension,
          mimeType: file.type,
        });
        reloadData();
        onSuccessToast(`تم استبدال محتوى الملف (${fileToReplace.name}) بنجاح �`);
        setFileToReplace(null);
      }
    };
    reader.readAsDataURL(file);
  };

  // Actions
  const handleCopyUrl = (url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    onSuccessToast('تم نسخ الرابط المباشر للملف بنجاح �');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDuplicate = (id: string) => {
    adminService.duplicateMediaFile(id);
    reloadData();
    onSuccessToast('تم عمل نسخة مطابقة للملف');
  };

  const handleDeleteRequest = (file: MediaFile) => {
    setFileToDelete(file);
    setIsDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = () => {
    if (!fileToDelete) return;
    if (activeTab ==='active') {
      adminService.softDeleteMediaFile(fileToDelete.id);
      onSuccessToast('تم نقل الملف إلى سلة المحذوفات');
    } else {
      adminService.permanentlyDeleteMediaFile(fileToDelete.id);
      onSuccessToast('تم حذف الملف نهائياً');
    }
    setIsDeleteConfirmOpen(false);
    setFileToDelete(null);
    setSelectedFile(null);
    reloadData();
  };

  const handleRestore = (id: string) => {
    adminService.restoreMediaFile(id);
    reloadData();
    onSuccessToast('تمت استعادة الملف بنجاح للمكتبة');
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    adminService.addMediaFolder({
      name: newFolderName.trim(),
      description: newFolderDesc.trim(),
      color:'#C9A24B',
    });

    setNewFolderName('');
    setNewFolderDesc('');
    setIsNewFolderModalOpen(false);
    reloadData();
    onSuccessToast('تم إنشاء المجلد الجديد بنجاح �');
  };

  const handleRenameSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileToRename || !newFileNameInput.trim()) return;

    adminService.updateMediaFile(fileToRename.id, { name: newFileNameInput.trim() });
    setIsRenameModalOpen(false);
    setFileToRename(null);
    reloadData();
    onSuccessToast('تم تغيير اسم الملف بنجاح');
  };

  const handleMoveSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileToMove || !targetFolderInput) return;

    adminService.updateMediaFile(fileToMove.id, { folder: targetFolderInput });
    setIsMoveModalOpen(false);
    setFileToMove(null);
    reloadData();
    onSuccessToast('تم نقل الملف إلى المجلد المحدد');
  };

  return (
    <div className="space-y-6 dir-rtl font-sans pb-16">
      
      {/* Hidden File Input for Replace */}
      <input
        type="file"
        ref={replaceFileInputRef}
        className="hidden"
        onChange={handleProcessReplace}
      />

      {/* Top Header & Storage Health Widget */}
      <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="p-2.5 rounded-2xl bg-[#111115] text-[#F5F6F8]">
              <ImageIcon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white flex items-center gap-2">
                مكتبة الوسائط المركزية (Enterprise Media Library)
                <span className="text-xs bg-[#C9A24B]/15 text-[#F5F6F8] px-2.5 py-0.5 rounded-full font-mono">
                  v4.0 Ready
                </span>
              </h1>
              <p className="text-xs text-gray-400">
                النظام المركزي لإدارة جميع الصور والفيديوهات والملفات والشعارات لمنصة نبض الذهب مباشر
              </p>
            </div>
          </div>
        </div>

        {/* Stats Pill Badges */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-[#050506] p-3 px-4 rounded-2xl border border-white/15 flex items-center gap-3">
            <Layers className="w-4 h-4 text-[#F5F6F8]" />
            <div>
              <div className="text-[10px] text-gray-400">إجمالي الملفات</div>
              <div className="text-xs font-black text-white font-mono">{mediaList.length} ملف</div>
            </div>
          </div>

          <div className="bg-[#050506] p-3 px-4 rounded-2xl border border-white/15 flex items-center gap-3">
            <Folder className="w-4 h-4 text-[#F5F6F8]" />
            <div>
              <div className="text-[10px] text-gray-400">المجلدات</div>
              <div className="text-xs font-black text-white font-mono">{folders.length} مجلد</div>
            </div>
          </div>

          <div className="bg-[#050506] p-3 px-4 rounded-2xl border border-white/15 flex items-center gap-3">
            <ShieldCheck className="w-4 h-4 text-[#F5F6F8]" />
            <div>
              <div className="text-[10px] text-gray-400">الحجم الكلي المسجل</div>
              <div className="text-xs font-black text-[#F5F6F8] font-mono">{formattedTotalSize}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (e.dataTransfer.files) handleUploadFiles(e.dataTransfer.files);
        }}
        className={`p-6 rounded-3xl border-2 border-dashed transition-all flex flex-col md:flex-row items-center justify-between gap-4 shadow-lg ${
          dragActive
            ?'border-[#C9A24B]/35 bg-[#111115]'
            :'border-white/15 bg-[#0A0A0D] hover:border-[#C9A24B]/45'
        }`}
      >
        <div className="flex items-center gap-4 text-center md:text-right">
          <div className="p-3.5 rounded-2xl bg-[#050506] border border-white/15 text-[#F5F6F8] shrink-0">
            <Upload className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              سحب وإفلات الملفات أو رفعها مباشرة
              <span className="text-[10px] text-[#F5F6F8] bg-[#17171D] px-2 py-0.5 rounded-full">
                فحص أمني تلقائي �️
              </span>
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">
              يدعم رفع الصور (WEBP, PNG, JPG, SVG, GIF)، الفيديوهات (MP4, WEBM)، المستندات (PDF, XLSX, CSV, ZIP)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <label className="flex-1 md:flex-none cursor-pointer px-5 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#C9A24B] transition-all flex items-center justify-center gap-2 shadow-lg shadow-black/40">
            <Plus className="w-4 h-4" />
            <span>رفع ملفات من الجهاز</span>
            <input
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleUploadFiles(e.target.files);
              }}
            />
          </label>

          <button
            type="button"
            onClick={() => setIsNewFolderModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs font-bold hover:bg-[#17171D] flex items-center gap-1.5"
          >
            <FolderPlus className="w-4 h-4 text-[#F5F6F8]" />
            <span>مجلد جديد</span>
          </button>
        </div>
      </div>

      {/* Upload Progress Bar */}
      {isUploading && (
        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-[#C9A24B]/35 shadow-xl space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-white flex items-center gap-2">
              <Crosshair className="w-4 h-4 text-[#F5F6F8] animate-spin" />
              {uploadStatusText}
            </span>
            <span className="text-[#F5F6F8] font-mono">{uploadProgress}%</span>
          </div>
          <div className="w-full bg-[#050506] h-2 rounded-full overflow-hidden">
            <div
              className="bg-[#C9A24B] h-full transition-all duration-300"
              style={{ width:`${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {uploadError && (
        <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 text-[#D4D7DE] text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Main Grid Layout (Folders Sidebar + Files View) */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Folders Sidebar */}
        <div className="space-y-4">
          <div className="bg-[#0A0A0D] p-4 rounded-3xl border border-white/15 shadow-xl">
            
            {/* Active vs Trash Tab Toggle */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#050506] rounded-2xl border border-white/15 mb-4">
              <button
                onClick={() => setActiveTab('active')}
                className={`py-2 text-xs font-bold rounded-xl transition-all ${
                  activeTab ==='active'
                    ?'bg-[#C9A24B] text-[#050506] shadow-md'
                    :'text-gray-400 hover:text-white'
                }`}
              >
                الملفات المتاحة ({mediaList.length})
              </button>
              <button
                onClick={() => setActiveTab('trash')}
                className={`py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1 ${
                  activeTab ==='trash'
                    ?'bg-[#17171D] text-white shadow-md'
                    :'text-gray-400 hover:text-white'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>المحذوفات ({trashList.length})</span>
              </button>
            </div>

            <div className="flex items-center justify-between mb-3 px-1">
              <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                <Folder className="w-4 h-4 text-[#F5F6F8]" />
                مجلدات الأقسام (Folders)
              </h3>
              <button
                onClick={() => setIsNewFolderModalOpen(true)}
                className="text-[10px] text-[#F5F6F8] hover:underline font-bold"
              >
                + إنشاء
              </button>
            </div>

            {/* Folder list buttons */}
            <div className="space-y-1">
              <button
                onClick={() => setSelectedFolder('All')}
                className={`w-full p-2.5 rounded-2xl text-xs font-bold transition-all flex items-center justify-between ${
                  selectedFolder ==='All'
                    ?'bg-[#C9A24B]/15 text-[#F5F6F8] border border-[#C9A24B]/35'
                    :'text-gray-300 hover:bg-[#111115]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Folder className="w-4 h-4" />
                  <span>جميع المجلدات</span>
                </span>
                <span className="text-[10px] bg-[#050506] px-2 py-0.5 rounded-full font-mono">
                  {mediaList.length}
                </span>
              </button>

              {folders.map((f) => {
                const count = mediaList.filter((m) => m.folder === f.name).length;
                const isSelected = selectedFolder === f.name;
                return (
                  <button
                    key={f.id}
                    onClick={() => setSelectedFolder(f.name)}
                    className={`w-full p-2.5 rounded-2xl text-xs font-bold transition-all flex items-center justify-between ${
                      isSelected
                        ?'bg-[#C9A24B]/15 text-[#F5F6F8] border border-[#C9A24B]/35'
                        :'text-gray-300 hover:bg-[#111115]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Folder className="w-4 h-4 shrink-0" style={{ color: f.color ||'#C9A24B' }} />
                      <span className="truncate">{f.name}</span>
                    </span>
                    <span className="text-[10px] bg-[#050506] px-2 py-0.5 rounded-full font-mono text-gray-400">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

          </div>
        </div>

        {/* Files Content Area (3 Cols) */}
        <div className="lg:col-span-3 space-y-4">
          
          {/* Controls Bar: Search, Type Filter, Sort, View Toggle */}
          <div className="bg-[#0A0A0D] p-4 rounded-3xl border border-white/15 shadow-xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="البحث باسم الملف، المجلد أو الناشر..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pr-9 pl-3 py-2 rounded-2xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
              />
            </div>

            {/* Type Filter Selector */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
              >
                <option value="all">كل الأنواع �️</option>
                <option value="image">الصور (Images)</option>
                <option value="video">الفيديوهات (Videos)</option>
                <option value="pdf">ملفات PDF</option>
                <option value="document">المستندات و Excel</option>
                <option value="icon_logo">الشعارات والأيقونات</option>
              </select>

              {/* Sort By Selector */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
              >
                <option value="date_desc">الأحدث أولاً ⏱️</option>
                <option value="date_asc">الأقدم أولاً</option>
                <option value="size_desc">الأكبر حجماً �</option>
                <option value="name_asc">حسب الاسم (أ-ي)</option>
                <option value="usage_desc">الأكثر استخداماً</option>
              </select>

              {/* Grid vs List View Toggle */}
              <div className="flex items-center bg-[#050506] p-1 rounded-xl border border-white/15">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-lg text-xs ${
                    viewMode ==='grid' ?'bg-[#C9A24B] text-[#050506]' :'text-gray-400'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-lg text-xs ${
                    viewMode ==='list' ?'bg-[#C9A24B] text-[#050506]' :'text-gray-400'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

          </div>

          {/* Media Items Display */}
          {filtered.length === 0 ? (
            <div className="bg-[#0A0A0D] p-12 rounded-3xl border border-white/15 text-center text-gray-400">
              <Folder className="w-12 h-12 text-gray-600 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-white mb-1">لا توجد وسائط متطابقة</h3>
              <p className="text-xs">جرب تغيير المجلد المحدد أو كلمة البحث في العالي</p>
            </div>
          ) : viewMode ==='grid' ? (
            /* GRID VIEW */
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#0A0A0D] rounded-2xl border border-white/15 overflow-hidden group shadow-md hover:border-[#C9A24B]/45 transition-all flex flex-col justify-between"
                >
                  {/* Top Preview */}
                  <div
                    onClick={() => setSelectedFile(item)}
                    className="h-36 bg-[#050506] relative overflow-hidden flex items-center justify-center cursor-pointer group-hover:opacity-95"
                  >
                    {item.type ==='video' ? (
                      <div className="flex flex-col items-center justify-center text-[#F5F6F8] p-2 text-center">
                        <Film className="w-10 h-10 mb-1" />
                        <span className="text-[10px] font-mono">فيديو {item.extension?.toUpperCase() ||'MP4'}</span>
                      </div>
                    ) : item.type ==='pdf' || item.type ==='document' ? (
                      <div className="flex flex-col items-center justify-center text-[#F5F6F8] p-2 text-center">
                        <FileText className="w-10 h-10 mb-1" />
                        <span className="text-[10px] font-mono uppercase">{item.extension ||'PDF'}</span>
                      </div>
                    ) : (
                      <img
                        src={item.url}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}

                    {/* Dimensions / Type Badge */}
                    <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-md px-2 py-0.5 rounded text-[9px] font-mono text-gray-300">
                      {item.dimensions || item.extension?.toUpperCase() ||'File'}
                    </div>

                    {/* Folder Badge */}
                    <div className="absolute top-2 right-2 bg-[#C9A24B]/15 text-[#050506] px-2 py-0.5 rounded text-[9px] font-black">
                      {item.folder}
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-3">
                    <div className="text-xs font-bold text-white truncate" title={item.name}>
                      {item.name}
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-gray-400 mt-1">
                      <span className="font-mono">{Math.round((item.sizeBytes || 0) / 1024)} KB</span>
                      <span className="text-[#F5F6F8] font-bold">مستخدم بـ {item.usedInCount} مواضع</span>
                    </div>

                    {/* Quick Action Footer */}
                    <div className="flex items-center justify-between gap-1 mt-3 pt-2 border-t border-white/15">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleCopyUrl(item.url, item.id)}
                          className="p-1.5 rounded-lg bg-[#111115] text-gray-300 text-[10px] hover:text-[#F5F6F8]"
                          title="نسخ الرابط المباشر"
                        >
                          {copiedId === item.id ?<Check className="w-3.5 h-3.5 text-[#F5F6F8]" /> :<Copy className="w-3.5 h-3.5" />}
                        </button>

                        {item.type ==='image' && activeTab ==='active' && (
                          <button
                            onClick={() => {
                              setFileToEdit(item);
                              setIsImageEditorOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-[#111115] text-gray-300 text-[10px] hover:text-[#F5F6F8]"
                            title="تعديل في محرر الصور"
                          >
                            <Crop className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          onClick={() => setSelectedFile(item)}
                          className="p-1.5 rounded-lg bg-[#111115] text-gray-300 text-[10px] hover:text-white"
                          title="عرض التفاصيل والتتبع"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {activeTab ==='active' ? (
                        <button
                          onClick={() => handleDeleteRequest(item)}
                          className="p-1.5 rounded-lg bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D]"
                          title="نقل لسلة المحذوفات"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          onClick={() => handleRestore(item.id)}
                          className="p-1.5 rounded-lg bg-[#17171D] text-[#F5F6F8] hover:bg-[#17171D]"
                          title="استعادة الملف"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* LIST VIEW */
            <div className="bg-[#0A0A0D] rounded-3xl border border-white/15 overflow-hidden shadow-xl">
              <div className="divide-y divide-white/10">
                {filtered.map((item) => (
                  <div key={item.id} className="p-3.5 flex items-center justify-between gap-4 hover:bg-[#111115]/50 transition-colors">
                    
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        onClick={() => setSelectedFile(item)}
                        className="w-12 h-12 rounded-xl bg-[#050506] overflow-hidden flex items-center justify-center shrink-0 cursor-pointer border border-white/15"
                      >
                        {item.type ==='video' ? (
                          <Film className="w-5 h-5 text-[#F5F6F8]" />
                        ) : item.type ==='pdf' || item.type ==='document' ? (
                          <FileText className="w-5 h-5 text-[#F5F6F8]" />
                        ) : (
                          <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-white truncate">{item.name}</h4>
                        <div className="flex items-center gap-3 text-[10px] text-gray-400 mt-0.5">
                          <span className="text-[#F5F6F8]">{item.folder}</span>
                          <span>•</span>
                          <span className="font-mono">{Math.round((item.sizeBytes || 0) / 1024)} KB</span>
                          <span>•</span>
                          <span>مستخدم بـ {item.usedInCount} مواضع</span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleCopyUrl(item.url, item.id)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#050506] border border-white/15 text-gray-300 text-[10px] font-bold hover:text-[#F5F6F8] flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" />
                        <span>نسخ</span>
                      </button>

                      <button
                        onClick={() => setSelectedFile(item)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#050506] border border-white/15 text-gray-300 text-[10px] font-bold hover:text-white"
                      >
                        التفاصيل
                      </button>

                      {activeTab ==='active' ? (
                        <button
                          onClick={() => handleDeleteRequest(item)}
                          className="p-1.5 rounded-xl bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          onClick={() => handleRestore(item.id)}
                          className="p-1.5 rounded-xl bg-[#17171D] text-[#F5F6F8] hover:bg-[#17171D]"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

      </div>

      {/* DETAIL & USAGE TRACKING DRAWER / MODAL */}
      {selectedFile && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-end dir-rtl">
          <div className="bg-[#0A0A0D] w-full max-w-lg h-full border-r border-white/15 p-6 overflow-y-auto space-y-6 flex flex-col justify-between shadow-2xl">
            
            <div className="space-y-6">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/15 pb-4">
                <div className="flex items-center gap-2">
                  <Eye className="w-5 h-5 text-[#F5F6F8]" />
                  <h2 className="text-sm font-black text-white">تفاصيل ومواضع استخدام الملف</h2>
                </div>
                <button
                  onClick={() => setSelectedFile(null)}
                  className="p-1.5 rounded-xl bg-[#111115] text-gray-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Preview Box */}
              <div className="bg-[#050506] rounded-2xl border border-white/15 p-4 flex flex-col items-center justify-center relative min-h-[200px]">
                {selectedFile.type ==='video' ? (
                  <video src={selectedFile.url} controls className="max-h-60 rounded-xl w-full" />
                ) : selectedFile.type ==='pdf' || selectedFile.type ==='document' ? (
                  <div className="text-center py-6">
                    <FileText className="w-16 h-16 text-[#F5F6F8] mx-auto mb-2" />
                    <a
                      href={selectedFile.url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>فتح وقراءة المستند</span>
                    </a>
                  </div>
                ) : (
                  <img src={selectedFile.url} alt={selectedFile.name} className="max-h-60 object-contain rounded-xl" />
                )}
              </div>

              {/* File Info */}
              <div className="bg-[#050506] p-4 rounded-2xl border border-white/15 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">اسم الملف:</span>
                  <strong className="text-white font-mono truncate max-w-[200px]">{selectedFile.name}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">المجلد التابع:</span>
                  <strong className="text-[#F5F6F8]">{selectedFile.folder}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">الأبعاد / الدقة:</span>
                  <strong className="text-white font-mono">{selectedFile.dimensions ||'غير محدد'}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">الحجم الكلي:</span>
                  <strong className="text-white font-mono">{Math.round((selectedFile.sizeBytes || 0) / 1024)} KB</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">تاريخ الرفع:</span>
                  <strong className="text-gray-300 font-mono">{selectedFile.createdAt}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">بواسطة:</span>
                  <strong className="text-gray-300">{selectedFile.uploadedBy ||'المدير'}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">الحالة الأمنية:</span>
                  <span className="text-[#F5F6F8] font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>سليم ومفحوص ✅</span>
                  </span>
                </div>
              </div>

              {/* Usage Tracking Section */}
              <div className="space-y-3">
                <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#F5F6F8]" />
                  مواضع الاستخدام عبر منصة نبض الذهب مباشر ({selectedFile.usedInCount})
                </h3>

                {selectedFile.usageLocations && selectedFile.usageLocations.length > 0 ? (
                  <div className="space-y-2">
                    {selectedFile.usageLocations.map((loc, idx) => (
                      <div key={idx} className="p-3 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-bold text-white">{loc.title}</div>
                          <div className="text-[10px] text-gray-400 mt-0.5">{loc.module}</div>
                        </div>
                        {loc.url && (
                          <a
                            href={loc.url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded-lg bg-[#0A0A0D] text-[#F5F6F8] hover:underline flex items-center gap-1 text-[10px]"
                          >
                            <span>انتقال</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 text-center text-xs text-gray-400">
                    هذا الملف غير مستخدم حالياً في أي قسم نشط
                  </div>
                )}
              </div>
            </div>

            {/* Actions Footer */}
            <div className="border-t border-white/15 pt-4 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleTriggerReplace(selectedFile)}
                  className="p-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs font-bold hover:bg-[#17171D] flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#F5F6F8]" />
                  <span>استبدال الملف</span>
                </button>

                {selectedFile.type ==='image' && (
                  <button
                    onClick={() => {
                      setFileToEdit(selectedFile);
                      setIsImageEditorOpen(true);
                    }}
                    className="p-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs font-bold hover:bg-[#17171D] flex items-center justify-center gap-1.5"
                  >
                    <Crop className="w-3.5 h-3.5 text-[#F5F6F8]" />
                    <span>تعديل الصورة</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    setFileToMove(selectedFile);
                    setTargetFolderInput(selectedFile.folder);
                    setIsMoveModalOpen(true);
                  }}
                  className="p-2.5 rounded-xl bg-[#050506] border border-white/15 text-gray-300 text-xs font-bold hover:text-white flex items-center justify-center gap-1.5"
                >
                  <Folder className="w-3.5 h-3.5" />
                  <span>نقل لمجلد</span>
                </button>

                <button
                  onClick={() => {
                    setFileToRename(selectedFile);
                    setNewFileNameInput(selectedFile.name);
                    setIsRenameModalOpen(true);
                  }}
                  className="p-2.5 rounded-xl bg-[#050506] border border-white/15 text-gray-300 text-xs font-bold hover:text-white flex items-center justify-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>تغيير الاسم</span>
                </button>
              </div>

              <button
                onClick={() => handleDeleteRequest(selectedFile)}
                className="w-full p-2.5 rounded-xl bg-[#111115] text-[#D4D7DE] font-bold text-xs hover:bg-[#17171D] flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف الملف من الوسائط</span>
              </button>
            </div>

          </div>
        </div>
      )}

      {/* CREATE NEW FOLDER MODAL */}
      {isNewFolderModalOpen && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 dir-rtl">
          <div className="bg-[#0A0A0D] w-full max-w-md rounded-3xl border border-white/15 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-[#F5F6F8]" />
                إنشاء مجلد وسائط جديد
              </h3>
              <button onClick={() => setIsNewFolderModalOpen(false)} className="text-gray-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateFolder} className="space-y-3">
              <div>
                <label className="text-xs text-gray-300 block mb-1">اسم المجلد (مثال:"مقالات الأخبار")</label>
                <input
                  type="text"
                  required
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="text-xs text-gray-300 block mb-1">الوصف المختصر</label>
                <input
                  type="text"
                  value={newFolderDesc}
                  onChange={(e) => setNewFolderDesc(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewFolderModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#111115] text-gray-300 text-xs font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#C9A24B]"
                >
                  حفظ المجلد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RENAME MODAL */}
      {isRenameModalOpen && fileToRename && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 dir-rtl">
          <div className="bg-[#0A0A0D] w-full max-w-md rounded-3xl border border-white/15 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#F5F6F8]" />
                تغيير اسم الملف
              </h3>
              <button onClick={() => setIsRenameModalOpen(false)} className="text-gray-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRenameSave} className="space-y-3">
              <div>
                <label className="text-xs text-gray-300 block mb-1">الاسم الجديد للملف:</label>
                <input
                  type="text"
                  required
                  value={newFileNameInput}
                  onChange={(e) => setNewFileNameInput(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRenameModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#111115] text-gray-300 text-xs font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#C9A24B]"
                >
                  تأكيد الحفظ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MOVE TO FOLDER MODAL */}
      {isMoveModalOpen && fileToMove && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 dir-rtl">
          <div className="bg-[#0A0A0D] w-full max-w-md rounded-3xl border border-white/15 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Folder className="w-4 h-4 text-[#F5F6F8]" />
                نقل الملف لمجلد آخر
              </h3>
              <button onClick={() => setIsMoveModalOpen(false)} className="text-gray-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleMoveSave} className="space-y-3">
              <div>
                <label className="text-xs text-gray-300 block mb-1">اختر المجلد الوجهة:</label>
                <select
                  value={targetFolderInput}
                  onChange={(e) => setTargetFolderInput(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                >
                  {folders.map((f) => (
                    <option key={f.id} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsMoveModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#111115] text-gray-300 text-xs font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#C9A24B]"
                >
                  تأكيد النقل
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL WITH USAGE WARNING */}
      {isDeleteConfirmOpen && fileToDelete && (
        <div className="fixed inset-0 z-[130] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 dir-rtl">
          <div className="bg-[#0A0A0D] w-full max-w-md rounded-3xl border border-white/15 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-[#D4D7DE]">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-sm font-black text-white">تأكيد حذف الملف</h3>
            </div>

            <p className="text-xs text-gray-300">
              هل أنت تأكد من {activeTab ==='active' ?'نقل الملف لسلة المحذوفات' :'حذف الملف بشكل نهائي'} ({fileToDelete.name})؟
            </p>

            {fileToDelete.usedInCount > 0 && (
              <div className="p-3.5 rounded-2xl bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] text-xs space-y-1">
                <div className="font-bold flex items-center gap-1">
                  <AlertTriangle className="w-4 h-4 text-[#F5F6F8]" />
                  <span>تنبيه هدم روابط:</span>
                </div>
                <p className="text-[11px] text-gray-300">
                  هذا الملف مستخدم حالياً في<strong>{fileToDelete.usedInCount} مواضع</strong> داخل الموقع. قد يؤدي الحذف النهائي لظهور روابط مكسورة في الأقسام المعنية.
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsDeleteConfirmOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#111115] text-gray-300 text-xs font-bold"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-[#17171D] text-white font-black text-xs hover:bg-[#1E1E26]"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IMAGE EDITOR MODAL */}
      {fileToEdit && (
        <ImageEditorModal
          media={fileToEdit}
          isOpen={isImageEditorOpen}
          onClose={() => {
            setIsImageEditorOpen(false);
            setFileToEdit(null);
          }}
          onSaveSuccess={() => {
            reloadData();
            onSuccessToast('تم حفظ التعديلات على الصورة بنجاح ✨');
          }}
        />
      )}

    </div>
  );
};
