import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'db.json');
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredUser {
  id: string;
  username: string;
  fullName: string;
  contact: string;
  passwordHash: string | null;
  bio: string;
  avatarUrl: string;
  role: 'admin' | 'user';
  isVerified: boolean;
  isSuspended: boolean;
  followers: string[];
  following: string[];
  savedPosts: string[];
  createdAt: number;
  isShowcase?: boolean;
}

interface StoredComment {
  id: string;
  authorId: string;
  text: string;
  createdAt: number;
}

interface StoredPost {
  id: string;
  authorId: string;
  kind: 'post' | 'reel';
  mediaUrl: string;
  mediaType: 'image' | 'video' | 'text-card';
  caption: string;
  location: string;
  bgTheme?: string;
  likes: string[];
  comments: StoredComment[];
  createdAt: number;
}

interface StoredStory {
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

interface StoredConversation {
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

interface StoredMessage {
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

interface StoredCall {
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

interface DatabaseSchema {
  users: StoredUser[];
  posts: StoredPost[];
  stories: StoredStory[];
  conversations: StoredConversation[];
  messages: StoredMessage[];
  calls: StoredCall[];
}

function createInitialSeed(): DatabaseSchema {
  const now = Date.now();
  const oneHour = 3600 * 1000;
  const users: StoredUser[] = [
    {
      id: 'usr_noor_arch',
      username: 'noor.arch',
      fullName: 'نور المعماري',
      contact: '',
      passwordHash: null,
      bio: 'تصوير معماري وضوء طبيعي · يوميات بين الرياض وبيروت',
      avatarUrl: '/src/assets/images/feed_courtyard_photo_1795889558383.jpg',
      role: 'user',
      isVerified: true,
      isSuspended: false,
      followers: ['usr_tariq_coffee', 'usr_layla_sky'],
      following: ['usr_tariq_coffee'],
      savedPosts: [],
      createdAt: now - oneHour * 72,
      isShowcase: true,
    },
    {
      id: 'usr_tariq_coffee',
      username: 'tariq.roast',
      fullName: 'طارق للقهوة المختصة',
      contact: '',
      passwordHash: null,
      bio: 'ريلز تحضير القهوة الصباحية · حبوب محمصة طازجة يومياً',
      avatarUrl: '/src/assets/images/reel_espresso_vertical_1795889559742.jpg',
      role: 'user',
      isVerified: true,
      isSuspended: false,
      followers: ['usr_noor_arch'],
      following: ['usr_noor_arch', 'usr_layla_sky'],
      savedPosts: [],
      createdAt: now - oneHour * 48,
      isShowcase: true,
    },
    {
      id: 'usr_layla_sky',
      username: 'layla.vista',
      fullName: 'ليلى المنصور',
      contact: '',
      passwordHash: null,
      bio: 'لقطات مسائية من أعلى المدينة · تواصل فوري عبر inwhatgrap',
      avatarUrl: '/src/assets/images/story_skyline_vertical_1795889560027.jpg',
      role: 'user',
      isVerified: false,
      isSuspended: false,
      followers: ['usr_tariq_coffee'],
      following: ['usr_noor_arch'],
      savedPosts: [],
      createdAt: now - oneHour * 24,
      isShowcase: true,
    },
  ];

  const posts: StoredPost[] = [
    {
      id: 'post_courtyard_1',
      authorId: 'usr_noor_arch',
      kind: 'post',
      mediaUrl: '/src/assets/images/feed_courtyard_photo_1795889558383.jpg',
      mediaType: 'image',
      caption: 'هدوء الفناء الحجري وقت الغروب — تناغم الظل والضوء بين الأقواس القديمة وشجرة الزيتون.',
      location: 'الحي التراثي',
      likes: ['usr_tariq_coffee', 'usr_layla_sky'],
      comments: [
        {
          id: 'cmt_1',
          authorId: 'usr_tariq_coffee',
          text: 'إضاءة دافئة وتكوين رائع جداً!',
          createdAt: now - oneHour * 4,
        },
      ],
      createdAt: now - oneHour * 5,
    },
    {
      id: 'reel_espresso_1',
      authorId: 'usr_tariq_coffee',
      kind: 'reel',
      mediaUrl: '/src/assets/images/reel_espresso_vertical_1795889559742.jpg',
      mediaType: 'image',
      caption: 'صباح القهوة المختصة — استخلاص هادئ على ضوء النافذة الدافئ ☕✨',
      location: 'محمصة الواحة',
      likes: ['usr_noor_arch', 'usr_layla_sky'],
      comments: [
        {
          id: 'cmt_2',
          authorId: 'usr_layla_sky',
          text: 'أجمل ريلز صباحي اليوم!',
          createdAt: now - oneHour * 2,
        },
      ],
      createdAt: now - oneHour * 3,
    },
    {
      id: 'post_skyline_1',
      authorId: 'usr_layla_sky',
      kind: 'post',
      mediaUrl: '/src/assets/images/story_skyline_vertical_1795889560027.jpg',
      mediaType: 'image',
      caption: 'الساعة الذهبية من التراس العلوي قبل أن تضيء المدينة بالكامل.',
      location: 'برج الأفق',
      likes: ['usr_noor_arch'],
      comments: [],
      createdAt: now - oneHour * 2,
    },
    {
      id: 'reel_skyline_2',
      authorId: 'usr_layla_sky',
      kind: 'reel',
      mediaUrl: '/src/assets/images/story_skyline_vertical_1795889560027.jpg',
      mediaType: 'image',
      caption: 'رحلة مسائية سريعة فوق أضواء المدينة — شاركها في قروب الأصدقاء!',
      location: 'وسط المدينة',
      likes: ['usr_tariq_coffee'],
      comments: [],
      createdAt: now - oneHour,
    },
  ];

  const stories: StoredStory[] = [
    {
      id: 'story_sky_1',
      authorId: 'usr_layla_sky',
      mediaUrl: '/src/assets/images/story_skyline_vertical_1795889560027.jpg',
      mediaType: 'image',
      textOverlay: 'إطلالة الغروب المباشرة من السطح',
      viewers: ['usr_noor_arch'],
      createdAt: now - oneHour * 2,
      expiresAt: now + oneHour * 22,
    },
    {
      id: 'story_coffee_1',
      authorId: 'usr_tariq_coffee',
      mediaUrl: '/src/assets/images/reel_espresso_vertical_1795889559742.jpg',
      mediaType: 'image',
      textOverlay: 'تحميص دفعة الصباح الجديدة',
      viewers: [],
      createdAt: now - oneHour,
      expiresAt: now + oneHour * 23,
    },
  ];

  const conversations: StoredConversation[] = [
    {
      id: 'conv_community_lounge',
      type: 'group',
      name: 'مجتمع inwhatgrap العام',
      description: 'قروب مفتوح للأعضاء لمشاركة المنشورات والريلز والمكالمات الجماعية.',
      avatarUrl: '/pwa-512x512.png',
      creatorId: 'usr_noor_arch',
      adminIds: ['usr_noor_arch'],
      memberIds: ['usr_noor_arch', 'usr_tariq_coffee', 'usr_layla_sky'],
      createdAt: now - oneHour * 10,
      updatedAt: now - 1000 * 60 * 15,
      lastMessagePreview: 'مرحباً بالجميع في القروب الموحد! جربوا المكالمات المجانية ومشاركة الريلز.',
      lastMessageAt: now - 1000 * 60 * 15,
    },
  ];

  const messages: StoredMessage[] = [
    {
      id: 'msg_seed_1',
      conversationId: 'conv_community_lounge',
      senderId: 'usr_noor_arch',
      kind: 'text',
      text: 'مرحباً بالجميع في القروب الموحد! جربوا المكالمات المجانية ومشاركة الريلز.',
      readBy: ['usr_noor_arch', 'usr_tariq_coffee'],
      createdAt: now - 1000 * 60 * 15,
    },
  ];

  return {
    users,
    posts,
    stories,
    conversations,
    messages,
    calls: [],
  };
}

function loadDatabase(): DatabaseSchema {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        posts: Array.isArray(parsed.posts) ? parsed.posts : [],
        stories: Array.isArray(parsed.stories) ? parsed.stories : [],
        conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        calls: Array.isArray(parsed.calls) ? parsed.calls : [],
      };
    }
  } catch (err) {
    console.error('Failed to load DB file, initializing fresh seed:', err);
  }
  const initial = createInitialSeed();
  saveDatabase(initial);
  return initial;
}

function saveDatabase(data: DatabaseSchema): void {
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, DB_FILE);
}

