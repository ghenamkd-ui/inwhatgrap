import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Film,
  Home,
  LogOut,
  MessageCircle,
  Moon,
  PlusSquare,
  Shield,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView';
import { AuthScreen } from './components/AuthScreen';
import { Avatar } from './components/Avatar';
import { CallOverlay } from './components/CallOverlay';
import { ChatsWorkspace } from './components/ChatsWorkspace';
import { type CreateKind, CreateModal } from './components/CreateModal';
import { FeedView } from './components/FeedView';
import { ProfileView } from './components/ProfileView';
import { ReelsView } from './components/ReelsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ShareToChatModal } from './components/ShareToChatModal';
import { StoryViewerModal } from './components/StoryViewerModal';
import type {
  CallRecord,
  ChatMessage,
  Conversation,
  PostItem,
  StoryItem,
  User,
} from './types';
import { apiRequest, getAuthToken, setAuthToken } from './utils/api';

type AppTab = 'feed' | 'reels' | 'chats' | 'profile' | 'admin';

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<User | null>(null);

  const [users, setUsers] = useState<User[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [typingMap, setTypingMap] = useState<Record<string, string[]>>({});

  const [activeTab, setActiveTab] = useState<AppTab>('feed');
  const [profileUserId, setProfileUserId] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  // Modals & Overlays
  const [createKind, setCreateKind] = useState<CreateKind | null>(null);
  const [storyAuthorId, setStoryAuthorId] = useState<string | null>(null);
  const [sharePost, setSharePost] = useState<PostItem | null>(null);

  // Calling state
  const [activeCall, setActiveCall] = useState<CallRecord | null>(null);
  const [incomingCall, setIncomingCall] = useState<CallRecord | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3500);
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  const handleLogout = useCallback(() => {
    setAuthToken(null);
    setToken(null);
    setMe(null);
    wsRef.current?.close();
    wsRef.current = null;
    setActiveCall(null);
    setIncomingCall(null);
  }, []);

  const loadBootstrap = useCallback(async () => {
    const data = await apiRequest<{
      me: User;
      users: User[];
      posts: PostItem[];
      stories: StoryItem[];
      conversations: Conversation[];
      messages: ChatMessage[];
      calls: CallRecord[];
      onlineUserIds: string[];
    }>('/api/bootstrap');
    setMe(data.me);
    setUsers(data.users);
    setPosts(data.posts);
    setStories(data.stories);
    setConversations(data.conversations);
    setMessages(data.messages);
    setCalls(data.calls);
    setOnlineUserIds(data.onlineUserIds);
  }, []);

  const handleAuthenticated = useCallback(
    async (newToken: string, user: User) => {
      setAuthToken(newToken);
      setToken(newToken);
      setMe(user);
      setProfileUserId(user.id);
      await loadBootstrap();
    },
    [loadBootstrap]
  );

  // WebSocket Connection & Real-Time Event Listeners
  useEffect(() => {
    if (!token || !me) return;

    let closedByUser = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        const currentToken = getAuthToken();
        if (currentToken) {
          ws.send(JSON.stringify({ type: 'auth', token: currentToken }));
        }
      };

      ws.onmessage = (event) => {
        let data: Record<string, any>;
        try {
          data = JSON.parse(String(event.data));
        } catch {
          return;
        }

        switch (data.type) {
          case 'auth:ok':
          case 'presence:update':
            if (Array.isArray(data.onlineUserIds)) {
              setOnlineUserIds(data.onlineUserIds);
            }
            break;

          case 'session:revoked':
            showToast(data.reason || 'تم إنهاء الجلسة.');
            handleLogout();
            break;

          case 'user:created':
            setUsers((prev) =>
              prev.some((u) => u.id === data.user.id) ? prev : [...prev, data.user]
            );
            break;

          case 'user:updated':
            setUsers((prev) => prev.map((u) => (u.id === data.user.id ? data.user : u)));
            setMe((curr) => (curr && curr.id === data.user.id ? { ...curr, ...data.user } : curr));
            break;

          case 'user:deleted':
            if (data.userId === me.id) {
              handleLogout();
              return;
            }
            setUsers((prev) => prev.filter((u) => u.id !== data.userId));
            setPosts((prev) => prev.filter((p) => p.authorId !== data.userId));
            setStories((prev) => prev.filter((s) => s.authorId !== data.userId));
            if (Array.isArray(data.removedConvs)) {
              setConversations((prev) =>
                prev.filter((c) => !data.removedConvs.includes(c.id))
              );
            }
            break;

          case 'post:created':
            setPosts((prev) =>
              prev.some((p) => p.id === data.post.id) ? prev : [data.post, ...prev]
            );
            break;

          case 'post:updated':
            setPosts((prev) => prev.map((p) => (p.id === data.post.id ? data.post : p)));
            break;

          case 'post:deleted':
            setPosts((prev) => prev.filter((p) => p.id !== data.postId));
            break;

          case 'story:created':
            setStories((prev) =>
              prev.some((s) => s.id === data.story.id) ? prev : [data.story, ...prev]
            );
            break;

          case 'story:updated':
            setStories((prev) => prev.map((s) => (s.id === data.story.id ? data.story : s)));
            break;

          case 'story:deleted':
            setStories((prev) => prev.filter((s) => s.id !== data.storyId));
            break;

          case 'conversation:created':
            setConversations((prev) =>
              prev.some((c) => c.id === data.conversation.id)
                ? prev
                : [data.conversation, ...prev]
            );
            break;

          case 'conversation:updated':
            setConversations((prev) => {
              const exists = prev.some((c) => c.id === data.conversation.id);
              const next = exists
                ? prev.map((c) => (c.id === data.conversation.id ? data.conversation : c))
                : [data.conversation, ...prev];
              return [...next].sort(
                (a, b) => (b.lastMessageAt || b.updatedAt) - (a.lastMessageAt || a.updatedAt)
              );
            });
            break;

          case 'conversation:deleted':
            setConversations((prev) => prev.filter((c) => c.id !== data.conversationId));
            setMessages((prev) => prev.filter((m) => m.conversationId !== data.conversationId));
            setActiveConversationId((curr) => (curr === data.conversationId ? null : curr));
            break;

          case 'message:created':
            setMessages((prev) =>
              prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
            );
            break;

          case 'message:deleted':
            setMessages((prev) => prev.filter((m) => m.id !== data.messageId));
            break;

          case 'messages:read':
            setMessages((prev) =>
              prev.map((m) =>
                m.conversationId === data.conversationId && !m.readBy.includes(data.userId)
                  ? { ...m, readBy: [...m.readBy, data.userId] }
                  : m
              )
            );
            break;

          case 'typing':
            setTypingMap((prev) => {
              const current = prev[data.conversationId] || [];
              const next = data.isTyping
                ? Array.from(new Set([...current, data.userId]))
                : current.filter((id) => id !== data.userId);
              return { ...prev, [data.conversationId]: next };
            });
            break;

          // Call Events
          case 'call:created':
            setActiveCall(data.call);
            setCalls((prev) => [data.call, ...prev]);
            break;

          case 'call:incoming':
            setIncomingCall(data.call);
            setCalls((prev) =>
              prev.some((c) => c.id === data.call.id) ? prev : [data.call, ...prev]
            );
            break;

          case 'call:accepted':
            setActiveCall((curr) =>
              curr && curr.id === data.call.id ? data.call : curr
            );
            setIncomingCall((curr) => (curr && curr.id === data.call.id ? null : curr));
            setCalls((prev) => prev.map((c) => (c.id === data.call.id ? data.call : c)));
            break;

          case 'call:rejected':
          case 'call:ended':
            setActiveCall((curr) => (curr && curr.id === data.call.id ? null : curr));
            setIncomingCall((curr) => (curr && curr.id === data.call.id ? null : curr));
            setCalls((prev) => prev.map((c) => (c.id === data.call.id ? data.call : c)));
            if (data.type === 'call:rejected') {
              showToast('تم رفض المكالمة.');
            }
            break;
        }
      };

      ws.onclose = () => {
        if (!closedByUser) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();

    return () => {
      closedByUser = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [token, me?.id, handleLogout, showToast]);

  // Actions
  const handleToggleFollow = async (targetUserId: string) => {
    await apiRequest(`/api/users/${targetUserId}/follow`, { method: 'POST' });
  };

  const handleStartDirectChat = async (targetUserId: string) => {
    const res = await apiRequest<{ conversation: Conversation }>('/api/conversations/direct', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    });
    setConversations((prev) =>
      prev.some((c) => c.id === res.conversation.id) ? prev : [res.conversation, ...prev]
    );
    setActiveConversationId(res.conversation.id);
    setActiveTab('chats');
  };

  const handleStartCall = (convId: string, callType: 'audio' | 'video') => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'call:start', conversationId: convId, callType })
      );
    } else {
      showToast('جاري إعادة الاتصال بالخادم، حاول بعد لحظة.');
    }
  };

  const handleStartDirectCall = async (targetUserId: string, callType: 'audio' | 'video') => {
    const res = await apiRequest<{ conversation: Conversation }>('/api/conversations/direct', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    });
    setConversations((prev) =>
      prev.some((c) => c.id === res.conversation.id) ? prev : [res.conversation, ...prev]
    );
    handleStartCall(res.conversation.id, callType);
  };

  const handleAcceptIncomingCall = (call: CallRecord) => {
    setIncomingCall(null);
    setActiveCall({ ...call, status: 'active', answeredAt: Date.now() });
    wsRef.current?.send(JSON.stringify({ type: 'call:accept', callId: call.id }));
  };

  const handleRejectIncomingCall = (call: CallRecord) => {
    setIncomingCall(null);
    wsRef.current?.send(JSON.stringify({ type: 'call:reject', callId: call.id }));
  };

  const handleHangupActiveCall = (call: CallRecord) => {
    setActiveCall(null);
    wsRef.current?.send(JSON.stringify({ type: 'call:hangup', callId: call.id }));
  };

  const handleSendTyping = (convId: string, isTyping: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'typing', conversationId: convId, isTyping }));
    }
  };

  const handleReplyToStoryAuthor = async (authorId: string, text: string) => {
    const { conversation } = await apiRequest<{ conversation: Conversation }>(
      '/api/conversations/direct',
      {
        method: 'POST',
        body: JSON.stringify({ targetUserId: authorId }),
      }
    );
    await apiRequest(`/api/conversations/${conversation.id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ kind: 'text', text }),
    });
    showToast('تم إرسال ردك في المحادثة المباشرة');
  };

  // Admin handlers
  const handleAdminUpdateUser = async (userId: string, patch: Partial<User>) => {
    await apiRequest(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    showToast('تم تحديث صلاحيات المستخدم');
  };

  const handleAdminDeleteUser = async (userId: string) => {
    await apiRequest(`/api/admin/users/${userId}`, { method: 'DELETE' });
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    if (profileUserId === userId) {
      setProfileUserId(me?.id || null);
      setActiveTab('admin');
    }
    showToast('تم حذف الحساب نهائياً');
  };

  const handleDeletePost = async (postId: string) => {
    await apiRequest(`/api/posts/${postId}`, { method: 'DELETE' });
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    showToast('تم حذف المحتوى');
  };

  const handleDeleteStory = async (storyId: string) => {
    await apiRequest(`/api/stories/${storyId}`, { method: 'DELETE' });
    setStories((prev) => prev.filter((s) => s.id !== storyId));
    showToast('تم حذف القصة');
  };

  const handleDeleteConversation = async (convId: string) => {
    await apiRequest(`/api/admin/conversations/${convId}`, { method: 'DELETE' });
    setConversations((prev) => prev.filter((c) => c.id !== convId));
    showToast('تم حذف المحادثة/القروب');
  };

  if (!token || !me) {
    return (
      <AuthScreen
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const unreadTotal = messages.filter(
    (m) => m.senderId !== me.id && !m.readBy.includes(me.id)
  ).length;

  const viewedProfileUser = users.find((u) => u.id === (profileUserId || me.id)) || me;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 pb-20 md:pb-0">
      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md border-b border-slate-200 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className="flex items-center gap-2.5 shrink-0"
          >
            <img
              src="/pwa-512x512.png"
              alt="inwhatgrap"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-xl object-cover"
            />
            <span className="text-lg font-bold tracking-tight font-['Plus_Jakarta_Sans'] whitespace-nowrap">
              inwhatgrap
            </span>
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('feed')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'feed'
                  ? 'border-emerald-600 text-slate-900 dark:text-white font-semibold'
                  : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              الرئيسية
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reels')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'reels'
                  ? 'border-rose-500 text-slate-900 dark:text-white font-semibold'
                  : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              الريلز
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chats')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'chats'
                  ? 'border-emerald-600 text-slate-900 dark:text-white font-semibold'
                  : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>الدردشة والمكالمات</span>
              {unreadTotal > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadTotal}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setProfileUserId(me.id);
                setActiveTab('profile');
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'profile'
                  ? 'border-emerald-600 text-slate-900 dark:text-white font-semibold'
                  : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              حسابي
            </button>
            {me.role === 'admin' && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors flex items-center gap-1 ${
                  activeTab === 'admin'
                    ? 'border-rose-600 text-rose-600 dark:text-rose-400 font-semibold'
                    : 'border-transparent text-rose-600/80 dark:text-rose-400/80 hover:text-rose-600'
                }`}
              >
                <Shield className="w-4 h-4" />
                <span>إدارة التطبيق</span>
              </button>
            )}
          </nav>

          {/* Zone 3: Primary Action + Compact Account Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setCreateKind('post')}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
            >
              <PlusSquare className="w-4 h-4" />
              <span className="hidden sm:inline">إنشاء</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
              aria-label="تبديل المظهر"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              title="تسجيل الخروج"
              aria-label="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main>
        {activeTab === 'feed' && (
          <FeedView
            me={me}
            users={users}
            posts={posts}
            stories={stories}
            conversations={conversations}
            onlineUserIds={onlineUserIds}
            onCreatePost={() => setCreateKind('post')}
            onCreateStory={() => setCreateKind('story')}
            onOpenStoryGroup={(uid) => setStoryAuthorId(uid)}
            onOpenProfile={(uid) => {
              setProfileUserId(uid);
              setActiveTab('profile');
            }}
            onStartDirectChat={handleStartDirectChat}
            onOpenConversation={(convId) => {
              setActiveConversationId(convId);
              setActiveTab('chats');
            }}
            onStartDirectCall={handleStartDirectCall}
            onSharePost={(post) => setSharePost(post)}
            onPostUpdated={(updated) =>
              setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
            }
            onPostDeleted={(postId) =>
              setPosts((prev) => prev.filter((p) => p.id !== postId))
            }
            onSavedUpdated={(savedPosts) =>
              setMe((curr) => (curr ? { ...curr, savedPosts } : curr))
            }
            onToggleFollow={handleToggleFollow}
          />
        )}

        {activeTab === 'reels' && (
          <ReelsView
            me={me}
            users={users}
            posts={posts}
            onCreateReel={() => setCreateKind('reel')}
            onOpenProfile={(uid) => {
              setProfileUserId(uid);
              setActiveTab('profile');
            }}
            onStartDirectChat={handleStartDirectChat}
            onSharePost={(post) => setSharePost(post)}
            onPostUpdated={(updated) =>
              setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
            }
            onPostDeleted={(postId) =>
              setPosts((prev) => prev.filter((p) => p.id !== postId))
            }
          />
        )}

        {activeTab === 'chats' && (
          <ChatsWorkspace
            me={me}
            users={users}
            posts={posts}
            conversations={conversations}
            messages={messages}
            calls={calls}
            activeConversationId={activeConversationId}
            onlineUserIds={onlineUserIds}
            typingMap={typingMap}
            onSelectConversation={setActiveConversationId}
            onStartCall={handleStartCall}
            onSendTyping={handleSendTyping}
            onOpenProfile={(uid) => {
              setProfileUserId(uid);
              setActiveTab('profile');
            }}
            onOpenPostView={(post) => {
              setActiveTab(post.kind === 'reel' ? 'reels' : 'feed');
            }}
            onConversationCreated={(conv) =>
              setConversations((prev) =>
                prev.some((c) => c.id === conv.id) ? prev : [conv, ...prev]
              )
            }
            onConversationUpdated={(conv) =>
              setConversations((prev) => prev.map((c) => (c.id === conv.id ? conv : c)))
            }
            onConversationDeleted={(convId) =>
              setConversations((prev) => prev.filter((c) => c.id !== convId))
            }
            onMessageCreated={(msg) =>
              setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
            }
            onMessageDeleted={(msgId) =>
              setMessages((prev) => prev.filter((m) => m.id !== msgId))
            }
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            me={me}
            profileUser={viewedProfileUser}
            posts={posts}
            onlineUserIds={onlineUserIds}
            onUpdatedMe={(updated) => {
              setMe(updated);
              setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
            }}
            onToggleFollow={handleToggleFollow}
            onStartDirectChat={handleStartDirectChat}
            onStartDirectCall={handleStartDirectCall}
            onDeletePost={handleDeletePost}
            onAdminUpdateUser={handleAdminUpdateUser}
            onAdminDeleteUser={handleAdminDeleteUser}
          />
        )}

        {activeTab === 'admin' && me.role === 'admin' && (
          <AdminPanelView
            me={me}
            users={users}
            posts={posts}
            stories={stories}
            conversations={conversations}
            onAdminUpdateUser={handleAdminUpdateUser}
            onAdminDeleteUser={handleAdminDeleteUser}
            onDeletePost={handleDeletePost}
            onDeleteStory={handleDeleteStory}
            onDeleteConversation={handleDeleteConversation}
            onOpenProfile={(uid) => {
              setProfileUserId(uid);
              setActiveTab('profile');
            }}
            onOpenConversation={(convId) => {
              setActiveConversationId(convId);
              setActiveTab('chats');
            }}
            onRestoredBackup={async () => {
              await loadBootstrap();
              showToast('تمت استعادة النسخة الاحتياطية بنجاح');
            }}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-t border-slate-200 dark:border-zinc-800 flex items-center justify-around px-2">
        <button
          type="button"
          onClick={() => setActiveTab('feed')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 ${
            activeTab === 'feed' ? 'text-emerald-600' : 'text-slate-500 dark:text-zinc-400'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-medium">الرئيسية</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reels')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 ${
            activeTab === 'reels' ? 'text-rose-600' : 'text-slate-500 dark:text-zinc-400'
          }`}
        >
          <Film className="w-5 h-5" />
          <span className="text-[10px] font-medium">الريلز</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('chats')}
          className={`relative min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 ${
            activeTab === 'chats' ? 'text-emerald-600' : 'text-slate-500 dark:text-zinc-400'
          }`}
        >
          <MessageCircle className="w-5 h-5" />
          <span className="text-[10px] font-medium">الدردشة</span>
          {unreadTotal > 0 && (
            <span className="absolute top-1 left-1 min-w-[16px] h-4 px-1 rounded-full bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
              {unreadTotal}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setProfileUserId(me.id);
            setActiveTab('profile');
          }}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 ${
            activeTab === 'profile' ? 'text-emerald-600' : 'text-slate-500 dark:text-zinc-400'
          }`}
        >
          {me.avatarUrl ? (
            <Avatar src={me.avatarUrl} name={me.fullName} size="xs" />
          ) : (
            <UserIcon className="w-5 h-5" />
          )}
          <span className="text-[10px] font-medium">حسابي</span>
        </button>

        {me.role === 'admin' && (
          <button
            type="button"
            onClick={() => setActiveTab('admin')}
            className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 ${
              activeTab === 'admin' ? 'text-rose-600' : 'text-slate-500 dark:text-zinc-400'
            }`}
          >
            <Shield className="w-5 h-5" />
            <span className="text-[10px] font-medium">الإدارة</span>
          </button>
        )}
      </nav>

      {/* Modals & Real-Time Overlays */}
      {createKind && (
        <CreateModal
          initialKind={createKind}
          onClose={() => setCreateKind(null)}
          onCreatedPost={(post) => {
            setPosts((prev) => (prev.some((p) => p.id === post.id) ? prev : [post, ...prev]));
            setActiveTab(post.kind === 'reel' ? 'reels' : 'feed');
            showToast(post.kind === 'reel' ? 'تم نشر الريلز بنجاح' : 'تم نشر المنشور بنجاح');
          }}
          onCreatedStory={(story) => {
            setStories((prev) =>
              prev.some((s) => s.id === story.id) ? prev : [story, ...prev]
            );
            showToast('تمت إضافة قصتك لمدة 24 ساعة');
          }}
        />
      )}

      <StoryViewerModal
        me={me}
        users={users}
        stories={stories}
        initialAuthorId={storyAuthorId}
        onClose={() => setStoryAuthorId(null)}
        onViewStory={(storyId) => {
          apiRequest(`/api/stories/${storyId}/view`, { method: 'POST' }).catch(() => {});
        }}
        onDeleteStory={handleDeleteStory}
        onReplyToAuthor={handleReplyToStoryAuthor}
      />

      <ShareToChatModal
        me={me}
        users={users}
        conversations={conversations}
        post={sharePost}
        onClose={() => setSharePost(null)}
        onSent={(convId) => {
          setSharePost(null);
          setActiveConversationId(convId);
          setActiveTab('chats');
          showToast('تمت المشاركة في الدردشة');
        }}
      />

      <CallOverlay
        me={me}
        users={users}
        conversations={conversations}
        activeCall={activeCall}
        incomingCall={incomingCall}
        wsRef={wsRef}
        onAcceptIncoming={handleAcceptIncomingCall}
        onRejectIncoming={handleRejectIncomingCall}
        onHangupActive={handleHangupActiveCall}
      />

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
