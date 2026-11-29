import React, { useState } from 'react';
import {
  Bookmark,
  Heart,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Send,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import type { Conversation, PostItem, StoryItem, User } from '../types';
import { apiRequest, formatRelativeTime } from '../utils/api';
import { Avatar, UserBadges } from './Avatar';
import { StoriesBar } from './StoriesBar';

interface FeedViewProps {
  me: User;
  users: User[];
  posts: PostItem[];
  stories: StoryItem[];
  conversations: Conversation[];
  onlineUserIds: string[];
  onCreatePost: () => void;
  onCreateStory: () => void;
  onOpenStoryGroup: (authorId: string) => void;
  onOpenProfile: (userId: string) => void;
  onStartDirectChat: (userId: string) => void;
  onOpenConversation: (convId: string) => void;
  onStartDirectCall: (userId: string, callType: 'audio' | 'video') => void;
  onSharePost: (post: PostItem) => void;
  onPostUpdated: (post: PostItem) => void;
  onPostDeleted: (postId: string) => void;
  onSavedUpdated: (savedPosts: string[]) => void;
  onToggleFollow: (userId: string) => void;
}

const CARD_THEMES: Record<string, string> = {
  'emerald-coral': 'bg-gradient-to-br from-emerald-600 via-teal-700 to-rose-600',
  'midnight-amber': 'bg-gradient-to-br from-zinc-900 via-slate-800 to-amber-700',
  'rose-indigo': 'bg-gradient-to-br from-rose-600 via-pink-700 to-indigo-800',
};

export const FeedView: React.FC<FeedViewProps> = ({
  me,
  users,
  posts,
  stories,
  conversations,
  onlineUserIds,
  onCreatePost,
  onCreateStory,
  onOpenStoryGroup,
  onOpenProfile,
  onStartDirectChat,
  onOpenConversation,
  onStartDirectCall,
  onSharePost,
  onPostUpdated,
  onPostDeleted,
  onSavedUpdated,
  onToggleFollow,
}) => {
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [doubleTapHeart, setDoubleTapHeart] = useState<string | null>(null);

  const feedPosts = posts.filter((p) => p.kind === 'post');
  const suggestedUsers = users.filter((u) => u.id !== me.id && !u.isSuspended).slice(0, 6);
  const groups = conversations.filter((c) => c.type === 'group').slice(0, 4);

  const handleLike = async (postId: string) => {
    const res = await apiRequest<{ post: PostItem }>(`/api/posts/${postId}/like`, {
      method: 'POST',
    });
    onPostUpdated(res.post);
  };

  const handleDoubleTap = async (post: PostItem) => {
    setDoubleTapHeart(post.id);
    setTimeout(() => setDoubleTapHeart((curr) => (curr === post.id ? null : curr)), 650);
    if (!post.likes.includes(me.id)) {
      await handleLike(post.id);
    }
  };

  const handleSave = async (postId: string) => {
    const res = await apiRequest<{ savedPosts: string[] }>(`/api/posts/${postId}/save`, {
      method: 'POST',
    });
    onSavedUpdated(res.savedPosts);
  };

  const handleAddComment = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;
    const res = await apiRequest<{ post: PostItem }>(`/api/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
    onPostUpdated(res.post);
    setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    setExpandedComments((prev) => ({ ...prev, [postId]: true }));
  };

  const handleDeletePost = async (postId: string) => {
    await apiRequest(`/api/posts/${postId}`, { method: 'DELETE' });
    onPostDeleted(postId);
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    const res = await apiRequest<{ post: PostItem }>(
      `/api/posts/${postId}/comments/${commentId}`,
      { method: 'DELETE' }
    );
    onPostUpdated(res.post);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Main Feed Column */}
      <div className="lg:col-span-8 space-y-6">
        <StoriesBar
          me={me}
          users={users}
          stories={stories}
          onlineUserIds={onlineUserIds}
          onCreateStory={onCreateStory}
          onOpenStoryGroup={onOpenStoryGroup}
        />

        {/* Quick Create Composer Bar */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar src={me.avatarUrl} name={me.fullName} size="md" />
            <button
              type="button"
              onClick={onCreatePost}
              className="text-sm text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white text-right truncate"
            >
              شارك صورة، فيديو، أو لحظة جديدة مع مجتمعك...
            </button>
          </div>
          <button
            type="button"
            onClick={onCreatePost}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>نشر</span>
          </button>
        </div>

        {/* Posts List */}
        {feedPosts.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-12 text-center">
            <p className="text-base font-semibold">لا توجد منشورات بعد</p>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
              كن أول من يشارك لحظة مميزة في inwhatgrap.
            </p>
          </div>
        ) : (
          feedPosts.map((post) => {
            const author = users.find((u) => u.id === post.authorId);
            if (!author) return null;
            const isLiked = post.likes.includes(me.id);
            const isSaved = me.savedPosts.includes(post.id);
            const canDelete = me.role === 'admin' || post.authorId === me.id;
            const authorHasStory = stories.some((s) => s.authorId === author.id);
            const showAllComments = expandedComments[post.id];

            return (
              <article
                key={post.id}
                className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden"
              >
                {/* Post Header with fused WhatsApp Call + Chat actions */}
                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      src={author.avatarUrl}
                      name={author.fullName}
                      size="md"
                      hasStory={authorHasStory}
                      isOnline={onlineUserIds.includes(author.id)}
                      onClick={() =>
                        authorHasStory ? onOpenStoryGroup(author.id) : onOpenProfile(author.id)
                      }
                    />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(author.id)}
                        className="flex items-center gap-1 text-sm font-bold hover:text-emerald-600 dark:hover:text-emerald-400 truncate"
                      >
                        <span className="truncate">{author.fullName}</span>
                        <UserBadges isVerified={author.isVerified} isAdmin={author.role === 'admin'} />
                      </button>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                        <span dir="ltr">@{author.username}</span>
                        {post.location && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{post.location}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeTime(post.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Direct WhatsApp integration right on the post header */}
                  <div className="flex items-center gap-1 shrink-0">
                    {author.id !== me.id && (
                      <>
                        <button
                          type="button"
                          onClick={() => onStartDirectChat(author.id)}
                          title="مراسلة فورية"
                          aria-label="مراسلة"
                          className="min-h-[38px] min-w-[38px] rounded-xl text-slate-600 dark:text-zinc-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-600 flex items-center justify-center transition-colors"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartDirectCall(author.id, 'audio')}
                          title="اتصال صوتي مجاني"
                          aria-label="اتصال صوتي مجاني"
                          className="min-h-[38px] min-w-[38px] rounded-xl text-slate-600 dark:text-zinc-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-600 flex items-center justify-center transition-colors"
                        >
                          <Phone className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartDirectCall(author.id, 'video')}
                          title="مكالمة فيديو مجانية"
                          aria-label="مكالمة فيديو مجانية"
                          className="min-h-[38px] min-w-[38px] rounded-xl text-slate-600 dark:text-zinc-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-600 flex items-center justify-center transition-colors"
                        >
                          <Video className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post.id)}
                        title={me.role === 'admin' ? 'حذف بصلاحية الإدارة' : 'حذف المنشور'}
                        aria-label="حذف المنشور"
                        className="min-h-[38px] min-w-[38px] rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Media Body */}
                <div
                  onDoubleClick={() => handleDoubleTap(post)}
                  className="relative bg-zinc-100 dark:bg-zinc-950 select-none"
                >
                  {post.mediaType === 'video' ? (
                    <video
                      src={post.mediaUrl}
                      controls
                      playsInline
                      className="w-full max-h-[540px] object-contain bg-black"
                    />
                  ) : post.mediaType === 'text-card' ? (
                    <div
                      className={`w-full min-h-[260px] p-10 flex items-center justify-center text-center text-white text-xl font-bold leading-relaxed ${
                        CARD_THEMES[post.bgTheme || 'emerald-coral'] || CARD_THEMES['emerald-coral']
                      }`}
                    >
                      {post.caption}
                    </div>
                  ) : (
                    <img
                      src={post.mediaUrl}
                      alt={post.caption || author.fullName}
                      referrerPolicy="no-referrer"
                      className="w-full max-h-[540px] object-cover"
                    />
                  )}

                  {doubleTapHeart === post.id && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <Heart className="w-20 h-20 text-rose-500 fill-rose-500 drop-shadow-lg animate-ping" />
                    </div>
                  )}
                </div>

                {/* Actions Row */}
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleLike(post.id)}
                        className={`min-h-[40px] px-2.5 rounded-xl flex items-center gap-1.5 text-sm font-medium transition ${
                          isLiked
                            ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40'
                            : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <Heart className={`w-5 h-5 ${isLiked ? 'fill-rose-600' : ''}`} />
                        <span className="tabular-nums">{post.likes.length}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                        }
                        className="min-h-[40px] px-2.5 rounded-xl flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                      >
                        <MessageCircle className="w-5 h-5" />
                        <span className="tabular-nums">{post.comments.length}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onSharePost(post)}
                        className="min-h-[40px] px-2.5 rounded-xl flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                        title="مشاركة في المحادثات أو القروبات"
                      >
                        <Send className="w-5 h-5" />
                        <span className="text-xs">مشاركة</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSave(post.id)}
                      className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition ${
                        isSaved
                          ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                          : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
                      }`}
                      aria-label="حفظ المنشور"
                    >
                      <Bookmark className={`w-5 h-5 ${isSaved ? 'fill-emerald-600' : ''}`} />
                    </button>
                  </div>

                  {/* Caption */}
                  {post.mediaType !== 'text-card' && post.caption && (
                    <p className="text-sm leading-relaxed text-slate-800 dark:text-zinc-200">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(author.id)}
                        className="font-bold ml-1.5 hover:underline"
                      >
                        {author.fullName}
                      </button>
                      {post.caption}
                    </p>
                  )}

                  {/* Comments */}
                  {post.comments.length > 0 && (
                    <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-zinc-800/80">
                      {(showAllComments ? post.comments : post.comments.slice(-2)).map((c) => {
                        const cAuthor = users.find((u) => u.id === c.authorId);
                        const canDelComment =
                          me.role === 'admin' || c.authorId === me.id || post.authorId === me.id;
                        return (
                          <div
                            key={c.id}
                            className="flex items-start justify-between gap-2 text-xs leading-relaxed"
                          >
                            <div>
                              <span className="font-semibold text-slate-900 dark:text-white ml-1.5">
                                {cAuthor?.fullName || 'عضو'}
                              </span>
                              <span className="text-slate-700 dark:text-zinc-300">{c.text}</span>
                            </div>
                            {canDelComment && (
                              <button
                                type="button"
                                onClick={() => handleDeleteComment(post.id, c.id)}
                                className="text-slate-400 hover:text-rose-500 shrink-0"
                                aria-label="حذف التعليق"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {post.comments.length > 2 && !showAllComments && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedComments((prev) => ({ ...prev, [post.id]: true }))
                          }
                          className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-zinc-200"
                        >
                          عرض كل التعليقات ({post.comments.length})
                        </button>
                      )}
                    </div>
                  )}

                  {/* Add Comment */}
                  <form
                    onSubmit={(e) => handleAddComment(e, post.id)}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={commentInputs[post.id] || ''}
                      onChange={(e) =>
                        setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      placeholder="أضف تعليقاً..."
                      className="flex-1 h-9 px-3 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <button
                      type="submit"
                      disabled={!(commentInputs[post.id] || '').trim()}
                      className="px-3 h-9 rounded-xl text-xs font-semibold text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:opacity-40"
                    >
                      نشر
                    </button>
                  </form>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Desktop Right Sidebar (WhatsApp Groups & Suggested Creators) */}
      <aside className="hidden lg:block lg:col-span-4 space-y-6">
        <div className="sticky top-20 space-y-6">
          {/* Active Groups */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-500" />
                <span>قروبات الدردشة</span>
              </h3>
            </div>
            {groups.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                لا توجد قروبات بعد. أنشئ قروباً من تبويب الدردشة!
              </p>
            ) : (
              <div className="space-y-3">
                {groups.map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => onOpenConversation(grp.id)}
                    className="w-full flex items-center justify-between gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-800/60 text-right transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={grp.avatarUrl} name={grp.name} isGroup size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{grp.name}</p>
                        <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                          {grp.memberIds.length} عضو
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-emerald-600 shrink-0">دخول</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Suggested Users */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold">مبدعون وأعضاء في inwhatgrap</h3>
            <div className="space-y-3">
              {suggestedUsers.map((u) => {
                const isFollowing = me.following.includes(u.id);
                return (
                  <div key={u.id} className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(u.id)}
                      className="flex items-center gap-2.5 min-w-0 text-right"
                    >
                      <Avatar
                        src={u.avatarUrl}
                        name={u.fullName}
                        size="sm"
                        isOnline={onlineUserIds.includes(u.id)}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate flex items-center gap-1">
                          <span className="truncate">{u.fullName}</span>
                          <UserBadges isVerified={u.isVerified} isAdmin={u.role === 'admin'} />
                        </p>
                        <p className="text-xs text-slate-500 dark:text-zinc-400 truncate" dir="ltr">
                          @{u.username}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onStartDirectChat(u.id)}
                        className="p-2 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                        title="مراسلة"
                        aria-label="مراسلة"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFollow(u.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          isFollowing
                            ? 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        {isFollowing ? 'متابَع' : 'متابعة'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
