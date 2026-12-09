import React, { useState, useRef } from'react';
import {
  Bold,
  Italic,
  Underline,
  AlignRight,
  AlignCenter,
  AlignLeft,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code,
  Table as TableIcon,
  Link as LinkIcon,
  Image as ImageIcon,
  Video as VideoIcon,
  Eye,
  FileCode,
  Upload,
  Palette,
  Crosshair,
  Check,
  X
} from'lucide-react';
import { adminService } from'../../../services/adminService';
import { sanitizeHtml } from '../../../utils/sanitizeHtml';

interface NewsRichEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}

export const NewsRichEditor: React.FC<NewsRichEditorProps> = ({
  value,
  onChange,
  placeholder ='اكتب محتوى المقال الشامل هنا...'
}) => {
  const [isHtmlMode, setIsHtmlMode] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [selectedColor, setSelectedColor] = useState('#C9A24B');

  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Exec command wrapper
  const execCmd = (command: string, val: string ='') => {
    document.execCommand(command, false, val);
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  // Upload image inside content
  const handleInArticleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64Data = event.target?.result as string;
        const res = await fetch('/api/upload', {
          method:'POST',
          headers: {
'Content-Type':'application/json',
            ...adminService.getAuthHeaders(),
          },
          body: JSON.stringify({
            fileData: base64Data,
            fileName: file.name,
            mimeType: file.type,
            folder:'news_content'
          })
        });

        const data = await res.json();
        if (data.success && data.url) {
          const imgHtml =`<figure class="my-6"><img src="${data.url}" alt="${file.name}" class="w-full rounded-2xl border border-white/15 object-cover my-2 shadow-xl" /><figcaption class="text-center text-xs text-gray-400 mt-2 font-medium">${file.name}</figcaption></figure><p><br></p>`;
          execCmd('insertHTML', imgHtml);
        } else {
          alert('فشل رفع الصورة:' + (data.error ||'خطأ غير معروف'));
        }
        setIsUploadingImage(false);
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      alert('خطأ في الاتصال بالخادم عند رفع الصورة');
      setIsUploadingImage(false);
    }
  };

  // Insert Table
  const insertTable = () => {
    const tableHtml =`
      <div class="overflow-x-auto my-6 dir-rtl">
        <table class="w-full border-collapse border border-white/15 rounded-2xl overflow-hidden bg-[#050506] text-xs">
          <thead>
            <tr class="bg-[#0A0A0D] text-[#F5F6F8]">
              <th class="border border-white/15 p-3 text-right font-black">العنصر / المؤشر</th>
              <th class="border border-white/15 p-3 text-right font-black">القيمة الحالية</th>
              <th class="border border-white/15 p-3 text-right font-black">التغير اليومي</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/10 text-gray-200">
            <tr>
              <td class="border border-white/15 p-3">أونصة الذهب عالمياً</td>
              <td class="border border-white/15 p-3 font-mono text-[#F5F6F8]">$2,750.50</td>
              <td class="border border-white/15 p-3 text-[#F5F6F8]">+1.25%</td>
            </tr>
            <tr>
              <td class="border border-white/15 p-3">جرام 24 مصر</td>
              <td class="border border-white/15 p-3 font-mono text-[#F5F6F8]">4,150 ج.م</td>
              <td class="border border-white/15 p-3 text-[#F5F6F8]">+0.80%</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p><br></p>
`;
    execCmd('insertHTML', tableHtml);
  };

  // Insert Blockquote
  const insertQuote = () => {
    const quoteHtml =`
      <blockquote class="my-6 p-4 rounded-2xl bg-gradient-to-r from-[#C9A24B]/10 via-[#0A0A0D] to-[#050506] border-r-4 border-[#C9A24B]/35 text-gray-200 text-xs italic space-y-1">
        <p class="font-bold text-white">"السياسة النقدية للفيدرالي الأمريكي ستظل محركًا رئيسياً لأسعار الذهب خلال الفترة القادمة."</p>
        <span class="text-[11px] text-[#F5F6F8] block font-mono">— فريق التحليل الاقتصادي بـ GoldPulse Live</span>
      </blockquote>
      <p><br></p>
`;
    execCmd('insertHTML', quoteHtml);
  };

  // Insert Link
  const confirmInsertLink = () => {
    if (!linkUrl) return;
    const linkHtml =`<a href="${linkUrl}" target="_blank" rel="noopener noreferrer" class="text-[#F5F6F8] underline font-bold hover:text-[#F5F6F8]">${linkText || linkUrl}</a>`;
    execCmd('insertHTML', linkHtml);
    setShowLinkModal(false);
    setLinkUrl('');
    setLinkText('');
  };

  // Insert Video Embed
  const confirmInsertVideo = () => {
    if (!videoUrl) return;
    let embedUrl = videoUrl;
    if (videoUrl.includes('youtube.com/watch?v=')) {
      const vidId = videoUrl.split('v=')[1]?.split('&')[0];
      embedUrl =`https://www.youtube.com/embed/${vidId}`;
    } else if (videoUrl.includes('youtu.be/')) {
      const vidId = videoUrl.split('youtu.be/')[1]?.split('?')[0];
      embedUrl =`https://www.youtube.com/embed/${vidId}`;
    }

    const videoHtml =`
      <div class="my-6 relative w-full pt-[56.25%] rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-black">
        <iframe src="${embedUrl}" class="absolute top-0 left-0 w-full h-full" frameborder="0" allowfullscreen></iframe>
      </div>
      <p><br></p>
`;
    execCmd('insertHTML', videoHtml);
    setShowVideoModal(false);
    setVideoUrl('');
  };

  return (
    <div className="space-y-2 dir-rtl">
      {/* Hidden File Input for Image Upload */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleInArticleImageUpload}
        accept="image/jpeg,image/png,image/webp,image/jpg"
        className="hidden"
      />

      {/* Toolbar Controls */}
      <div className="p-2.5 rounded-2xl bg-[#050506] border border-white/15 flex flex-wrap items-center gap-1.5 shadow-inner">
        {/* Formatting Buttons */}
        <button
          type="button"
          onClick={() => execCmd('bold')}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer"
          title="عريض (Bold)"
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execCmd('italic')}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer"
          title="مائل (Italic)"
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execCmd('underline')}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer"
          title="تحته خط (Underline)"
        >
          <Underline className="w-4 h-4" />
        </button>

        <div className="w-px h-6 bg-[#17171D] mx-1" />

        {/* Headings */}
        <button
          type="button"
          onClick={() => execCmd('formatBlock','<h1>')}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer flex items-center gap-1"
          title="عنوان رئيسي كبير H1"
        >
          <Heading1 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execCmd('formatBlock','<h2>')}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer flex items-center gap-1"
          title="عنوان فرعي H2"
        >
          <Heading2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execCmd('formatBlock','<h3>')}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer flex items-center gap-1"
          title="عنوان قسم H3"
        >
          <Heading3 className="w-4 h-4" />
        </button>

        <div className="w-px h-6 bg-[#17171D] mx-1" />

        {/* Alignments */}
        <button
          type="button"
          onClick={() => execCmd('justifyRight')}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer"
          title="محاذاة لليمين"
        >
          <AlignRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execCmd('justifyCenter')}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer"
          title="محاذاة للوسط"
        >
          <AlignCenter className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execCmd('justifyLeft')}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer"
          title="محاذاة لليسار"
        >
          <AlignLeft className="w-4 h-4" />
        </button>

        <div className="w-px h-6 bg-[#17171D] mx-1" />

        {/* Color Palette */}
        <div className="flex items-center gap-1 bg-[#0A0A0D] p-1 rounded-xl border border-white/15">
          {['#C9A24B','#D4D7DE','#B0B5BF','#8A8F99','#FFFFFF'].map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => {
                setSelectedColor(color);
                execCmd('foreColor', color);
              }}
              className="w-4 h-4 rounded-full border border-white/20 hover:scale-110 transition cursor-pointer"
              style={{ backgroundColor: color }}
              title={`لون النص: ${color}`}
            />
          ))}
        </div>

        <div className="w-px h-6 bg-[#17171D] mx-1" />

        {/* Lists & Media */}
        <button
          type="button"
          onClick={() => execCmd('insertUnorderedList')}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer"
          title="قائمة نقطية"
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execCmd('insertOrderedList')}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer"
          title="قائمة رقمية"
        >
          <ListOrdered className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={insertQuote}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer"
          title="اقتباس متميز"
        >
          <Quote className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={insertTable}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer"
          title="إدراج جدول بيانات"
        >
          <TableIcon className="w-4 h-4" />
        </button>

        <div className="w-px h-6 bg-[#17171D] mx-1" />

        {/* In-Article Upload Image */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploadingImage}
          className="px-3 py-1.5 rounded-xl bg-[#C9A24B]/15 hover:bg-[#C9A24B]/15 text-[#F5F6F8] border border-[#C9A24B]/35 transition text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          title="رفع صورة داخل محتوى المقال"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{isUploadingImage ?'جاري الرفع...' :'رفع صورة بالمقال'}</span>
        </button>

        {/* Link Modal Toggle */}
        <button
          type="button"
          onClick={() => setShowLinkModal(true)}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer"
          title="إضافة رابط مفرغ"
        >
          <LinkIcon className="w-4 h-4" />
        </button>

        {/* Video Embed Toggle */}
        <button
          type="button"
          onClick={() => setShowVideoModal(true)}
          className="p-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] transition cursor-pointer"
          title="إدراج فيديو YouTube"
        >
          <VideoIcon className="w-4 h-4" />
        </button>

        <div className="mr-auto flex items-center gap-2">
          {/* View Raw HTML Toggle */}
          <button
            type="button"
            onClick={() => setIsHtmlMode(!isHtmlMode)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer ${
              isHtmlMode
                ?'bg-[#111115] text-[#F5F6F8] border-white/15'
                :'bg-[#0A0A0D] text-gray-400 border-white/15 hover:text-white'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>{isHtmlMode ?'المحرر المرئي' :'كود HTML'}</span>
          </button>
        </div>
      </div>

      {/* Editor Content Box */}
      {isHtmlMode ? (
        <textarea
          rows={12}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full p-4 rounded-2xl bg-[#050506] border border-white/15 text-xs font-mono text-[#F5F6F8] focus:outline-none focus:border-[#C9A24B] dir-ltr text-left leading-relaxed"
          placeholder="<h1>عنوان المقال</h1><p>محتوى المقال بتنسيق HTML...</p>"
        />
      ) : (
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={() => {
            if (editorRef.current) {
              onChange(editorRef.current.innerHTML);
            }
          }}
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(value ||`<p class="text-zinc-400">${placeholder}</p>`) }}
          className="w-full min-h-[300px] max-h-[500px] overflow-y-auto p-5 rounded-2xl bg-[#050506] border border-white/15 text-sm text-gray-100 focus:outline-none focus:border-[#C9A24B] leading-relaxed space-y-3 font-sans"
        />
      )}

      {/* Link Modal */}
      {showLinkModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 space-y-4">
            <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
              <LinkIcon className="w-4 h-4" />
              <span>إدراج رابط متشعب (Hyperlink)</span>
            </h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-400 block mb-1">نص الرابط (Text):</label>
                <input
                  type="text"
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                  placeholder="مثال: اضغط هنا لمتابعة التحليل"
                  className="w-full px-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 block mb-1">عنوان URL:</label>
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://goldpulselive.com/..."
                  className="w-full px-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] dir-ltr text-left"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowLinkModal(false)}
                className="px-4 py-2 rounded-xl bg-gray-800 text-gray-300 text-xs font-bold hover:bg-gray-700 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmInsertLink}
                className="px-4 py-2 rounded-xl bg-[#C9A24B] text-[#050506] text-xs font-black hover:bg-[#C9A24B] cursor-pointer"
              >
                إدراج الرابط
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Video Modal */}
      {showVideoModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 space-y-4">
            <h3 className="text-sm font-black text-[#D4D7DE] flex items-center gap-2">
              <VideoIcon className="w-4 h-4" />
              <span>إدراج فيديو YouTube / Embed</span>
            </h3>
            <div>
              <label className="text-xs text-gray-400 block mb-1">رابط الفيديو (YouTube Link or Embed):</label>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] dir-ltr text-left"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowVideoModal(false)}
                className="px-4 py-2 rounded-xl bg-gray-800 text-gray-300 text-xs font-bold hover:bg-gray-700 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmInsertVideo}
                className="px-4 py-2 rounded-xl bg-[#17171D] text-white text-xs font-black hover:bg-[#1E1E26] cursor-pointer"
              >
                تضمين الفيديو
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
