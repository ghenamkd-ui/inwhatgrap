import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCheck,
  Image as ImageIcon,
  Info,
  LogOut,
  Mic,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Plus,
  Search,
  Send,
  Square,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { CallRecord, ChatMessage, Conversation, PostItem, User } from '../types';
import {
  apiRequest,
  formatDuration,
  formatRelativeTime,
  uploadAudioBlob,
  uploadMediaFile,
} from '../utils/api';
import { Avatar, UserBadges } from './Avatar';

interface ChatsWorkspaceProps {
  me: User;
  users: User[];
  posts: PostItem[];
  conversations: Conversation[];
  messages: ChatMessage[];
  calls: CallRecord[];
  activeConversationId: string | null;
  onlineUserIds: string[];
  typingMap: Record<string, string[]>;
  onSelectConversation: (convId: string | null) => void;
  onStartCall: (convId: string, callType: 'audio' | 'video') => void;
  onSendTyping: (convId: string, isTyping: boolean) => void;
  onOpenProfile: (userId: string) => void;
  onOpenPostView: (post: PostItem) => void;
  onConversationCreated: (conv: Conversation) => void;
  onConversationUpdated: (conv: Conversation) => void;
  onConversationDeleted: (convId: string) => void;
  onMessageCreated: (msg: ChatMessage) => void;
  onMessageDeleted: (msgId: string) => void;
}

