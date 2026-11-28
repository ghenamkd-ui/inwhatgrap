export type UserRole = 'admin' | 'user';

export interface User {
  id: string;
  username: string;
  fullName: string;
  contact?: string;
  bio: string;
  avatarUrl: string;
  role: UserRole;
  isVerified: boolean;
  isSuspended: boolean;
  followers: string[];
  following: string[];
  savedPosts: string[];
  createdAt: number;
  isShowcase?: boolean;
}

export interface CommentItem {
  id: string;
  authorId: string;
  text: string;
  createdAt: number;
}

export interface PostItem {
  id: string;
  authorId: string;
  kind: 'post' | 'reel';
  mediaUrl: string;
  mediaType: 'image' | 'video' | 'text-card';
  caption: string;
  location: string;
  bgTheme?: string;
  likes: string[];
  comments: CommentItem[];
  createdAt: number;
}

export interface StoryItem {
  id: string;
  authorId: string;
  mediaUrl: string;
  mediaType: 'image' | 'video' | 'text';
  textOverlay?: string;
  bgTheme?: string;
  viewers: string[];
  createdAt: number;
  expiresAt: number;
}

export interface Conversation {
  id: string;
  type: 'direct' | 'group';
  name: string;
  description?: string;
  avatarUrl: string;
  creatorId: string;
  adminIds: string[];
  memberIds: string[];
  createdAt: number;
  updatedAt: number;
  lastMessagePreview?: string;
  lastMessageAt?: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  kind: 'text' | 'image' | 'video' | 'audio' | 'shared_post' | 'call_event';
  text: string;
  mediaUrl?: string;
  sharedPostId?: string;
  readBy: string[];
  createdAt: number;
}

export interface CallRecord {
  id: string;
  conversationId: string;
  callerId: string;
  targetUserIds: string[];
  callType: 'audio' | 'video';
  isGroup: boolean;
  status: 'ringing' | 'active' | 'ended' | 'missed' | 'declined';
  startedAt: number;
  answeredAt?: number;
  endedAt?: number;
  durationSec?: number;
}

export interface AuthStatusResponse {
  adminNeedsClaim: boolean;
  hasEnvPasscode: boolean;
}

export interface AdminOverview {
  stats: {
    totalUsers: number;
    activeUsers: number;
    suspendedUsers: number;
    totalPosts: number;
    totalReels: number;
    totalStories: number;
    totalGroups: number;
    totalDirectChats: number;
    totalCalls: number;
  };
  users: User[];
  conversations: Conversation[];
}
