import React, { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Download,
  Film,
  Image as ImageIcon,
  MessageSquare,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import type { AdminOverview, Conversation, PostItem, StoryItem, User } from '../types';
import { apiRequest, formatRelativeTime } from '../utils/api';
import { Avatar, UserBadges } from './Avatar';

interface AdminPanelViewProps {
  me: User;
  users: User[];
  posts: PostItem[];
  stories: StoryItem[];
  conversations: Conversation[];
  onAdminUpdateUser: (userId: string, patch: Partial<User>) => Promise<void>;
  onAdminDeleteUser: (userId: string) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onDeleteStory: (storyId: string) => Promise<void>;
  onDeleteConversation: (convId: string) => Promise<void>;
  onOpenProfile: (userId: string) => void;
  onOpenConversation: (convId: string) => void;
  onRestoredBackup: () => Promise<void>;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  me,
  users,
  posts,
  stories,
  conversations,
  onAdminUpdateUser,
  onAdminDeleteUser,
  onDeletePost,
  onDeleteStory,
  onDeleteConversation,
  onOpenProfile,
  onOpenConversation,
  onRestoredBackup,
}) => {
  const [section, setSection] = useState<'users' | 'content' | 'groups'>('users');
  const [query, setQuery] = useState('');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  const handleExportBackup = async () => {
    setBackupBusy(true);
    setBackupNotice(null);
    try {
      const snapshot = await apiRequest<Record<string, unknown>>('/api/admin/backup');
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `inwhatgrap-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupNotice('تم تنزيل ملف النسخة الاحتياطية بنجاح.');
    } catch (err) {
      setBackupNotice(err instanceof Error ? err.message : 'تعذر تنزيل النسخة الاحتياطية.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupBusy(true);
    setBackupNotice(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { data?: unknown };
      const res = await apiRequest<{ ok: boolean; counts: { users: number; posts: number } }>(
        '/api/admin/restore',
        {
          method: 'POST',
          body: JSON.stringify({ data: parsed?.data ?? parsed }),
        }
      );
      await onRestoredBackup();
      setBackupNotice(`تمت الاستعادة: ${res.counts.users} حساب و${res.counts.posts} منشور.`);
    } catch (err) {
      setBackupNotice(err instanceof Error ? err.message : 'ملف النسخة الاحتياطية غير صالح.');
    } finally {
      setBackupBusy(false);
    }
  };

  useEffect(() => {
    apiRequest<AdminOverview>('/api/admin/overview')
      .then(setOverview)
      .catch(() => {});
  }, [users.length, posts.length, stories.length, conversations.length]);

  const filteredUsers = (overview?.users || users).filter(
    (u) =>
      u.fullName.toLowerCase().includes(query.toLowerCase()) ||
      u.username.toLowerCase().includes(query.toLowerCase()) ||
      (u.contact || '').toLowerCase().includes(query.toLowerCase())
  );

  const allConversations = overview?.conversations || conversations;

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2 text-rose-600 dark:text-rose-400">
            <Shield className="w-6 h-6" />
            <span>لوحة إدارة التطبيق الرسمية</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
            تحكم شامل وفوري في الحسابات، المنشورات، الريلز، القصص، والقروبات.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={backupBusy}
              onClick={handleExportBackup}
              className="h-10 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>حفظ نسخة احتياطية</span>
            </button>
            <label className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition">
              <Upload className="w-4 h-4" />
              <span>استعادة نسخة</span>
              <input
                type="file"
                accept="application/json,.json"
                disabled={backupBusy}
                onChange={handleImportBackup}
                className="hidden"
              />
            </label>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث باسم المستخدم أو البريد..."
              className="w-full h-10 pr-10 pl-3 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        </div>
      </div>

      {backupNotice && (
        <div className="px-4 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          {backupNotice}
        </div>
      )}

      {/* Live Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-zinc-400">إجمالي الحسابات</p>
          <p className="text-2xl font-bold tabular-nums mt-1">
            {overview?.stats.totalUsers ?? users.length}
          </p>
          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
            موقوف: {overview?.stats.suspendedUsers ?? users.filter((u) => u.isSuspended).length}
          </p>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-zinc-400">المنشورات والريلز</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{posts.length}</p>
          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
            قصص نشطة: {stories.length}
          </p>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-zinc-400">القروبات والمحادثات</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{allConversations.length}</p>
          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
            قروبات: {allConversations.filter((c) => c.type === 'group').length}
          </p>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-zinc-400">سجل المكالمات</p>
          <p className="text-2xl font-bold tabular-nums mt-1">
            {overview?.stats.totalCalls ?? 0}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">اتصالات مجانية مسجلة</p>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSection('users')}
          className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
            section === 'users'
              ? 'bg-rose-600 text-white'
              : 'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>الحسابات ({filteredUsers.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSection('content')}
          className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
            section === 'content'
              ? 'bg-rose-600 text-white'
              : 'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          <span>المنشورات والريلز والقصص ({posts.length + stories.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSection('groups')}
          className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
            section === 'groups'
              ? 'bg-rose-600 text-white'
              : 'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>القروبات والمحادثات ({allConversations.length})</span>
        </button>
      </div>

      {/* Users Management */}
      {section === 'users' && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl overflow-hidden">
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {filteredUsers.map((u) => {
              const isSelf = u.id === me.id;
              return (
                <div
                  key={u.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={u.avatarUrl} name={u.fullName} size="md" />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(u.id)}
                        className="font-bold text-sm flex items-center gap-1 hover:underline truncate"
                      >
                        <span className="truncate">{u.fullName}</span>
                        <UserBadges isVerified={u.isVerified} isAdmin={u.role === 'admin'} />
                      </button>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                        <span dir="ltr">@{u.username}</span>
                        {u.contact && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{u.contact}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{u.isSuspended ? 'موقوف' : 'نشط'}</span>
                        {u.role === 'admin' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">الحساب الرسمي</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {!isSelf && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAdminUpdateUser(u.id, { isVerified: !u.isVerified })}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{u.isVerified ? 'إلغاء توثيق' : 'توثيق'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onAdminUpdateUser(u.id, { isSuspended: !u.isSuspended })}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-1 ${
                          u.isSuspended
                            ? 'border-emerald-300 text-emerald-700 dark:text-emerald-300'
                            : 'border-amber-300 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>{u.isSuspended ? 'إعادة تفعيل' : 'تجميد'}</span>
                      </button>

                      {confirmDeleteUserId === u.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              await onAdminDeleteUser(u.id);
                              setConfirmDeleteUserId(null);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUserId(null)}
                            className="px-2.5 py-1.5 rounded-xl text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUserId(u.id)}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-600 hover:text-white flex items-center gap-1 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف الحساب</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Content Moderation */}
      {section === 'content' && (
        <div className="space-y-4">
          {stories.length > 0 && (
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 space-y-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>القصص النشطة ({stories.length})</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {stories.map((st) => {
                  const author = users.find((u) => u.id === st.authorId);
                  return (
                    <div
                      key={st.id}
                      className="p-3 rounded-2xl border border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar src={author?.avatarUrl} name={author?.fullName || 'عضو'} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{author?.fullName || 'عضو'}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {st.textOverlay || 'قصة مرئية'} · {formatRelativeTime(st.createdAt)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteStory(st.id)}
                        className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 shrink-0"
                        title="حذف القصة"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl divide-y divide-slate-100 dark:divide-zinc-800">
            {posts.map((p) => {
              const author = users.find((u) => u.id === p.authorId);
              return (
                <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {p.mediaType === 'image' && p.mediaUrl ? (
                      <img
                        src={p.mediaUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                        <Film className="w-5 h-5 text-rose-500" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">
                        {author?.fullName || 'عضو'} · {p.kind === 'reel' ? 'ريلز' : 'منشور'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 truncate max-w-md">
                        {p.caption || 'بدون وصف'} · {formatRelativeTime(p.createdAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeletePost(p.id)}
                    className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-600 hover:text-white flex items-center gap-1.5 shrink-0 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Groups & Conversations Moderation */}
      {section === 'groups' && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl divide-y divide-slate-100 dark:divide-zinc-800">
          {allConversations.map((c) => (
            <div key={c.id} className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar src={c.avatarUrl} name={c.name || 'محادثة'} isGroup={c.type === 'group'} size="md" />
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">
                    {c.type === 'group' ? c.name : 'محادثة ثنائية'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    {c.type === 'group' ? 'قروب' : 'دردشة خاصة'} · {c.memberIds.length} عضو
                    {c.lastMessagePreview ? ` · ${c.lastMessagePreview}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenConversation(c.id)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-zinc-800"
                >
                  فتح ومراقبة
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteConversation(c.id)}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-600 hover:text-white flex items-center gap-1 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف نهائي</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