const db: DatabaseSchema = loadDatabase();

function persist(): void {
  saveDatabase(db);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function signToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now(), exp: Date.now() + 7 * 24 * 3600 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      uid?: string;
      exp?: number;
    };
    if (!decoded.uid || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    return decoded.uid;
  } catch {
    return null;
  }
}

function sanitizeUser(user: StoredUser, includeContact = false) {
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    contact: includeContact ? user.contact : undefined,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    role: user.role,
    isVerified: user.isVerified,
    isSuspended: user.isSuspended,
    followers: user.followers,
    following: user.following,
    savedPosts: user.savedPosts,
    createdAt: user.createdAt,
    isShowcase: user.isShowcase,
  };
}

function isSafeMediaUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/uploads/') || url.startsWith('/src/assets/images/')) {
    return !url.includes('..');
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9._]/g, '');
}

function getConfiguredAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || 'ghenamkd@gmail.com').trim().toLowerCase();
}

function getConfiguredAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function hasAnyAdmin(): boolean {
  return db.users.some((u) => u.role === 'admin' && !u.isSuspended);
}

function ensureConfiguredAdmin(): StoredUser | null {
  const envPasscode = getConfiguredAdminPasscode();
  if (!envPasscode) return null;
  const adminEmail = getConfiguredAdminEmail();

  // Ensure only this account holds the admin role
  for (const u of db.users) {
    if (u.role === 'admin' && u.contact.toLowerCase() !== adminEmail) {
      u.role = 'user';
    }
  }

  let adminUser = db.users.find(
    (u) => u.role === 'admin' || u.contact.toLowerCase() === adminEmail
  );
  if (!adminUser) {
    adminUser = {
      id: `usr_admin_sole`,
      username: 'inwhatgrap',
      fullName: 'الحساب الرسمي للتطبيق',
      contact: adminEmail,
      passwordHash: null,
      bio: 'الحساب الرسمي لتطبيق inwhatgrap',
      avatarUrl: '/pwa-512x512.png',
      role: 'admin',
      isVerified: true,
      isSuspended: false,
      followers: [],
      following: ['usr_noor_arch', 'usr_tariq_coffee', 'usr_layla_sky'],
      savedPosts: [],
      createdAt: Date.now(),
    };
    db.users.unshift(adminUser);
  } else {
    adminUser.role = 'admin';
    adminUser.isVerified = true;
    adminUser.isSuspended = false;
    adminUser.contact = adminEmail;
    if (!adminUser.username || adminUser.username === 'admin') {
      adminUser.username = 'inwhatgrap';
    }
    if (!adminUser.fullName || adminUser.fullName === 'المدير العام') {
      adminUser.fullName = 'الحساب الرسمي للتطبيق';
    }
    if (!adminUser.bio || adminUser.bio === 'المدير العام لمنصة inwhatgrap') {
      adminUser.bio = 'الحساب الرسمي لتطبيق inwhatgrap';
    }
    if (!adminUser.avatarUrl || adminUser.avatarUrl.includes('inwhatgrap_logo_')) {
      adminUser.avatarUrl = '/pwa-512x512.png';
    }
  }
  addUserToCommunityGroup(adminUser.id);
  persist();
  return adminUser;
}

function addUserToCommunityGroup(userId: string): void {
  const community = db.conversations.find((c) => c.id === 'conv_community_lounge');
  if (community && !community.memberIds.includes(userId)) {
    community.memberIds.push(userId);
    community.updatedAt = Date.now();
  }
}

interface AuthedRequest extends Request {
  currentUser?: StoredUser;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول للمتابعة.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const userId = verifyToken(token);
  if (!userId) {
    res.status(401).json({ error: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.' });
    return;
  }
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    res.status(401).json({ error: 'الحساب غير موجود أو تم حذفه.' });
    return;
  }
  if (user.isSuspended) {
    res.status(403).json({ error: 'تم إيقاف هذا الحساب من قبل إدارة التطبيق.' });
    return;
  }
  req.currentUser = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.currentUser || req.currentUser.role !== 'admin') {
    res.status(403).json({ error: 'هذه الصلاحية مخصصة للحساب الرسمي فقط.' });
    return;
  }
  next();
}

// Active WebSocket connections per userId
const userSockets = new Map<string, Set<WebSocket>>();

function sendToUser(userId: string, event: Record<string, unknown>): void {
  const sockets = userSockets.get(userId);
  if (!sockets) return;
  const payload = JSON.stringify(event);
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function broadcastAll(event: Record<string, unknown>): void {
  const payload = JSON.stringify(event);
  for (const sockets of userSockets.values()) {
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
  }
}

function broadcastToUsers(userIds: string[], event: Record<string, unknown>): void {
  const seen = new Set<string>();
  for (const uid of userIds) {
    if (!seen.has(uid)) {
      seen.add(uid);
      sendToUser(uid, event);
    }
  }
}

function getOnlineUserIds(): string[] {
  return Array.from(userSockets.keys());
}

function disconnectUserSockets(userId: string, reason: string): void {
  const sockets = userSockets.get(userId);
  if (!sockets) return;
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'session:revoked', reason }));
      ws.close();
    }
  }
  userSockets.delete(userId);
  broadcastAll({ type: 'presence:update', onlineUserIds: getOnlineUserIds() });
}

function pruneExpiredStories(): void {
  const now = Date.now();
  const before = db.stories.length;
  db.stories = db.stories.filter((s) => s.expiresAt > now);
  if (db.stories.length !== before) {
    persist();
  }
}

