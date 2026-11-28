import React, { useState } from 'react';
import { Film, Image as ImageIcon, Loader2, Sparkles, Type, Upload, X } from 'lucide-react';
import { apiRequest, uploadMediaFile } from '../utils/api';
import type { PostItem, StoryItem } from '../types';

export type CreateKind = 'post' | 'reel' | 'story';

interface CreateModalProps {
  initialKind: CreateKind;
  onClose: () => void;
  onCreatedPost: (post: PostItem) => void;
  onCreatedStory: (story: StoryItem) => void;
}

const THEMES = [
  { id: 'emerald-coral', label: 'زمردي × مرجاني', className: 'bg-gradient-to-br from-emerald-600 via-teal-700 to-rose-600' },
  { id: 'midnight-amber', label: 'ليلي × ذهبي', className: 'bg-gradient-to-br from-zinc-900 via-slate-800 to-amber-700' },
  { id: 'rose-indigo', label: 'وردي × نيلي', className: 'bg-gradient-to-br from-rose-600 via-pink-700 to-indigo-800' },
];

export const CreateModal: React.FC<CreateModalProps> = ({
  initialKind,
  onClose,
  onCreatedPost,
  onCreatedStory,
}) => {
  const [kind, setKind] = useState<CreateKind>(initialKind);
  const [mode, setMode] = useState<'media' | 'text'>('media');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [bgTheme, setBgTheme] = useState('emerald-coral');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const uploaded = await uploadMediaFile(file);
      if (uploaded.mediaType === 'audio') {
        throw new Error('يرجى اختيار صورة أو فيديو.');
      }
      setMediaUrl(uploaded.url);
      setMediaType(uploaded.mediaType);
      setMode('media');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل رفع الملف.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (kind === 'story') {
        const res = await apiRequest<{ story: StoryItem }>('/api/stories', {
          method: 'POST',
          body: JSON.stringify({
            mediaUrl: mode === 'media' ? mediaUrl : '',
            mediaType: mode === 'text' ? 'text' : mediaType,
            textOverlay: caption,
            bgTheme,
          }),
        });
        onCreatedStory(res.story);
      } else {
        const res = await apiRequest<{ post: PostItem }>('/api/posts', {
          method: 'POST',
          body: JSON.stringify({
            kind,
            mediaUrl: mode === 'media' ? mediaUrl : '',
            mediaType: mode === 'text' ? 'text-card' : mediaType,
            caption,
            location,
            bgTheme,
          }),
        });
        onCreatedPost(res.post);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر النشر.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="text-base font-bold">إنشاء محتوى جديد</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Kind Switcher */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-zinc-800 rounded-xl">
            <button
              type="button"
              onClick={() => setKind('post')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                kind === 'post'
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>منشور</span>
            </button>
            <button
              type="button"
              onClick={() => setKind('reel')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                kind === 'reel'
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>ريلز</span>
            </button>
            <button
              type="button"
              onClick={() => setKind('story')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                kind === 'story'
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>قصة 24س</span>
            </button>
          </div>

          {/* Media vs Text Mode */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('media')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                mode === 'media'
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-400'
              }`}
            >
              صورة أو فيديو
            </button>
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition flex items-center gap-1 ${
                mode === 'text'
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-400'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>بطاقة نصية</span>
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {mode === 'media' ? (
            <div className="space-y-2">
              {mediaUrl ? (
                <div className="relative rounded-2xl overflow-hidden bg-zinc-900 max-h-64 flex items-center justify-center">
                  {mediaType === 'video' ? (
                    <video src={mediaUrl} controls className="max-h-64 w-full object-contain" />
                  ) : (
                    <img
                      src={mediaUrl}
                      alt="معاينة"
                      referrerPolicy="no-referrer"
                      className="max-h-64 w-full object-cover"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setMediaUrl('')}
                    className="absolute top-2 left-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black"
                    aria-label="إزالة الملف"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 dark:border-zinc-700 rounded-2xl p-8 cursor-pointer hover:border-emerald-500 transition-colors">
                  {uploading ? (
                    <Loader2 className="w-7 h-7 animate-spin text-emerald-500" />
                  ) : (
                    <Upload className="w-7 h-7 text-slate-400" />
                  )}
                  <span className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                    {uploading ? 'جاري رفع الملف...' : 'اختر صورة أو فيديو من جهازك'}
                  </span>
                  <span className="text-xs text-slate-400">JPG, PNG, WEBP, MP4 (حتى 16MB)</span>
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/webm"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setBgTheme(t.id)}
                    className={`flex-1 py-2 px-2 rounded-xl text-[11px] font-medium text-white ${t.className} ${
                      bgTheme === t.id ? 'ring-2 ring-offset-2 ring-emerald-500 dark:ring-offset-zinc-900' : 'opacity-75'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div
                className={`rounded-2xl p-6 min-h-[140px] flex items-center justify-center text-center text-white font-bold text-lg ${
                  THEMES.find((t) => t.id === bgTheme)?.className || THEMES[0].className
                }`}
              >
                {caption || 'اكتب نصك ليظهر هنا كبطاقة بصرية...'}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
              {kind === 'story' ? 'نص أو تعليق على القصة' : 'الوصف والتعليق'}
            </label>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={kind === 'reel' ? 'اكتب وصفاً للريلز...' : 'شارك أفكارك مع المتابعين...'}
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>

          {kind !== 'story' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
                الموقع (اختياري)
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="مثال: الرياض، دبي، القاهرة"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting || uploading || (mode === 'media' && !mediaUrl) || (mode === 'text' && !caption.trim())}
              className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              {submitting ? 'جاري النشر...' : 'نشر الآن'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