export const ChatsWorkspace: React.FC<ChatsWorkspaceProps> = ({
  me,
  users,
  posts,
  conversations,
  messages,
  calls,
  activeConversationId,
  onlineUserIds,
  typingMap,
  onSelectConversation,
  onStartCall,
  onSendTyping,
  onOpenProfile,
  onOpenPostView,
  onConversationCreated,
  onConversationUpdated,
  onConversationDeleted,
  onMessageCreated,
  onMessageDeleted,
}) => {
  const [listFilter, setListFilter] = useState<'all' | 'groups' | 'calls'>('all');
  const [search, setSearch] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  // Voice recording
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Modals & Drawers
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showNewDirect, setShowNewDirect] = useState(false);
  const [showGroupInfo, setShowGroupInfo] = useState(false);

  // Create Group form
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeConv = conversations.find((c) => c.id === activeConversationId) || null;
  const activeMessages = activeConv
    ? messages
        .filter((m) => m.conversationId === activeConv.id)
        .sort((a, b) => a.createdAt - b.createdAt)
    : [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, activeConv?.id]);

  // Mark read when opening conversation
  useEffect(() => {
    if (!activeConv) return;
    const hasUnread = activeMessages.some((m) => !m.readBy.includes(me.id));
    if (hasUnread) {
      apiRequest(`/api/conversations/${activeConv.id}/read`, { method: 'POST' }).catch(() => {});
    }
  }, [activeConv?.id, activeMessages.length, me.id]);

  const getConvInfo = (conv: Conversation) => {
    if (conv.type === 'group') {
      return {
        title: conv.name,
        subtitle: `${conv.memberIds.length} عضو`,
        avatar: conv.avatarUrl,
        isGroup: true,
        isOnline: false,
        otherUser: null as User | null,
      };
    }
    const otherId = conv.memberIds.find((id) => id !== me.id) || me.id;
    const other = users.find((u) => u.id === otherId) || null;
    const online = other ? onlineUserIds.includes(other.id) : false;
    return {
      title: other?.fullName || 'محادثة',
      subtitle: online ? 'متصل الآن' : other ? `@${other.username}` : '',
      avatar: other?.avatarUrl || '',
      isGroup: false,
      isOnline: online,
      otherUser: other,
    };
  };

  const filteredConversations = conversations.filter((conv) => {
    if (listFilter === 'groups' && conv.type !== 'group') return false;
    const info = getConvInfo(conv);
    return info.title.toLowerCase().includes(search.toLowerCase());
  });

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !text.trim() || sending) return;
    setSending(true);
    try {
      const res = await apiRequest<{ message: ChatMessage }>(
        `/api/conversations/${activeConv.id}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ kind: 'text', text: text.trim() }),
        }
      );
      onMessageCreated(res.message);
      setText('');
      onSendTyping(activeConv.id, false);
    } finally {
      setSending(false);
    }
  };

  const handleUploadMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeConv) return;
    setSending(true);
    try {
      const uploaded = await uploadMediaFile(file);
      const res = await apiRequest<{ message: ChatMessage }>(
        `/api/conversations/${activeConv.id}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({
            kind: uploaded.mediaType,
            mediaUrl: uploaded.url,
            text: '',
          }),
        }
      );
      onMessageCreated(res.message);
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceRecording = async () => {
    if (!activeConv) return;
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        if (blob.size < 200) return;
        setSending(true);
        try {
          const uploaded = await uploadAudioBlob(blob);
          const res = await apiRequest<{ message: ChatMessage }>(
            `/api/conversations/${activeConv.id}/messages`,
            {
              method: 'POST',
              body: JSON.stringify({
                kind: 'audio',
                mediaUrl: uploaded.url,
                text: '',
              }),
            }
          );
          onMessageCreated(res.message);
        } finally {
          setSending(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setRecording(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    setCreatingGroup(true);
    try {
      const res = await apiRequest<{ conversation: Conversation }>('/api/conversations/group', {
        method: 'POST',
        body: JSON.stringify({
          name: groupName.trim(),
          description: groupDesc.trim(),
          memberIds: selectedMembers,
        }),
      });
      onConversationCreated(res.conversation);
      onSelectConversation(res.conversation.id);
      setGroupName('');
      setGroupDesc('');
      setSelectedMembers([]);
      setShowCreateGroup(false);
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleStartDirect = async (targetUserId: string) => {
    const res = await apiRequest<{ conversation: Conversation }>('/api/conversations/direct', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    });
    onConversationCreated(res.conversation);
    onSelectConversation(res.conversation.id);
    setShowNewDirect(false);
  };

  const handleAddMemberToGroup = async (userId: string) => {
    if (!activeConv) return;
    const res = await apiRequest<{ conversation: Conversation }>(
      `/api/conversations/${activeConv.id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ addMemberId: userId }),
      }
    );
    onConversationUpdated(res.conversation);
  };

  const handleRemoveMemberFromGroup = async (userId: string) => {
    if (!activeConv) return;
    const res = await apiRequest<{ conversation: Conversation }>(
      `/api/conversations/${activeConv.id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ removeMemberId: userId }),
      }
    );
    onConversationUpdated(res.conversation);
  };

  const handleLeaveGroup = async () => {
    if (!activeConv) return;
    await apiRequest(`/api/conversations/${activeConv.id}/leave`, { method: 'POST' });
    setShowGroupInfo(false);
    onSelectConversation(null);
  };

  const handleAdminDeleteConv = async (convId: string) => {
    await apiRequest(`/api/admin/conversations/${convId}`, { method: 'DELETE' });
    setShowGroupInfo(false);
    onConversationDeleted(convId);
  };

  const handleDeleteMessage = async (msgId: string) => {
    await apiRequest(`/api/messages/${msgId}`, { method: 'DELETE' });
    onMessageDeleted(msgId);
  };

  const typingUserIds = activeConv ? (typingMap[activeConv.id] || []).filter((id) => id !== me.id) : [];

  return (
    <div className="max-w-7xl mx-auto px-0 sm:px-4 py-0 sm:py-5 h-[calc(100vh-128px)] sm:h-[calc(100vh-88px)]">
      <div className="h-full bg-white dark:bg-zinc-900 sm:border border-slate-200 dark:border-zinc-800 sm:rounded-3xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Sidebar: Conversations, Groups & Call History */}
        <aside
          className={`md:col-span-4 lg:col-span-4 border-l border-slate-200 dark:border-zinc-800 flex flex-col h-full ${
            activeConv ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-slate-200 dark:border-zinc-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">الدردشة والمكالمات</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowNewDirect(true)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-1"
                  title="محادثة جديدة"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>محادثة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateGroup(true)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
                  title="إنشاء قروب جديد"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>قروب جديد</span>
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث في المحادثات والقروبات..."
                className="w-full h-9 pr-9 pl-3 rounded-xl bg-slate-100 dark:bg-zinc-800 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-zinc-800 rounded-xl">
              <button
                type="button"
                onClick={() => setListFilter('all')}
                className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                  listFilter === 'all'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                الكل
              </button>
              <button
                type="button"
                onClick={() => setListFilter('groups')}
                className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                  listFilter === 'groups'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                القروبات
              </button>
              <button
                type="button"
                onClick={() => setListFilter('calls')}
                className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                  listFilter === 'calls'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                المكالمات
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800/70">
            {listFilter === 'calls' ? (
              calls.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-zinc-400">
                  لا توجد مكالمات مسجلة بعد. ابدأ أي اتصال صوتي أو فيديو مجاني من داخل المحادثة!
                </div>
              ) : (
                calls.map((c) => {
                  const conv = conversations.find((cv) => cv.id === c.conversationId);
                  const isOutgoing = c.callerId === me.id;
                  const otherId = isOutgoing ? c.targetUserIds[0] : c.callerId;
                  const otherUser = users.find((u) => u.id === otherId);
                  const title = conv?.type === 'group' ? conv.name : otherUser?.fullName || 'مكالمة';

                  return (
                    <div
                      key={c.id}
                      className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-zinc-800/50"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          src={conv?.type === 'group' ? conv.avatarUrl : otherUser?.avatarUrl}
                          name={title}
                          isGroup={conv?.type === 'group'}
                          size="md"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{title}</p>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                            {c.status === 'missed' || c.status === 'declined' ? (
                              <PhoneMissed className="w-3.5 h-3.5 text-rose-500" />
                            ) : isOutgoing ? (
                              <PhoneOutgoing className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <PhoneIncoming className="w-3.5 h-3.5 text-emerald-500" />
                            )}
                            <span>{c.callType === 'video' ? 'فيديو' : 'صوت'}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {c.durationSec ? formatDuration(c.durationSec) : formatRelativeTime(c.startedAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                      {conv && (
                        <button
                          type="button"
                          onClick={() => onStartCall(conv.id, c.callType)}
                          className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 hover:bg-emerald-600 hover:text-white transition"
                          title="إعادة الاتصال مجاناً"
                        >
                          {c.callType === 'video' ? (
                            <Video className="w-4 h-4" />
                          ) : (
                            <Phone className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>
                  );
                })
              )
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-zinc-400">
                لا توجد محادثات مطابقة.
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const info = getConvInfo(conv);
                const isSelected = activeConv?.id === conv.id;
                const unreadCount = messages.filter(
                  (m) => m.conversationId === conv.id && !m.readBy.includes(me.id)
                ).length;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => onSelectConversation(conv.id)}
                    className={`w-full p-3.5 flex items-center justify-between gap-3 text-right transition ${
                      isSelected
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-zinc-800/50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        src={info.avatar}
                        name={info.title}
                        size="md"
                        isGroup={info.isGroup}
                        isOnline={info.isOnline}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate flex items-center gap-1">
                          <span className="truncate">{info.title}</span>
                          {info.otherUser && (
                            <UserBadges
                              isVerified={info.otherUser.isVerified}
                              isAdmin={info.otherUser.role === 'admin'}
                            />
                          )}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                          {conv.lastMessagePreview || info.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {conv.lastMessageAt && (
                        <span className="text-[11px] text-slate-400">
                          {formatRelativeTime(conv.lastMessageAt)}
                        </span>
                      )}
                      {unreadCount > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                          {unreadCount}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Chat Thread */}
        <section
          className={`md:col-span-8 lg:col-span-8 flex flex-col h-full bg-slate-50/60 dark:bg-zinc-950/40 ${
            activeConv ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <img
                src="/src/assets/images/inwhatgrap_logo_1795889559037.jpg"
                alt="inwhatgrap"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover mb-4 shadow-sm"
              />
              <h3 className="text-lg font-bold">دردشات ومكالمات inwhatgrap الفورية</h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mt-2 leading-relaxed">
                اختر محادثة أو قروباً من القائمة، أو أنشئ قروباً جديداً وابدأ مكالمات صوتية وفيديو مجانية فوراً.
              </p>
              <div className="flex items-center gap-2 mt-5">
                <button
                  type="button"
                  onClick={() => setShowNewDirect(true)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold"
                >
                  بدء محادثة خاصة
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateGroup(true)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  إنشاء قروب جديد
                </button>
              </div>
            </div>
          ) : (
            (() => {
              const info = getConvInfo(activeConv);
              const isGroupAdmin =
                me.role === 'admin' || activeConv.adminIds.includes(me.id);

              return (
                <>
                  {/* Chat Header */}
                  <div className="px-4 py-3 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectConversation(null)}
                        className="md:hidden min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-zinc-800"
                        aria-label="رجوع"
                      >
                        <ArrowRight className="w-5 h-5" />
                      </button>
                      <Avatar
                        src={info.avatar}
                        name={info.title}
                        size="md"
                        isGroup={info.isGroup}
                        isOnline={info.isOnline}
                        onClick={() => {
                          if (info.otherUser) onOpenProfile(info.otherUser.id);
                          else if (activeConv.type === 'group') setShowGroupInfo(true);
                        }}
                      />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (info.otherUser) onOpenProfile(info.otherUser.id);
                            else if (activeConv.type === 'group') setShowGroupInfo(true);
                          }}
                          className="text-sm font-bold truncate hover:underline block text-right"
                        >
                          {info.title}
                        </button>
                        <p className="text-xs text-emerald-600 dark:text-emerald-400 truncate">
                          {typingUserIds.length > 0 ? 'يكتب الآن...' : info.subtitle}
                        </p>
                      </div>
                    </div>

                    {/* Free Audio & Video Call + Info Controls */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onStartCall(activeConv.id, 'audio')}
                        className="min-h-[40px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition"
                        title="اتصال صوتي مجاني"
                      >
                        <Phone className="w-4 h-4" />
                        <span className="hidden sm:inline">اتصال</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartCall(activeConv.id, 'video')}
                        className="min-h-[40px] px-3 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold flex items-center gap-1.5 transition"
                        title="مكالمة فيديو مجانية"
                      >
                        <Video className="w-4 h-4" />
                        <span className="hidden sm:inline">فيديو</span>
                      </button>
                      {activeConv.type === 'group' && (
                        <button
                          type="button"
                          onClick={() => setShowGroupInfo(true)}
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-zinc-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-zinc-800"
                          aria-label="معلومات القروب"
                        >
                          <Info className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Messages Stream */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {activeMessages.map((msg) => {
                      const isMine = msg.senderId === me.id;
                      const sender = users.find((u) => u.id === msg.senderId);
                      const sharedPost = msg.sharedPostId
                        ? posts.find((p) => p.id === msg.sharedPostId)
                        : null;
                      const canDelMsg = me.role === 'admin' || isMine;
                      const isReadByOther = msg.readBy.length > 1;

                      return (
                        <div
                          key={msg.id}
                          className={`flex items-end gap-2 group ${
                            isMine ? 'justify-start flex-row-reverse' : 'justify-start'
                          }`}
                        >
                          {!isMine && (
                            <Avatar
                              src={sender?.avatarUrl}
                              name={sender?.fullName || 'عضو'}
                              size="xs"
                              onClick={() => sender && onOpenProfile(sender.id)}
                            />
                          )}

                          <div
                            className={`max-w-[78%] sm:max-w-[65%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
                              isMine
                                ? 'bg-emerald-600 text-white rounded-bl-sm'
                                : 'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-zinc-100 rounded-br-sm'
                            }`}
                          >
                            {activeConv.type === 'group' && !isMine && (
                              <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                                {sender?.fullName || 'عضو'}
                              </p>
                            )}

                            {msg.kind === 'image' && msg.mediaUrl && (
                              <img
                                src={msg.mediaUrl}
                                alt="صورة مرسلة"
                                referrerPolicy="no-referrer"
                                className="rounded-xl max-h-64 w-full object-cover mb-1.5"
                              />
                            )}

                            {msg.kind === 'video' && msg.mediaUrl && (
                              <video
                                src={msg.mediaUrl}
                                controls
                                className="rounded-xl max-h-64 w-full mb-1.5 bg-black"
                              />
                            )}

                            {msg.kind === 'audio' && msg.mediaUrl && (
                              <audio src={msg.mediaUrl} controls className="max-w-full h-9 mb-1" />
                            )}

                            {msg.kind === 'shared_post' && sharedPost && (
                              <button
                                type="button"
                                onClick={() => onOpenPostView(sharedPost)}
                                className={`w-full text-right rounded-xl overflow-hidden border mb-1.5 block ${
                                  isMine
                                    ? 'border-white/25 bg-black/15'
                                    : 'border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800'
                                }`}
                              >
                                {sharedPost.mediaUrl && (
                                  <img
                                    src={sharedPost.mediaUrl}
                                    alt=""
                                    referrerPolicy="no-referrer"
                                    className="w-full h-36 object-cover"
                                  />
                                )}
                                <div className="p-2 text-xs">
                                  <p className="font-bold">
                                    {sharedPost.kind === 'reel' ? 'ريلز مشارك' : 'منشور مشارك'}
                                  </p>
                                  <p className="opacity-80 line-clamp-2">{sharedPost.caption}</p>
                                </div>
                              </button>
                            )}

                            {msg.text && <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>}

                            <div
                              className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                                isMine ? 'text-emerald-100' : 'text-slate-400'
                              }`}
                            >
                              <span>{formatRelativeTime(msg.createdAt)}</span>
                              {isMine &&
                                (isReadByOther ? (
                                  <CheckCheck className="w-3.5 h-3.5" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                ))}
                            </div>
                          </div>

                          {canDelMsg && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMessage(msg.id)}
                              className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-rose-500 transition"
                              aria-label="حذف الرسالة"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Composer */}
                  <form
                    onSubmit={handleSendText}
                    className="p-3 bg-white dark:bg-zinc-900 border-t border-slate-200 dark:border-zinc-800 flex items-center gap-2"
                  >
                    <label
                      className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
                      title="إرفاق صورة أو فيديو"
                    >
                      <ImageIcon className="w-5 h-5" />
                      <input
                        type="file"
                        accept="image/*,video/mp4,video/webm"
                        onChange={handleUploadMedia}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={toggleVoiceRecording}
                      className={`min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center shrink-0 transition ${
                        recording
                          ? 'bg-rose-600 text-white'
                          : 'border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                      }`}
                      title={recording ? 'إيقاف وإرسال الرسالة الصوتية' : 'تسجيل رسالة صوتية'}
                    >
                      {recording ? <Square className="w-4 h-4 fill-white" /> : <Mic className="w-5 h-5" />}
                    </button>

                    <input
                      type="text"
                      value={text}
                      onChange={(e) => {
                        setText(e.target.value);
                        onSendTyping(activeConv.id, e.target.value.trim().length > 0);
                      }}
                      placeholder={recording ? 'جاري تسجيل رسالة صوتية...' : 'اكتب رسالة...'}
                      className="flex-1 h-11 px-4 rounded-xl bg-slate-100 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />

                    <button
                      type="submit"
                      disabled={sending || !text.trim()}
                      className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 shrink-0 transition"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>

                  {/* Group Info Drawer Modal */}
                  {showGroupInfo && activeConv.type === 'group' && (
                    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                      <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
                          <h3 className="font-bold text-sm">معلومات القروب</h3>
                          <button
                            type="button"
                            onClick={() => setShowGroupInfo(false)}
                            className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-zinc-800"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                          <div className="flex items-center gap-3">
                            <Avatar src={activeConv.avatarUrl} name={activeConv.name} isGroup size="lg" />
                            <div>
                              <h4 className="font-bold text-base">{activeConv.name}</h4>
                              <p className="text-xs text-slate-500 dark:text-zinc-400">
                                {activeConv.description || 'مجموعة دردشة ومكالمات جماعية'}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-slate-500">
                              الأعضاء ({activeConv.memberIds.length})
                            </p>
                            {activeConv.memberIds.map((uid) => {
                              const u = users.find((usr) => usr.id === uid);
                              if (!u) return null;
                              return (
                                <div
                                  key={uid}
                                  className="flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-800/60"
                                >
                                  <div className="flex items-center gap-2.5">
                                    <Avatar src={u.avatarUrl} name={u.fullName} size="sm" />
                                    <div>
                                      <p className="text-xs font-bold">{u.fullName}</p>
                                      <p className="text-[11px] text-slate-400" dir="ltr">
                                        @{u.username}
                                      </p>
                                    </div>
                                  </div>
                                  {isGroupAdmin && uid !== me.id && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveMemberFromGroup(uid)}
                                      className="text-xs text-rose-500 hover:underline"
                                    >
                                      إزالة
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {isGroupAdmin && (
                            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-zinc-800">
                              <p className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>إضافة عضو للقروب</span>
                              </p>
                              <div className="max-h-40 overflow-y-auto space-y-1.5">
                                {users
                                  .filter((u) => !activeConv.memberIds.includes(u.id) && !u.isSuspended)
                                  .map((u) => (
                                    <div
                                      key={u.id}
                                      className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-zinc-800/60"
                                    >
                                      <span className="text-xs font-medium">{u.fullName}</span>
                                      <button
                                        type="button"
                                        onClick={() => handleAddMemberToGroup(u.id)}
                                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold"
                                      >
                                        إضافة
                                      </button>
                                    </div>
                                  ))}
                              </div>
                            </div>
                          )}

                          <div className="pt-3 border-t border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                            {activeConv.memberIds.includes(me.id) && (
                              <button
                                type="button"
                                onClick={handleLeaveGroup}
                                className="px-4 py-2 rounded-xl border border-rose-300 text-rose-600 text-xs font-semibold flex items-center gap-1.5"
                              >
                                <LogOut className="w-3.5 h-3.5" />
                                <span>مغادرة القروب</span>
                              </button>
                            )}
                            {me.role === 'admin' && (
                              <button
                                type="button"
                                onClick={() => handleAdminDeleteConv(activeConv.id)}
                                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>حذف القروب (المدير)</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              );
            })()
          )}
        </section>
      </div>

      {/* Create Group Modal */}
      {showCreateGroup && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-500" />
                <span>إنشاء قروب جديد</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateGroup(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateGroup} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                  اسم القروب
                </label>
                <input
                  type="text"
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="مثال: قروب الأصدقاء"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                  وصف القروب (اختياري)
                </label>
                <input
                  type="text"
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="عن ماذا يتحدث هذا القروب؟"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-sm"
                />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-600 dark:text-zinc-400 mb-2">
                  اختر الأعضاء ({selectedMembers.length})
                </p>
                <div className="max-h-48 overflow-y-auto space-y-1.5 border border-slate-200 dark:border-zinc-800 rounded-2xl p-2">
                  {users
                    .filter((u) => u.id !== me.id && !u.isSuspended)
                    .map((u) => {
                      const checked = selectedMembers.includes(u.id);
                      return (
                        <label
                          key={u.id}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5">
                            <Avatar src={u.avatarUrl} name={u.fullName} size="xs" />
                            <span className="text-xs font-semibold">{u.fullName}</span>
                          </div>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedMembers((prev) =>
                                checked ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                              )
                            }
                            className="w-4 h-4 accent-emerald-600"
                          />
                        </label>
                      );
                    })}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateGroup(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 dark:hover:bg-zinc-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creatingGroup || groupName.trim().length < 2}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                >
                  {creatingGroup ? 'جاري الإنشاء...' : 'إنشاء القروب'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Direct Chat Modal */}
      {showNewDirect && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-emerald-500" />
                <span>بدء محادثة خاصة</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowNewDirect(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 max-h-80 overflow-y-auto space-y-2">
              {users
                .filter((u) => u.id !== me.id && !u.isSuspended)
                .map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleStartDirect(u.id)}
                    className="w-full p-2.5 rounded-2xl flex items-center justify-between hover:bg-slate-50 dark:hover:bg-zinc-800 text-right"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar
                        src={u.avatarUrl}
                        name={u.fullName}
                        size="sm"
                        isOnline={onlineUserIds.includes(u.id)}
                      />
                      <div>
                        <p className="text-sm font-bold">{u.fullName}</p>
                        <p className="text-xs text-slate-400" dir="ltr">
                          @{u.username}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-emerald-600">مراسلة</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
