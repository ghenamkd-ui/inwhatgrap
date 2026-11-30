import React, { useState } from 'react';
import {
  Ban,
  Bookmark,
  CheckCircle2,
  Download,
  Edit3,
  Film,
  Grid,
  MessageSquare,
  Phone,
  Shield,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type { PostItem, User } from '../types';
import { apiRequest, uploadMediaFile } from '../utils/api';
import { Avatar, UserBadges } from './Avatar';

interface ProfileViewProps {
  me: User;
  profileUser: User;
  posts: PostItem[];
  onlineUserIds: string[];
  onUpdatedMe: (user: User) => void;
  onToggleFollow: (userId: string) => void;
  onStartDirectChat: (userId: string) => void;
  onStartDirectCall: (userId: string, callType: 'audio' | 'video') => void;
  onDeletePost: (postId: string) => void;
  onAdminUpdateUser: (userId: string, patch: Partial<User>) => Promise<void>;
  onAdminDeleteUser: (userId: string) => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  me,
  profileUser,
  posts,
  onlineUserIds,
  onUpdatedMe,
  onToggleFollow,
  onStartDirectChat,
  onStartDirectCall,
  onDeletePost,
  onAdminUpdateUser,
  onAdminDeleteUser,
}) => {
  const [tab, setTab] = useState<'posts' | 'reels' | 'saved'>('posts');
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(profileUser.fullName);
  const [bio, setBio] = useState(profileUser.bio);
  const [avatarUrl, setAvatarUrl] = useState(profileUser.avatarUrl);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  const handleDownloadMyBackup = async () => {
    setBackingUp(true);
    setBackupMsg(null);
    try {
      const snapshot = await apiRequest<Record<string, unknown>>('/api/users/me/backup');
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `inwhatgrap-account-${profileUser.username}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupMsg('تم حفظ نسخة من حسابك في التنزيلات؛ يمكنك استخدامها لاستعادة الحساب من شاشة الدخول في أي وقت.');
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : 'تعذر حفظ نسخة الحساب.');
    } finally {
      setBackingUp(false);
    }
  };

  const isMe = me.id === profileUser.id;
  const isFollowing = me.following.includes(profileUser.id);
  const userPosts = posts.filter((p) => p.authorId === profileUser.id && p.kind === 'post');
  const userReels = posts.filter((p) => p.authorId === profileUser.id && p.kind === 'reel');
  const savedItems = isMe ? posts.filter((p) => me.savedPosts.includes(p.id)) : [];

  const activeList = tab === 'posts' ? userPosts : tab === 'reels' ? userReels : savedItems;

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await uploadMediaFile(file);
    if (res.mediaType === 'image') {
      setAvatarUrl(res.url);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ user: User }>('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, bio, avatarUrl }),
      });
      onUpdatedMe(res.user);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      {/* Profile Card */}
      <section className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <Avatar
            src={profileUser.avatarUrl}
            name={profileUser.fullName}
            size="xl"
            isOnline={onlineUserIds.includes(profileUser.id)}
          />

          <div className="flex-1 text-center sm:text-right space-y-4 w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center justify-center sm:justify-start gap-2">
                  <h1 className="text-xl font-bold">{profileUser.fullName}</h1>
                  <UserBadges
                    isVerified={profileUser.isVerified}
                    isAdmin={profileUser.role === 'admin'}
                  />
                </div>
                <p className="text-sm text-slate-500 dark:text-zinc-400" dir="ltr">
                  @{profileUser.username}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
                {isMe ? (
                  <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setFullName(profileUser.fullName);
                        setBio(profileUser.bio);
                        setAvatarUrl(profileUser.avatarUrl);
                        setEditing(true);
                      }}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-zinc-800"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل الملف</span>
                    </button>
                    {me.role !== 'admin' && (
                      <button
                        type="button"
                        disabled={backingUp}
                        onClick={handleDownloadMyBackup}
                        className="px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition disabled:opacity-60"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{backingUp ? 'جاري التجهيز...' : 'حفظ نسخة من حسابي'}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onToggleFollow(profileUser.id)}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                        isFollowing
                          ? 'bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      {isFollowing ? 'إلغاء المتابعة' : 'متابعة'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartDirectChat(profileUser.id)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-zinc-800"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                      <span>مراسلة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartDirectCall(profileUser.id, 'audio')}
                      className="p-2 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600"
                      title="اتصال صوتي مجاني"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartDirectCall(profileUser.id, 'video')}
                      className="p-2 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600"
                      title="مكالمة فيديو مجانية"
                    >
                      <Video className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {profileUser.bio && (
              <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed max-w-xl">
                {profileUser.bio}
              </p>
            )}

            {backupMsg && isMe && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
                {backupMsg}
              </div>
            )}

            {/* Stats Row */}
            <div className="flex items-center justify-center sm:justify-start gap-8 pt-1">
              <div>
                <span className="text-base font-bold tabular-nums">
                  {userPosts.length + userReels.length}
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-400 mr-1.5">منشورات</span>
              </div>
              <div>
                <span className="text-base font-bold tabular-nums">
                  {profileUser.followers.length}
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-400 mr-1.5">متابعون</span>
              </div>
              <div>
                <span className="text-base font-bold tabular-nums">
                  {profileUser.following.length}
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-400 mr-1.5">يتابع</span>
              </div>
            </div>

            {/* Admin Dominion Bar when Admin views another user */}
            {me.role === 'admin' && !isMe && (
              <div className="pt-4 mt-4 border-t border-slate-200 dark:border-zinc-800 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1 ml-2">
                  <Shield className="w-3.5 h-3.5" />
                  <span>إدارة الحساب:</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onAdminUpdateUser(profileUser.id, { isVerified: !profileUser.isVerified })
                  }
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{profileUser.isVerified ? 'إلغاء التوثيق' : 'توثيق الحساب'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAdminUpdateUser(profileUser.id, { isSuspended: !profileUser.isSuspended })
                  }
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center gap-1"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>{profileUser.isSuspended ? 'فك التجميد' : 'تجميد الحساب'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAdminDeleteUser(profileUser.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف الحساب نهائياً</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex items-center justify-center gap-2 border-b border-slate-200 dark:border-zinc-800 pb-3">
        <button
          type="button"
          onClick={() => setTab('posts')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
            tab === 'posts'
              ? 'bg-slate-900 dark:bg-white text-white dark:text-zinc-900'
              : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Grid className="w-4 h-4" />
          <span>المنشورات ({userPosts.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('reels')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
            tab === 'reels'
              ? 'bg-slate-900 dark:bg-white text-white dark:text-zinc-900'
              : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Film className="w-4 h-4" />
          <span>الريلز ({userReels.length})</span>
        </button>
        {isMe && (
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
              tab === 'saved'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-zinc-900'
                : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span>المحفوظات ({savedItems.length})</span>
          </button>
        )}
      </div>

      {/* Grid */}
      {activeList.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500 dark:text-zinc-400">
          لا يوجد محتوى في هذا القسم حتى الآن.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {activeList.map((item) => (
            <div
              key={item.id}
              className="group relative aspect-square rounded-2xl overflow-hidden bg-zinc-200 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-800"
            >
              {item.mediaType === 'video' ? (
                <video src={item.mediaUrl} className="w-full h-full object-cover" />
              ) : item.mediaType === 'text-card' ? (
                <div className="w-full h-full p-4 bg-gradient-to-br from-emerald-600 to-rose-600 text-white flex items-center justify-center text-center text-xs font-bold">
                  {item.caption}
                </div>
              ) : (
                <img
                  src={item.mediaUrl}
                  alt={item.caption}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )}

              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-3 text-white text-xs font-semibold">
                <span className="tabular-nums">{item.likes.length} إعجاب</span>
                {(me.role === 'admin' || item.authorId === me.id) && (
                  <button
                    type="button"
                    onClick={() => onDeletePost(item.id)}
                    className="p-2 rounded-full bg-rose-600 text-white hover:bg-rose-700"
                    title="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Profile Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">تعديل الملف الشخصي</h3>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="flex items-center gap-4">
                <Avatar src={avatarUrl} name={fullName} size="lg" />
                <label className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>تغيير الصورة</span>
                  <input type="file" accept="image/*" onChange={handleUploadAvatar} className="hidden" />
                </label>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                  النبذة التعريفية
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-sm resize-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 dark:hover:bg-zinc-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