async function startServer(): Promise<void> {
  const app = express();
  const server = http.createServer(app);

  app.use(express.json({ limit: '25mb' }));
  app.use('/uploads', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  }, express.static(UPLOADS_DIR));

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'inwhatgrap' });
  });

  ensureConfiguredAdmin();

  // Auth Status
  app.get('/api/auth/status', (_req, res) => {
    const hasEnvPasscode = Boolean(getConfiguredAdminPasscode());
    const adminExists = hasAnyAdmin();
    res.json({
      adminNeedsClaim: !hasEnvPasscode && !adminExists,
      hasEnvPasscode,
    });
  });

  // First-run atomic Official account claim (only available when ADMIN_PASSCODE is unset and no admin exists)
  app.post('/api/auth/claim-admin', (req, res) => {
    const envPasscode = getConfiguredAdminPasscode();
    if (envPasscode || hasAnyAdmin()) {
      res.status(409).json({ error: 'الحساب الرسمي مفعل مسبقاً.' });
      return;
    }
    const adminEmail = getConfiguredAdminEmail();
    const { username, fullName, contact, password } = req.body as Record<string, string>;
    const cleanContact = (contact || '').trim().toLowerCase();
    if (cleanContact !== adminEmail) {
      res.status(403).json({ error: 'هذا البريد غير مخول لتفعيل الحساب الرسمي.' });
      return;
    }
    const cleanUsername = normalizeUsername(username || 'inwhatgrap');
    if (cleanUsername.length < 3 || cleanUsername.length > 30) {
      res.status(400).json({ error: 'اسم المستخدم يجب أن يكون بين 3 و 30 حرفاً باللاتينية.' });
      return;
    }
    if (!fullName || fullName.trim().length < 2 || fullName.trim().length > 60) {
      res.status(400).json({ error: 'يرجى إدخال الاسم الكامل بشكل صحيح.' });
      return;
    }
    if (!password || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' });
      return;
    }
    if (db.users.some((u) => u.username === cleanUsername)) {
      res.status(409).json({ error: 'اسم المستخدم محجوز بالفعل.' });
      return;
    }

    const newAdmin: StoredUser = {
      id: 'usr_admin_sole',
      username: cleanUsername,
      fullName: fullName.trim(),
      contact: cleanContact,
      passwordHash: hashPassword(password),
      bio: 'الحساب الرسمي لتطبيق inwhatgrap',
      avatarUrl: '/pwa-512x512.png',
      role: 'admin',
      isVerified: true,
      isSuspended: false,
      followers: [],
      following: ['usr_noor_arch', 'usr_tariq_coffee', 'usr_layla_sky'],
      savedPosts: [],
      createdAt: Date.now(),
    };
    db.users.unshift(newAdmin);
    addUserToCommunityGroup(newAdmin.id);
    persist();
    broadcastAll({ type: 'user:created', user: sanitizeUser(newAdmin) });

    const token = signToken(newAdmin.id);
    res.status(201).json({ token, user: sanitizeUser(newAdmin, true) });
  });

  // Instagram-style Register
  app.post('/api/auth/register', (req, res) => {
    const { username, fullName, contact, password } = req.body as Record<string, string>;
    const cleanUsername = normalizeUsername(username || '');
    const adminEmail = getConfiguredAdminEmail();
    const adminHandle = normalizeUsername(adminEmail.split('@')[0] || 'admin');

    if (cleanUsername.length < 3 || cleanUsername.length > 30) {
      res.status(400).json({ error: 'اسم المستخدم يجب أن يكون 3-30 حرفاً (أحرف إنجليزية، أرقام، نقطة أو _).' });
      return;
    }
    if (!fullName || fullName.trim().length < 2 || fullName.trim().length > 60) {
      res.status(400).json({ error: 'الاسم الكامل مطلوب (2 إلى 60 حرفاً).' });
      return;
    }
    if (!contact || contact.trim().length < 4 || contact.trim().length > 120) {
      res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني أو رقم الهاتف.' });
      return;
    }
    if (!password || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' });
      return;
    }
    if (
      cleanUsername === 'admin' ||
      cleanUsername === adminHandle ||
      cleanUsername === 'inwhatgrap' ||
      contact.trim().toLowerCase() === adminEmail
    ) {
      res.status(409).json({ error: 'هذا البريد أو اسم المستخدم محجوز للحساب الرسمي للتطبيق فقط.' });
      return;
    }
    if (db.users.some((u) => u.username === cleanUsername)) {
      res.status(409).json({ error: 'اسم المستخدم مستخدم مسبقاً.' });
      return;
    }
    if (db.users.some((u) => u.contact.toLowerCase() === contact.trim().toLowerCase() && u.contact !== '')) {
      res.status(409).json({ error: 'البريد الإلكتروني أو رقم الهاتف مسجل مسبقاً.' });
      return;
    }

    const newUser: StoredUser = {
      id: `usr_${crypto.randomUUID().slice(0, 12)}`,
      username: cleanUsername,
      fullName: fullName.trim(),
      contact: contact.trim(),
      passwordHash: hashPassword(password),
      bio: 'عضو جديد في inwhatgrap',
      avatarUrl: '',
      role: 'user',
      isVerified: false,
      isSuspended: false,
      followers: [],
      following: ['usr_noor_arch', 'usr_tariq_coffee'],
      savedPosts: [],
      createdAt: Date.now(),
    };
    db.users.push(newUser);
    addUserToCommunityGroup(newUser.id);
    persist();
    broadcastAll({ type: 'user:created', user: sanitizeUser(newUser) });

    const token = signToken(newUser.id);
    res.status(201).json({ token, user: sanitizeUser(newUser, true) });
  });

  // Login (supports direct email/username + password for both regular users and the sole Admin)
  app.post('/api/auth/login', (req, res) => {
    const { identifier, password, adminPasscode } = req.body as Record<string, string>;
    const envPasscode = getConfiguredAdminPasscode();
    const adminEmail = getConfiguredAdminEmail();
    const adminHandle = normalizeUsername(adminEmail.split('@')[0] || 'admin');

    if (adminPasscode && envPasscode) {
      const a = Buffer.from(adminPasscode);
      const b = Buffer.from(envPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'رمز دخول المدير غير صحيح.' });
        return;
      }
      const adminUser = ensureConfiguredAdmin()!;
      const token = signToken(adminUser.id);
      res.json({ token, user: sanitizeUser(adminUser, true) });
      return;
    }

    const key = (identifier || '').trim().toLowerCase().replace(/^@+/, '');
    if (!key || !password) {
      res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني أو اسم المستخدم وكلمة المرور.' });
      return;
    }

    // Direct login for the sole Official/Admin account via ADMIN_PASSCODE
    if (
      envPasscode &&
      (key === adminEmail || key === adminHandle || key === 'inwhatgrap' || key === 'admin')
    ) {
      const a = Buffer.from(password);
      const b = Buffer.from(envPasscode);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        const adminUser = ensureConfiguredAdmin()!;
        const token = signToken(adminUser.id);
        res.json({ token, user: sanitizeUser(adminUser, true) });
        return;
      }
      res.status(401).json({ error: 'بيانات الدخول غير صحيحة.' });
      return;
    }

    const user = db.users.find(
      (u) =>
        !u.isShowcase &&
        (u.username.toLowerCase() === key || (u.contact && u.contact.toLowerCase() === key))
    );
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'بيانات الدخول غير صحيحة.' });
      return;
    }
    if (user.isSuspended) {
      res.status(403).json({ error: 'تم تعليق هذا الحساب من قبل إدارة التطبيق.' });
      return;
    }
    const token = signToken(user.id);
    res.json({ token, user: sanitizeUser(user, true) });
  });

  // Restore a regular user's own account from their saved backup file (requires matching password)
  app.post('/api/auth/restore-account', (req, res) => {
    const { backup, password } = req.body as {
      backup?: {
        version?: number;
        kind?: string;
        user?: Partial<StoredUser>;
        posts?: Array<Partial<StoredPost>>;
        embeddedMedia?: Record<string, string>;
      };
      password?: string;
    };

    if (!password || typeof password !== 'string' || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'يرجى إدخال كلمة مرور الحساب للتحقق قبل الاستعادة.' });
      return;
    }

    if (!backup || backup.kind !== 'inwhatgrap-user-backup' || !backup.user || typeof backup.user !== 'object') {
      res.status(400).json({ error: 'ملف نسخة الحساب غير صالح.' });
      return;
    }

    const rawUser = backup.user;
    const cleanUsername = normalizeUsername(typeof rawUser.username === 'string' ? rawUser.username : '');
    const cleanContact = typeof rawUser.contact === 'string' ? rawUser.contact.trim().slice(0, 120) : '';
    const adminEmail = getConfiguredAdminEmail();
    const adminHandle = normalizeUsername(adminEmail.split('@')[0] || 'admin');

    if (cleanUsername.length < 3 || cleanUsername.length > 30) {
      res.status(400).json({ error: 'بيانات اسم المستخدم في النسخة غير صالحة.' });
      return;
    }
    if (
      cleanUsername === 'admin' ||
      cleanUsername === 'inwhatgrap' ||
      cleanUsername === adminHandle ||
      cleanContact.toLowerCase() === adminEmail
    ) {
      res.status(403).json({ error: 'لا يمكن استعادة هذا الحساب عبر الاستعادة الفردية.' });
      return;
    }

    const storedHash = typeof rawUser.passwordHash === 'string' ? rawUser.passwordHash : null;
    if (!verifyPassword(password, storedHash)) {
      res.status(401).json({ error: 'كلمة المرور غير مطابقة لنسخة الحساب المحفوظة.' });
      return;
    }

    // If account already exists on server, verify password and log straight in
    const existing = db.users.find(
      (u) =>
        !u.isShowcase &&
        (u.username.toLowerCase() === cleanUsername ||
          (cleanContact !== '' && u.contact.toLowerCase() === cleanContact.toLowerCase()))
    );
    if (existing) {
      if (!verifyPassword(password, existing.passwordHash)) {
        res.status(409).json({ error: 'يوجد حساب مسجل مسبقاً بنفس الاسم أو البريد بكلمة مرور مختلفة.' });
        return;
      }
      if (existing.isSuspended) {
        res.status(403).json({ error: 'تم تعليق هذا الحساب من قبل إدارة التطبيق.' });
        return;
      }
      const token = signToken(existing.id);
      res.json({ token, user: sanitizeUser(existing, true), alreadyExisted: true });
      return;
    }

    // Safely restore embedded media files (avatars / user post images)
    const extMap: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/jpg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
      'video/mp4': '.mp4',
      'video/webm': '.webm',
      'audio/webm': '.webm',
      'audio/ogg': '.ogg',
      'audio/mp4': '.mp4',
      'audio/mpeg': '.mp3',
    };
    const remappedUrls = new Map<string, string>();
    if (backup.embeddedMedia && typeof backup.embeddedMedia === 'object') {
      let count = 0;
      for (const [origUrl, dataUrl] of Object.entries(backup.embeddedMedia)) {
        if (count >= 20) break;
        if (typeof origUrl !== 'string' || typeof dataUrl !== 'string' || !origUrl.startsWith('/uploads/')) continue;
        const match = /^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
        if (!match) continue;
        const ext = extMap[match[1].toLowerCase()];
        if (!ext) continue;
        const buf = Buffer.from(match[2], 'base64');
        if (buf.length > 6 * 1024 * 1024) continue;
        const filename = `${crypto.randomUUID()}${ext}`;
        const targetPath = path.resolve(UPLOADS_DIR, filename);
        if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) continue;
        fs.writeFileSync(targetPath, buf);
        remappedUrls.set(origUrl, `/uploads/${filename}`);
        count += 1;
      }
    }

    const resolveMediaUrl = (url: unknown): string => {
      if (typeof url !== 'string' || !url) return '';
      if (remappedUrls.has(url)) return remappedUrls.get(url)!;
      if (url.startsWith('/uploads/')) return '';
      return isSafeMediaUrl(url) ? url : '';
    };

    const candidateId =
      typeof rawUser.id === 'string' &&
      rawUser.id.startsWith('usr_') &&
      !db.users.some((u) => u.id === rawUser.id)
        ? rawUser.id.slice(0, 64)
        : `usr_${crypto.randomUUID().slice(0, 12)}`;

    const validUserIds = new Set(db.users.map((u) => u.id));
    const safeFollowing = Array.isArray(rawUser.following)
      ? rawUser.following.filter((id): id is string => typeof id === 'string' && validUserIds.has(id))
      : ['usr_noor_arch', 'usr_tariq_coffee'];

    const restoredUser: StoredUser = {
      id: candidateId,
      username: cleanUsername,
      fullName:
        typeof rawUser.fullName === 'string' && rawUser.fullName.trim().length >= 2
          ? rawUser.fullName.trim().slice(0, 60)
          : cleanUsername,
      contact: cleanContact,
      passwordHash: hashPassword(password),
      bio: typeof rawUser.bio === 'string' ? rawUser.bio.trim().slice(0, 220) : 'عضو في inwhatgrap',
      avatarUrl: resolveMediaUrl(rawUser.avatarUrl),
      role: 'user',
      isVerified: false,
      isSuspended: false,
      followers: [],
      following: safeFollowing,
      savedPosts: [],
      createdAt: typeof rawUser.createdAt === 'number' ? rawUser.createdAt : Date.now(),
    };

    db.users.push(restoredUser);
    addUserToCommunityGroup(restoredUser.id);

    const restoredPosts: StoredPost[] = [];
    if (Array.isArray(backup.posts)) {
      for (const p of backup.posts.slice(0, 60)) {
        if (!p || typeof p !== 'object') continue;
        const postId =
          typeof p.id === 'string' && p.id.startsWith('post_') && !db.posts.some((x) => x.id === p.id)
            ? p.id.slice(0, 64)
            : `post_${crypto.randomUUID().slice(0, 12)}`;
        const mediaType =
          p.mediaType === 'video' || p.mediaType === 'text-card' ? p.mediaType : 'image';
        const mediaUrl = resolveMediaUrl(p.mediaUrl);
        if (mediaType !== 'text-card' && !mediaUrl) continue;
        const restoredPost: StoredPost = {
          id: postId,
          authorId: restoredUser.id,
          kind: p.kind === 'reel' ? 'reel' : 'post',
          mediaUrl,
          mediaType,
          caption: typeof p.caption === 'string' ? p.caption.slice(0, 1000) : '',
          location: typeof p.location === 'string' ? p.location.slice(0, 80) : '',
          bgTheme: typeof p.bgTheme === 'string' ? p.bgTheme.slice(0, 40) : undefined,
          likes: [],
          comments: [],
          createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
        };
        db.posts.unshift(restoredPost);
        restoredPosts.push(restoredPost);
      }
    }

    persist();
    broadcastAll({ type: 'user:created', user: sanitizeUser(restoredUser) });
    for (const post of restoredPosts) {
      broadcastAll({ type: 'post:created', post });
    }

    const token = signToken(restoredUser.id);
    res.status(201).json({ token, user: sanitizeUser(restoredUser, true) });
  });

  // Current user session check
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    res.json({ user: sanitizeUser(me, true) });
  });

  // Safe file upload endpoint (base64 data URI payload validated & stored on disk)
  app.post('/api/upload', requireAuth, (req: AuthedRequest, res) => {
    const { dataUrl } = req.body as { dataUrl?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'الملف غير صالح.' });
      return;
    }
    const match = /^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'صيغة الملف غير مدعومة.' });
      return;
    }
    const mime = match[1].toLowerCase();
    const extMap: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/jpg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
      'video/mp4': '.mp4',
      'video/webm': '.webm',
      'audio/webm': '.webm',
      'audio/ogg': '.ogg',
      'audio/mp4': '.mp4',
      'audio/mpeg': '.mp3',
    };
    const ext = extMap[mime];
    if (!ext) {
      res.status(400).json({ error: 'نوع الملف غير مسموح به.' });
      return;
    }
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length > 16 * 1024 * 1024) {
      res.status(413).json({ error: 'حجم الملف يتجاوز الحد المسموح (16 ميجابايت).' });
      return;
    }
    const filename = `${crypto.randomUUID()}${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'مسار غير صالح.' });
      return;
    }
    fs.writeFileSync(targetPath, buf);
    res.status(201).json({
      url: `/uploads/${filename}`,
      mediaType: mime.startsWith('video/') ? 'video' : mime.startsWith('audio/') ? 'audio' : 'image',
    });
  });

  // Bootstrap initial state for authenticated user
  app.get('/api/bootstrap', requireAuth, (req: AuthedRequest, res) => {
    pruneExpiredStories();
    const me = req.currentUser!;
    const isAdmin = me.role === 'admin';

    const users = db.users.map((u) => sanitizeUser(u, isAdmin || u.id === me.id));
    const posts = [...db.posts].sort((a, b) => b.createdAt - a.createdAt);
    const stories = [...db.stories].sort((a, b) => b.createdAt - a.createdAt);
    const conversations = db.conversations
      .filter((c) => isAdmin || c.memberIds.includes(me.id))
      .sort((a, b) => (b.lastMessageAt || b.updatedAt) - (a.lastMessageAt || a.updatedAt));
    const visibleConvIds = new Set(conversations.map((c) => c.id));
    const messages = db.messages.filter((m) => visibleConvIds.has(m.conversationId));
    const calls = db.calls
      .filter((c) => isAdmin || c.callerId === me.id || c.targetUserIds.includes(me.id))
      .sort((a, b) => b.startedAt - a.startedAt)
      .slice(0, 60);

    res.json({
      me: sanitizeUser(me, true),
      users,
      posts,
      stories,
      conversations,
      messages,
      calls,
      onlineUserIds: getOnlineUserIds(),
    });
  });

  // Update own profile
  app.patch('/api/users/me', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const { fullName, bio, avatarUrl } = req.body as Record<string, string>;
    if (typeof fullName === 'string') {
      const trimmed = fullName.trim();
      if (trimmed.length < 2 || trimmed.length > 60) {
        res.status(400).json({ error: 'الاسم الكامل يجب أن يكون بين 2 و 60 حرفاً.' });
        return;
      }
      me.fullName = trimmed;
    }
    if (typeof bio === 'string') {
      me.bio = bio.trim().slice(0, 220);
    }
    if (typeof avatarUrl === 'string') {
      if (!isSafeMediaUrl(avatarUrl)) {
        res.status(400).json({ error: 'رابط الصورة غير آمن.' });
        return;
      }
      me.avatarUrl = avatarUrl;
    }
    persist();
    broadcastAll({ type: 'user:updated', user: sanitizeUser(me) });
    res.json({ user: sanitizeUser(me, true) });
  });

  // Export personal account backup for the signed-in user
  app.get('/api/users/me/backup', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const myPosts = db.posts.filter((p) => p.authorId === me.id).slice(0, 60);

    const extToMime: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.mp4': 'video/mp4',
      '.webm': 'video/webm',
      '.ogg': 'audio/ogg',
      '.mp3': 'audio/mpeg',
    };
    const embeddedMedia: Record<string, string> = {};
    const urlsToEmbed = [me.avatarUrl, ...myPosts.map((p) => p.mediaUrl)].filter(
      (u): u is string => typeof u === 'string' && u.startsWith('/uploads/')
    );

    for (const url of urlsToEmbed.slice(0, 20)) {
      if (embeddedMedia[url]) continue;
      const safeName = path.basename(url);
      const targetPath = path.resolve(UPLOADS_DIR, safeName);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(targetPath)) continue;
      const stat = fs.statSync(targetPath);
      if (stat.size > 3 * 1024 * 1024) continue;
      const mime = extToMime[path.extname(safeName).toLowerCase()];
      if (!mime) continue;
      const base64 = fs.readFileSync(targetPath).toString('base64');
      embeddedMedia[url] = `data:${mime};base64,${base64}`;
    }

    res.json({
      version: 1,
      kind: 'inwhatgrap-user-backup',
      exportedAt: Date.now(),
      user: {
        id: me.id,
        username: me.username,
        fullName: me.fullName,
        contact: me.contact,
        passwordHash: me.passwordHash,
        bio: me.bio,
        avatarUrl: me.avatarUrl,
        following: me.following,
        savedPosts: me.savedPosts,
        createdAt: me.createdAt,
      },
      posts: myPosts,
      embeddedMedia,
    });
  });

  // Follow / Unfollow user
  app.post('/api/users/:userId/follow', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const target = db.users.find((u) => u.id === req.params.userId);
    if (!target || target.id === me.id) {
      res.status(404).json({ error: 'المستخدم غير موجود.' });
      return;
    }
    const isFollowing = me.following.includes(target.id);
    if (isFollowing) {
      me.following = me.following.filter((id) => id !== target.id);
      target.followers = target.followers.filter((id) => id !== me.id);
    } else {
      me.following.push(target.id);
      if (!target.followers.includes(me.id)) target.followers.push(me.id);
    }
    persist();
    broadcastAll({ type: 'user:updated', user: sanitizeUser(me) });
    broadcastAll({ type: 'user:updated', user: sanitizeUser(target) });
    res.json({ following: !isFollowing });
  });

  // Create Post or Reel
  app.post('/api/posts', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const { kind, mediaUrl, mediaType, caption, location, bgTheme } = req.body as {
      kind?: 'post' | 'reel';
      mediaUrl?: string;
      mediaType?: 'image' | 'video' | 'text-card';
      caption?: string;
      location?: string;
      bgTheme?: string;
    };
    const postKind = kind === 'reel' ? 'reel' : 'post';
    const mType = mediaType === 'video' || mediaType === 'text-card' ? mediaType : 'image';
    const cleanUrl = (mediaUrl || '').trim();
    if (mType !== 'text-card' && (!cleanUrl || !isSafeMediaUrl(cleanUrl))) {
      res.status(400).json({ error: 'يرجى رفع صورة أو فيديو صالح.' });
      return;
    }
    const cleanCaption = (caption || '').trim().slice(0, 1200);
    if (!cleanCaption && mType === 'text-card') {
      res.status(400).json({ error: 'يرجى كتابة محتوى للمنشور.' });
      return;
    }
    const post: StoredPost = {
      id: `${postKind}_${crypto.randomUUID().slice(0, 12)}`,
      authorId: me.id,
      kind: postKind,
      mediaUrl: cleanUrl,
      mediaType: mType,
      caption: cleanCaption,
      location: (location || '').trim().slice(0, 80),
      bgTheme: typeof bgTheme === 'string' ? bgTheme.slice(0, 40) : undefined,
      likes: [],
      comments: [],
      createdAt: Date.now(),
    };
    db.posts.unshift(post);
    persist();
    broadcastAll({ type: 'post:created', post });
    res.status(201).json({ post });
  });

  // Like / Unlike Post
  app.post('/api/posts/:postId/like', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const post = db.posts.find((p) => p.id === req.params.postId);
    if (!post) {
      res.status(404).json({ error: 'المنشور غير موجود.' });
      return;
    }
    if (post.likes.includes(me.id)) {
      post.likes = post.likes.filter((id) => id !== me.id);
    } else {
      post.likes.push(me.id);
    }
    persist();
    broadcastAll({ type: 'post:updated', post });
    res.json({ post });
  });

  // Save / Bookmark Post
  app.post('/api/posts/:postId/save', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const post = db.posts.find((p) => p.id === req.params.postId);
    if (!post) {
      res.status(404).json({ error: 'المنشور غير موجود.' });
      return;
    }
    if (me.savedPosts.includes(post.id)) {
      me.savedPosts = me.savedPosts.filter((id) => id !== post.id);
    } else {
      me.savedPosts.push(post.id);
    }
    persist();
    res.json({ savedPosts: me.savedPosts });
  });

  // Add Comment
  app.post('/api/posts/:postId/comments', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const post = db.posts.find((p) => p.id === req.params.postId);
    if (!post) {
      res.status(404).json({ error: 'المنشور غير موجود.' });
      return;
    }
    const text = String((req.body as { text?: string }).text || '').trim().slice(0, 500);
    if (!text) {
      res.status(400).json({ error: 'التعليق لا يمكن أن يكون فارغاً.' });
      return;
    }
    post.comments.push({
      id: `cmt_${crypto.randomUUID().slice(0, 10)}`,
      authorId: me.id,
      text,
      createdAt: Date.now(),
    });
    persist();
    broadcastAll({ type: 'post:updated', post });
    res.status(201).json({ post });
  });

  // Delete Comment (Author, Post Owner, or Admin)
  app.delete('/api/posts/:postId/comments/:commentId', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const post = db.posts.find((p) => p.id === req.params.postId);
    if (!post) {
      res.status(404).json({ error: 'المنشور غير موجود.' });
      return;
    }
    const comment = post.comments.find((c) => c.id === req.params.commentId);
    if (!comment) {
      res.status(404).json({ error: 'التعليق غير موجود.' });
      return;
    }
    if (me.role !== 'admin' && comment.authorId !== me.id && post.authorId !== me.id) {
      res.status(403).json({ error: 'غير مصرح لك بحذف هذا التعليق.' });
      return;
    }
    post.comments = post.comments.filter((c) => c.id !== comment.id);
    persist();
    broadcastAll({ type: 'post:updated', post });
    res.json({ post });
  });

  // Delete Post or Reel (Author or Admin)
  app.delete('/api/posts/:postId', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const post = db.posts.find((p) => p.id === req.params.postId);
    if (!post) {
      res.status(404).json({ error: 'المنشور غير موجود.' });
      return;
    }
    if (me.role !== 'admin' && post.authorId !== me.id) {
      res.status(403).json({ error: 'لا تملك صلاحية حذف هذا المنشور.' });
      return;
    }
    db.posts = db.posts.filter((p) => p.id !== post.id);
    persist();
    broadcastAll({ type: 'post:deleted', postId: post.id });
    res.json({ ok: true });
  });

  // Create Story
  app.post('/api/stories', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const { mediaUrl, mediaType, textOverlay, bgTheme } = req.body as {
      mediaUrl?: string;
      mediaType?: 'image' | 'video' | 'text';
      textOverlay?: string;
      bgTheme?: string;
    };
    const mType = mediaType === 'video' || mediaType === 'text' ? mediaType : 'image';
    const cleanUrl = (mediaUrl || '').trim();
    if (mType !== 'text' && (!cleanUrl || !isSafeMediaUrl(cleanUrl))) {
      res.status(400).json({ error: 'ملف القصة غير صالح.' });
      return;
    }
    const cleanText = (textOverlay || '').trim().slice(0, 200);
    if (mType === 'text' && !cleanText) {
      res.status(400).json({ error: 'يرجى كتابة نص للقصة.' });
      return;
    }
    const now = Date.now();
    const story: StoredStory = {
      id: `story_${crypto.randomUUID().slice(0, 12)}`,
      authorId: me.id,
      mediaUrl: cleanUrl,
      mediaType: mType,
      textOverlay: cleanText,
      bgTheme: typeof bgTheme === 'string' ? bgTheme.slice(0, 40) : 'emerald-coral',
      viewers: [me.id],
      createdAt: now,
      expiresAt: now + 24 * 3600 * 1000,
    };
    db.stories.unshift(story);
    persist();
    broadcastAll({ type: 'story:created', story });
    res.status(201).json({ story });
  });

  // View Story
  app.post('/api/stories/:storyId/view', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const story = db.stories.find((s) => s.id === req.params.storyId);
    if (!story) {
      res.status(404).json({ error: 'القصة غير موجودة.' });
      return;
    }
    if (!story.viewers.includes(me.id)) {
      story.viewers.push(me.id);
      persist();
      broadcastAll({ type: 'story:updated', story });
    }
    res.json({ story });
  });

  // Delete Story (Author or Admin)
  app.delete('/api/stories/:storyId', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const story = db.stories.find((s) => s.id === req.params.storyId);
    if (!story) {
      res.status(404).json({ error: 'القصة غير موجودة.' });
      return;
    }
    if (me.role !== 'admin' && story.authorId !== me.id) {
      res.status(403).json({ error: 'لا تملك صلاحية حذف هذه القصة.' });
      return;
    }
    db.stories = db.stories.filter((s) => s.id !== story.id);
    persist();
    broadcastAll({ type: 'story:deleted', storyId: story.id });
    res.json({ ok: true });
  });

  // Create or get Direct Chat
  app.post('/api/conversations/direct', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const { targetUserId } = req.body as { targetUserId?: string };
    const target = db.users.find((u) => u.id === targetUserId);
    if (!target || target.id === me.id) {
      res.status(404).json({ error: 'المستخدم غير موجود.' });
      return;
    }
    const existing = db.conversations.find(
      (c) =>
        c.type === 'direct' &&
        c.memberIds.length === 2 &&
        c.memberIds.includes(me.id) &&
        c.memberIds.includes(target.id)
    );
    if (existing) {
      res.json({ conversation: existing });
      return;
    }
    const now = Date.now();
    const conv: StoredConversation = {
      id: `conv_${crypto.randomUUID().slice(0, 12)}`,
      type: 'direct',
      name: '',
      avatarUrl: '',
      creatorId: me.id,
      adminIds: [me.id, target.id],
      memberIds: [me.id, target.id],
      createdAt: now,
      updatedAt: now,
    };
    db.conversations.unshift(conv);
    persist();
    broadcastToUsers(conv.memberIds, { type: 'conversation:created', conversation: conv });
    res.status(201).json({ conversation: conv });
  });

  // Create Group Chat (WhatsApp-style Group)
  app.post('/api/conversations/group', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const { name, description, avatarUrl, memberIds } = req.body as {
      name?: string;
      description?: string;
      avatarUrl?: string;
      memberIds?: string[];
    };
    const cleanName = (name || '').trim().slice(0, 60);
    if (cleanName.length < 2) {
      res.status(400).json({ error: 'يرجى إدخال اسم القروب (حرفين على الأقل).' });
      return;
    }
    if (avatarUrl && !isSafeMediaUrl(avatarUrl)) {
      res.status(400).json({ error: 'رابط صورة القروب غير صالح.' });
      return;
    }
    const validUserIds = new Set(db.users.map((u) => u.id));
    const uniqueMembers = Array.from(
      new Set([me.id, ...(Array.isArray(memberIds) ? memberIds.filter((id) => validUserIds.has(id)) : [])])
    );
    const now = Date.now();
    const conv: StoredConversation = {
      id: `grp_${crypto.randomUUID().slice(0, 12)}`,
      type: 'group',
      name: cleanName,
      description: (description || '').trim().slice(0, 200),
      avatarUrl: avatarUrl || '',
      creatorId: me.id,
      adminIds: [me.id],
      memberIds: uniqueMembers,
      createdAt: now,
      updatedAt: now,
      lastMessagePreview: `تم إنشاء قروب "${cleanName}"`,
      lastMessageAt: now,
    };
    db.conversations.unshift(conv);
    const sysMsg: StoredMessage = {
      id: `msg_${crypto.randomUUID().slice(0, 12)}`,
      conversationId: conv.id,
      senderId: me.id,
      kind: 'text',
      text: `أنشأ ${me.fullName} هذا القروب`,
      readBy: [me.id],
      createdAt: now,
    };
    db.messages.push(sysMsg);
    persist();
    broadcastToUsers(conv.memberIds, { type: 'conversation:created', conversation: conv });
    broadcastToUsers(conv.memberIds, { type: 'message:created', message: sysMsg });
    res.status(201).json({ conversation: conv });
  });

  // Update Group (Add/Remove members, rename) - Group Admin or App Admin
  app.patch('/api/conversations/:convId', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const conv = db.conversations.find((c) => c.id === req.params.convId);
    if (!conv || conv.type !== 'group') {
      res.status(404).json({ error: 'القروب غير موجود.' });
      return;
    }
    const isGroupAdmin = conv.adminIds.includes(me.id);
    if (me.role !== 'admin' && !isGroupAdmin) {
      res.status(403).json({ error: 'صلاحية تعديل القروب محصورة بمشرف القروب أو إدارة التطبيق.' });
      return;
    }
    const { name, description, addMemberId, removeMemberId } = req.body as {
      name?: string;
      description?: string;
      addMemberId?: string;
      removeMemberId?: string;
    };
    if (typeof name === 'string' && name.trim().length >= 2) {
      conv.name = name.trim().slice(0, 60);
    }
    if (typeof description === 'string') {
      conv.description = description.trim().slice(0, 200);
    }
    if (addMemberId && db.users.some((u) => u.id === addMemberId) && !conv.memberIds.includes(addMemberId)) {
      conv.memberIds.push(addMemberId);
    }
    if (removeMemberId && conv.memberIds.includes(removeMemberId)) {
      conv.memberIds = conv.memberIds.filter((id) => id !== removeMemberId);
      conv.adminIds = conv.adminIds.filter((id) => id !== removeMemberId);
    }
    conv.updatedAt = Date.now();
    persist();
    broadcastAll({ type: 'conversation:updated', conversation: conv });
    res.json({ conversation: conv });
  });

  // Leave Group
  app.post('/api/conversations/:convId/leave', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const conv = db.conversations.find((c) => c.id === req.params.convId);
    if (!conv || conv.type !== 'group') {
      res.status(404).json({ error: 'القروب غير موجود.' });
      return;
    }
    conv.memberIds = conv.memberIds.filter((id) => id !== me.id);
    conv.adminIds = conv.adminIds.filter((id) => id !== me.id);
    conv.updatedAt = Date.now();
    persist();
    broadcastAll({ type: 'conversation:updated', conversation: conv });
    res.json({ ok: true });
  });

  // Send Message (Text, Media, Voice Note, or Shared Post/Reel)
  app.post('/api/conversations/:convId/messages', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const conv = db.conversations.find((c) => c.id === req.params.convId);
    if (!conv) {
      res.status(404).json({ error: 'المحادثة غير موجودة.' });
      return;
    }
    if (me.role !== 'admin' && !conv.memberIds.includes(me.id)) {
      res.status(403).json({ error: 'لست عضواً في هذه المحادثة.' });
      return;
    }
    const { kind, text, mediaUrl, sharedPostId } = req.body as {
      kind?: StoredMessage['kind'];
      text?: string;
      mediaUrl?: string;
      sharedPostId?: string;
    };
    const msgKind: StoredMessage['kind'] =
      kind === 'image' || kind === 'video' || kind === 'audio' || kind === 'shared_post'
        ? kind
        : 'text';
    const cleanText = (text || '').trim().slice(0, 2000);
    const cleanUrl = (mediaUrl || '').trim();
    if ((msgKind === 'image' || msgKind === 'video' || msgKind === 'audio') && !isSafeMediaUrl(cleanUrl)) {
      res.status(400).json({ error: 'رابط الوسائط غير صالح.' });
      return;
    }
    if (msgKind === 'text' && !cleanText) {
      res.status(400).json({ error: 'الرسالة فارغة.' });
      return;
    }

    const now = Date.now();
    const message: StoredMessage = {
      id: `msg_${crypto.randomUUID().slice(0, 12)}`,
      conversationId: conv.id,
      senderId: me.id,
      kind: msgKind,
      text: cleanText,
      mediaUrl: cleanUrl || undefined,
      sharedPostId: sharedPostId || undefined,
      readBy: [me.id],
      createdAt: now,
    };
    db.messages.push(message);
    conv.lastMessageAt = now;
    conv.updatedAt = now;
    conv.lastMessagePreview =
      msgKind === 'audio'
        ? 'رسالة صوتية'
        : msgKind === 'image'
          ? 'صورة'
          : msgKind === 'video'
            ? 'فيديو'
            : msgKind === 'shared_post'
              ? 'مشاركة منشور'
              : cleanText.slice(0, 80);
    persist();

    const adminIds = db.users.filter((u) => u.role === 'admin').map((u) => u.id);
    broadcastToUsers([...conv.memberIds, ...adminIds], { type: 'message:created', message });
    broadcastToUsers([...conv.memberIds, ...adminIds], { type: 'conversation:updated', conversation: conv });
    res.status(201).json({ message });
  });

  // Mark messages read
  app.post('/api/conversations/:convId/read', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const conv = db.conversations.find((c) => c.id === req.params.convId);
    if (!conv) {
      res.status(404).json({ error: 'المحادثة غير موجودة.' });
      return;
    }
    if (me.role !== 'admin' && !conv.memberIds.includes(me.id)) {
      res.status(403).json({ error: 'غير مصرح لك بالوصول إلى هذه المحادثة.' });
      return;
    }
    let changed = false;
    for (const m of db.messages) {
      if (m.conversationId === conv.id && !m.readBy.includes(me.id)) {
        m.readBy.push(me.id);
        changed = true;
      }
    }
    if (changed) {
      persist();
      broadcastToUsers(conv.memberIds, {
        type: 'messages:read',
        conversationId: conv.id,
        userId: me.id,
      });
    }
    res.json({ ok: true });
  });

  // Delete Message (Sender or Admin)
  app.delete('/api/messages/:msgId', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const msg = db.messages.find((m) => m.id === req.params.msgId);
    if (!msg) {
      res.status(404).json({ error: 'الرسالة غير موجودة.' });
      return;
    }
    if (me.role !== 'admin' && msg.senderId !== me.id) {
      res.status(403).json({ error: 'غير مصرح لك بحذف هذه الرسالة.' });
      return;
    }
    db.messages = db.messages.filter((m) => m.id !== msg.id);
    persist();
    broadcastAll({ type: 'message:deleted', messageId: msg.id, conversationId: msg.conversationId });
    res.json({ ok: true });
  });

  // ================== ADMIN DOMINION ROUTES (الهيمنة التامة للمدير) ==================

  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req: AuthedRequest, res) => {
    pruneExpiredStories();
    res.json({
      stats: {
        totalUsers: db.users.length,
        activeUsers: db.users.filter((u) => !u.isSuspended).length,
        suspendedUsers: db.users.filter((u) => u.isSuspended).length,
        totalPosts: db.posts.filter((p) => p.kind === 'post').length,
        totalReels: db.posts.filter((p) => p.kind === 'reel').length,
        totalStories: db.stories.length,
        totalGroups: db.conversations.filter((c) => c.type === 'group').length,
        totalDirectChats: db.conversations.filter((c) => c.type === 'direct').length,
        totalCalls: db.calls.length,
      },
      users: db.users.map((u) => sanitizeUser(u, true)),
      conversations: db.conversations,
    });
  });

  // Admin: Update User (suspend, verify, change role, rename)
  app.patch('/api/admin/users/:userId', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const target = db.users.find((u) => u.id === req.params.userId);
    if (!target) {
      res.status(404).json({ error: 'الحساب غير موجود.' });
      return;
    }
    const { isSuspended, isVerified, role, fullName, bio } = req.body as {
      isSuspended?: boolean;
      isVerified?: boolean;
      role?: 'admin' | 'user';
      fullName?: string;
      bio?: string;
    };
    if (typeof isSuspended === 'boolean') {
      if (target.id === me.id && isSuspended) {
        res.status(400).json({ error: 'لا يمكنك تجميد حسابك الحالي.' });
        return;
      }
      target.isSuspended = isSuspended;
      if (isSuspended) {
        disconnectUserSockets(target.id, 'تم إيقاف الحساب من قبل إدارة التطبيق.');
      }
    }
    if (typeof isVerified === 'boolean') {
      target.isVerified = isVerified;
    }
    if (role === 'admin' && target.id !== me.id) {
      res.status(400).json({ error: 'الحساب الرسمي وحيد ولا يمكن منح صلاحيته لحساب آخر.' });
      return;
    }
    if (typeof fullName === 'string' && fullName.trim().length >= 2) {
      target.fullName = fullName.trim().slice(0, 60);
    }
    if (typeof bio === 'string') {
      target.bio = bio.trim().slice(0, 220);
    }
    persist();
    broadcastAll({ type: 'user:updated', user: sanitizeUser(target) });
    res.json({ user: sanitizeUser(target, true) });
  });

  // Admin: Delete User Account Completely
  app.delete('/api/admin/users/:userId', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const targetId = req.params.userId;
    if (targetId === me.id) {
      res.status(400).json({ error: 'لا يمكنك حذف الحساب الرسمي الحالي.' });
      return;
    }
    const target = db.users.find((u) => u.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'الحساب غير موجود.' });
      return;
    }
    // Remove user and cascade cleanly
    db.users = db.users.filter((u) => u.id !== targetId);
    for (const u of db.users) {
      u.followers = u.followers.filter((id) => id !== targetId);
      u.following = u.following.filter((id) => id !== targetId);
    }
    const deletedPostIds = db.posts.filter((p) => p.authorId === targetId).map((p) => p.id);
    db.posts = db.posts.filter((p) => p.authorId !== targetId);
    for (const p of db.posts) {
      p.likes = p.likes.filter((id) => id !== targetId);
      p.comments = p.comments.filter((c) => c.authorId !== targetId);
    }
    const deletedStoryIds = db.stories.filter((s) => s.authorId === targetId).map((s) => s.id);
    db.stories = db.stories.filter((s) => s.authorId !== targetId);
    const removedConvs: string[] = [];
    db.conversations = db.conversations.filter((c) => {
      if (c.type === 'direct' && c.memberIds.includes(targetId)) {
        removedConvs.push(c.id);
        return false;
      }
      c.memberIds = c.memberIds.filter((id) => id !== targetId);
      c.adminIds = c.adminIds.filter((id) => id !== targetId);
      return true;
    });
    db.messages = db.messages.filter((m) => m.senderId !== targetId && !removedConvs.includes(m.conversationId));
    persist();

    disconnectUserSockets(targetId, 'تم حذف حسابك نهائياً من قبل إدارة التطبيق.');
    broadcastAll({
      type: 'user:deleted',
      userId: targetId,
      deletedPostIds,
      deletedStoryIds,
      removedConvs,
    });
    res.json({ ok: true });
  });

  // Admin: Delete Any Conversation / Group
  app.delete('/api/admin/conversations/:convId', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const conv = db.conversations.find((c) => c.id === req.params.convId);
    if (!conv) {
      res.status(404).json({ error: 'المحادثة غير موجودة.' });
      return;
    }
    db.conversations = db.conversations.filter((c) => c.id !== conv.id);
    db.messages = db.messages.filter((m) => m.conversationId !== conv.id);
    persist();
    broadcastAll({ type: 'conversation:deleted', conversationId: conv.id });
    res.json({ ok: true });
  });

  // Admin: Export full snapshot backup
  app.get('/api/admin/backup', requireAuth, requireAdmin, (_req: AuthedRequest, res) => {
    pruneExpiredStories();
    res.json({
      version: 1,
      app: 'inwhatgrap',
      exportedAt: Date.now(),
      data: {
        users: db.users,
        posts: db.posts,
        stories: db.stories,
        conversations: db.conversations,
        messages: db.messages,
        calls: db.calls,
      },
    });
  });

  // Admin: Restore snapshot backup (preserves current sole official account)
  app.post('/api/admin/restore', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const body = req.body as { data?: Partial<DatabaseSchema> };
    const incoming = body?.data;
    if (
      !incoming ||
      !Array.isArray(incoming.users) ||
      !Array.isArray(incoming.posts) ||
      !Array.isArray(incoming.stories) ||
      !Array.isArray(incoming.conversations) ||
      !Array.isArray(incoming.messages)
    ) {
      res.status(400).json({ error: 'ملف النسخة الاحتياطية غير صالح أو غير مكتمل.' });
      return;
    }

    const restoredUsers: StoredUser[] = [];
    for (const raw of incoming.users) {
      if (!raw || typeof raw.id !== 'string' || typeof raw.username !== 'string') continue;
      if (raw.id === me.id || raw.contact?.toLowerCase() === getConfiguredAdminEmail()) continue;
      restoredUsers.push({
        id: raw.id.slice(0, 64),
        username: normalizeUsername(raw.username) || `user_${restoredUsers.length + 1}`,
        fullName: typeof raw.fullName === 'string' ? raw.fullName.slice(0, 60) : raw.username,
        contact: typeof raw.contact === 'string' ? raw.contact.slice(0, 120) : '',
        passwordHash: typeof raw.passwordHash === 'string' ? raw.passwordHash : null,
        bio: typeof raw.bio === 'string' ? raw.bio.slice(0, 220) : '',
        avatarUrl: typeof raw.avatarUrl === 'string' && isSafeMediaUrl(raw.avatarUrl) ? raw.avatarUrl : '',
        role: 'user',
        isVerified: Boolean(raw.isVerified),
        isSuspended: Boolean(raw.isSuspended),
        followers: Array.isArray(raw.followers) ? raw.followers.filter((x) => typeof x === 'string') : [],
        following: Array.isArray(raw.following) ? raw.following.filter((x) => typeof x === 'string') : [],
        savedPosts: Array.isArray(raw.savedPosts) ? raw.savedPosts.filter((x) => typeof x === 'string') : [],
        createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
        isShowcase: Boolean(raw.isShowcase),
      });
    }

    db.users = [me, ...restoredUsers];
    db.posts = incoming.posts.filter(
      (p) => p && typeof p.id === 'string' && typeof p.authorId === 'string' && isSafeMediaUrl(p.mediaUrl || '')
    );
    db.stories = incoming.stories.filter(
      (s) => s && typeof s.id === 'string' && typeof s.authorId === 'string' && isSafeMediaUrl(s.mediaUrl || '')
    );
    db.conversations = incoming.conversations.filter((c) => c && typeof c.id === 'string');
    db.messages = incoming.messages.filter((m) => m && typeof m.id === 'string' && typeof m.conversationId === 'string');
    db.calls = Array.isArray(incoming.calls)
      ? incoming.calls.filter((c) => c && typeof c.id === 'string')
      : [];

    addUserToCommunityGroup(me.id);
    persist();
    res.json({
      ok: true,
      counts: {
        users: db.users.length,
        posts: db.posts.length,
        conversations: db.conversations.length,
      },
    });
  });

  // ================== WEBSOCKET REAL-TIME + WEBRTC SIGNALING ==================

  const wss = new WebSocketServer({ noServer: true });

  wss.on('connection', (ws: WebSocket) => {
    let authedUserId: string | null = null;

    ws.on('message', (raw) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      if (data.type === 'auth') {
        const token = typeof data.token === 'string' ? data.token : '';
        const uid = verifyToken(token);
        if (!uid) {
          ws.send(JSON.stringify({ type: 'auth:error' }));
          ws.close();
          return;
        }
        const user = db.users.find((u) => u.id === uid && !u.isSuspended);
        if (!user) {
          ws.send(JSON.stringify({ type: 'auth:error' }));
          ws.close();
          return;
        }
        authedUserId = uid;
        if (!userSockets.has(uid)) {
          userSockets.set(uid, new Set());
        }
        userSockets.get(uid)!.add(ws);
        ws.send(JSON.stringify({ type: 'auth:ok', onlineUserIds: getOnlineUserIds() }));
        broadcastAll({ type: 'presence:update', onlineUserIds: getOnlineUserIds() });
        return;
      }

      if (!authedUserId) return;

      // Typing indicator
      if (data.type === 'typing' && typeof data.conversationId === 'string') {
        const conv = db.conversations.find((c) => c.id === data.conversationId);
        if (conv && conv.memberIds.includes(authedUserId)) {
          broadcastToUsers(
            conv.memberIds.filter((id) => id !== authedUserId),
            {
              type: 'typing',
              conversationId: conv.id,
              userId: authedUserId,
              isTyping: Boolean(data.isTyping),
            }
          );
        }
        return;
      }

      // Free Audio / Video Call Start
      if (data.type === 'call:start' && typeof data.conversationId === 'string') {
        const conv = db.conversations.find((c) => c.id === data.conversationId);
        if (!conv || !conv.memberIds.includes(authedUserId)) return;
        const callType = data.callType === 'video' ? 'video' : 'audio';
        const targetUserIds = conv.memberIds.filter((id) => id !== authedUserId);
        const callRecord: StoredCall = {
          id: `call_${crypto.randomUUID().slice(0, 12)}`,
          conversationId: conv.id,
          callerId: authedUserId,
          targetUserIds,
          callType,
          isGroup: conv.type === 'group',
          status: 'ringing',
          startedAt: Date.now(),
        };
        db.calls.unshift(callRecord);
        persist();
        sendToUser(authedUserId, { type: 'call:created', call: callRecord });
        broadcastToUsers(targetUserIds, { type: 'call:incoming', call: callRecord });
        return;
      }

      // Accept Call
      if (data.type === 'call:accept' && typeof data.callId === 'string') {
        const callRecord = db.calls.find((c) => c.id === data.callId);
        if (!callRecord) return;
        callRecord.status = 'active';
        callRecord.answeredAt = callRecord.answeredAt || Date.now();
        persist();
        broadcastToUsers([callRecord.callerId, ...callRecord.targetUserIds], {
          type: 'call:accepted',
          call: callRecord,
          accepterId: authedUserId,
        });
        return;
      }

      // Reject Call
      if (data.type === 'call:reject' && typeof data.callId === 'string') {
        const callRecord = db.calls.find((c) => c.id === data.callId);
        if (!callRecord) return;
        if (!callRecord.isGroup) {
          callRecord.status = 'declined';
          callRecord.endedAt = Date.now();
          persist();
          broadcastToUsers([callRecord.callerId, ...callRecord.targetUserIds], {
            type: 'call:rejected',
            call: callRecord,
            rejectorId: authedUserId,
          });
        }
        return;
      }

      // Hangup Call
      if (data.type === 'call:hangup' && typeof data.callId === 'string') {
        const callRecord = db.calls.find((c) => c.id === data.callId);
        if (!callRecord || callRecord.status === 'ended') return;
        const now = Date.now();
        callRecord.status = callRecord.answeredAt ? 'ended' : 'missed';
        callRecord.endedAt = now;
        callRecord.durationSec = callRecord.answeredAt
          ? Math.max(1, Math.round((now - callRecord.answeredAt) / 1000))
          : 0;
        persist();
        broadcastToUsers([callRecord.callerId, ...callRecord.targetUserIds], {
          type: 'call:ended',
          call: callRecord,
          endedBy: authedUserId,
        });
        return;
      }

      // WebRTC Offer / Answer / ICE Candidate Relay
      if (
        data.type === 'call:signal' &&
        typeof data.targetUserId === 'string' &&
        typeof data.callId === 'string'
      ) {
        sendToUser(data.targetUserId, {
          type: 'call:signal',
          callId: data.callId,
          fromUserId: authedUserId,
          signal: data.signal,
        });
      }
    });

    ws.on('close', () => {
      if (!authedUserId) return;
      const set = userSockets.get(authedUserId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          userSockets.delete(authedUserId);
        }
      }
      broadcastAll({ type: 'presence:update', onlineUserIds: getOnlineUserIds() });
    });
  });

  // Frontend Vite / Static serving
  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(distDir, 'index.html'));
  const viteHmrEnabled = !isProd && process.env.DISABLE_HMR !== 'true';

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: viteHmrEnabled,
        ws: { server },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
      return;
    }
    if (isProd) {
      socket.destroy();
    }
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`inwhatgrap server running on http://0.0.0.0:${PORT}`);
  });

  const gracefulFlush = () => {
    try {
      persist();
    } catch {
      // ignore flush error during shutdown
    }
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', gracefulFlush);
  process.on('SIGINT', gracefulFlush);
}

startServer().catch((err) => {
  console.error('Fatal server error:', err);
  process.exit(1);
});
