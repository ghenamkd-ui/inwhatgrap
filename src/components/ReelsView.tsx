import React, { useState } from 'react';
import {
  Film,
  Heart,
  MessageCircle,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { PostItem, User } from '../types';
import { apiRequest, formatRelativeTime } from '../utils/api';
import { Avatar, UserBadges } from './Avatar';

interface ReelsViewProps {
  me: User;
  users: User[];
  posts: PostItem[];
  onCreateReel: () => void;
  onOpenProfile: (userId: string) => void;
  onStartDirectChat: (userId: string) => void;
  onSharePost: (post: PostItem) => void;
  onPostUpdated: (post: PostItem) => void;
  onPostDeleted: (postId: string) => void;
}

const REEL_THEMES: Record<string, string> = {
  'emerald-coral': 'bg-gradient-to-br from-emerald-700 via-teal-800 to-rose-700',
  'midnight-amber': 'bg-gradient-to-br from-zinc-950 via-slate-900 to-amber-800',
  'rose-indigo': 'bg-gradient-to-br from-rose-700 via-pink-800 to-indigo-900',
};

export const ReelsView: React.FC<ReelsViewProps> = ({
  me,
  users,
  posts,
  onCreateReel,
  onOpenProfile,
  onStartDirectChat,
  onSharePost,
  onPostUpdated,
  onPostDeleted,
}) => {
  const reels = posts.filter((p) => p.kind === 'reel');
  const [muted, setMuted] = useState(true);
  const [activeCommentsReel, setActiveCommentsReel] = useState<PostItem | null>(null);
  const [commentText, setCommentText] = useState('');

  const handleLike = async (postId: string) => {
    const res = await apiRequest<{ post: PostItem }>(`/api/posts/${postId}/like`, {
      method: 'POST',
    });
    onPostUpdated(res.post);
  };

  const handleDelete = async (postId: string) => {
    await apiRequest(`/api/posts/${postId}`, { method: 'DELETE' });
    onPostDeleted(postId);
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCommentsReel || !commentText.trim()) return;
    const res = await apiRequest<{ post: PostItem }>(
      `/api/posts/${activeCommentsReel.id}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({ text: commentText.trim() }),
      }
    );
    onPostUpdated(res.post);
    setActiveCommentsReel(res.post);
    setCommentText('');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Film className="w-5 h-5 text-rose-500" />
            <span>الريلز</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            مقاطع قصيرة وتجارب بصرية — شاركها مباشرة في القروبات والمحادثات
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateReel}
          className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 transition"
        >
          <Plus className="w-4 h-4" />
          <span>نشر ريلز</span>
        </button>
      </div>

      {reels.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-12 text-center">
          <p className="font-semibold">لا توجد مقاطع ريلز بعد</p>
          <button
            type="button"
            onClick={onCreateReel}
            className="mt-4 px-5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold"
          >
            أنشئ أول ريلز الآن
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6 snap-y snap-mandatory">
          {reels.map((reel) => {
            const author = users.find((u) => u.id === reel.authorId);
            if (!author) return null;
            const isLiked = reel.likes.includes(me.id);
            const canDelete = me.role === 'admin' || reel.authorId === me.id;

            return (
              <div
                key={reel.id}
                className="relative w-full max-w-[400px] aspect-[9/16] max-h-[78vh] rounded-3xl overflow-hidden bg-zinc-950 border border-slate-200 dark:border-zinc-800 shadow-md snap-center flex flex-col justify-between"
              >
                {/* Media Layer */}
                <div className="absolute inset-0">
                  {reel.mediaType === 'video' ? (
                    <video
                      src={reel.mediaUrl}
                      autoPlay
                      loop
                      muted={muted}
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : reel.mediaType === 'text-card' ? (
                    <div
                      className={`w-full h-full flex items-center justify-center p-8 text-center text-white text-2xl font-bold leading-relaxed ${
                        REEL_THEMES[reel.bgTheme || 'emerald-coral'] || REEL_THEMES['emerald-coral']
                      }`}
                    >
                      {reel.caption}
                    </div>
                  ) : (
                    <img
                      src={reel.mediaUrl}
                      alt={reel.caption || author.fullName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/40 pointer-events-none" />
                </div>

                {/* Top Controls */}
                <div className="relative z-10 p-4 flex items-center justify-between">
                  <span className="text-xs font-semibold text-white/90">ريلز inwhatgrap</span>
                  <div className="flex items-center gap-2">
                    {reel.mediaType === 'video' && (
                      <button
                        type="button"
                        onClick={() => setMuted((m) => !m)}
                        className="w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/80"
                        aria-label="تبديل الصوت"
                      >
                        {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(reel.id)}
                        className="w-9 h-9 rounded-full bg-black/50 text-rose-400 hover:bg-rose-600 hover:text-white flex items-center justify-center transition"
                        aria-label="حذف الريلز"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Bottom Overlay + Side Actions */}
                <div className="relative z-10 p-4 flex items-end justify-between gap-4">
                  <div className="flex-1 min-w-0 space-y-2 text-white">
                    <div className="flex items-center gap-2.5">
                      <Avatar
                        src={author.avatarUrl}
                        name={author.fullName}
                        size="sm"
                        onClick={() => onOpenProfile(author.id)}
                      />
                      <button
                        type="button"
                        onClick={() => onOpenProfile(author.id)}
                        className="font-bold text-sm flex items-center gap-1 truncate hover:underline"
                      >
                        <span className="truncate">{author.fullName}</span>
                        <UserBadges isVerified={author.isVerified} isAdmin={author.role === 'admin'} />
                      </button>
                    </div>
                    {reel.mediaType !== 'text-card' && reel.caption && (
                      <p className="text-sm text-zinc-100 leading-relaxed line-clamp-3">
                        {reel.caption}
                      </p>
                    )}
                    <p className="text-[11px] text-zinc-300">
                      {reel.location ? `${reel.location} · ` : ''}
                      {formatRelativeTime(reel.createdAt)}
                    </p>
                  </div>

                  {/* Vertical Action Rail */}
                  <div className="flex flex-col items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLike(reel.id)}
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md transition ${
                          isLiked ? 'bg-rose-600' : 'bg-black/45 hover:bg-black/70'
                        }`}
                      >
                        <Heart className={`w-5 h-5 ${isLiked ? 'fill-white' : ''}`} />
                      </span>
                      <span className="text-xs font-semibold tabular-nums">{reel.likes.length}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveCommentsReel(reel)}
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md flex items-center justify-center">
                        <MessageCircle className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-semibold tabular-nums">
                        {reel.comments.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSharePost(reel)}
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md flex items-center justify-center">
                        <Send className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] font-medium">مشاركة</span>
                    </button>

                    {author.id !== me.id && (
                      <button
                        type="button"
                        onClick={() => onStartDirectChat(author.id)}
                        className="flex flex-col items-center gap-1 text-white"
                      >
                        <span className="w-11 h-11 rounded-full bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center">
                          <MessageSquare className="w-5 h-5" />
                        </span>
                        <span className="text-[11px] font-medium">دردشة</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reel Comments Drawer */}
      {activeCommentsReel && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-zinc-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="font-bold text-sm">التعليقات ({activeCommentsReel.comments.length})</h3>
              <button
                type="button"
                onClick={() => setActiveCommentsReel(null)}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 max-h-72 overflow-y-auto space-y-3">
              {activeCommentsReel.comments.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">لا توجد تعليقات بعد.</p>
              ) : (
                activeCommentsReel.comments.map((c) => {
                  const ca = users.find((u) => u.id === c.authorId);
                  return (
                    <div key={c.id} className="flex items-start gap-2.5">
                      <Avatar src={ca?.avatarUrl} name={ca?.fullName || 'عضو'} size="xs" />
                      <div className="text-xs">
                        <span className="font-bold ml-1.5">{ca?.fullName || 'عضو'}</span>
                        <span className="text-slate-700 dark:text-zinc-300">{c.text}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <form
              onSubmit={handleAddComment}
              className="p-4 border-t border-slate-200 dark:border-zinc-800 flex items-center gap-2"
            >
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="اكتب تعليقاً..."
                className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="px-4 h-10 rounded-xl bg-emerald-600 text-white text-xs font-semibold disabled:opacity-40"
              >
                إرسال
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
