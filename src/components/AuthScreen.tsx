import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Mail, Moon, PhoneCall, Shield, Sun, User as UserIcon } from 'lucide-react';
import type { AuthStatusResponse, User } from '../types';
import { apiRequest } from '../utils/api';

interface AuthScreenProps {
  darkMode: boolean;
  onToggleDark: () => void;
  onAuthenticated: (token: string, user: User) => void;
}

type AuthMode = 'login' | 'register' | 'admin';

export const AuthScreen: React.FC<AuthScreenProps> = ({
  darkMode,
  onToggleDark,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<AuthMode>('register');
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);

  // Form fields
  const [identifier, setIdentifier] = useState('');
  const [contact, setContact] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<AuthStatusResponse>('/api/auth/status')
      .then((res) => setStatus(res))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier, password }),
        });
        onAuthenticated(res.token, res.user);
      } else if (mode === 'register') {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ contact, fullName, username, password }),
        });
        onAuthenticated(res.token, res.user);
      } else if (mode === 'admin') {
        if (status?.hasEnvPasscode) {
          const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ adminPasscode }),
          });
          onAuthenticated(res.token, res.user);
        } else {
          const res = await apiRequest<{ token: string; user: User }>('/api/auth/claim-admin', {
            method: 'POST',
            body: JSON.stringify({ contact, fullName, username, password }),
          });
          onAuthenticated(res.token, res.user);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إتمام العملية.');
    } finally {
      setLoading(false);
    }
  };

  const showAdminTab = Boolean(status?.adminNeedsClaim || status?.hasEnvPasscode);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 flex flex-col">
      {/* Top minimal bar */}
      <header className="w-full max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/src/assets/images/inwhatgrap_logo_1795889559037.jpg"
            alt="شعار inwhatgrap"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-xl object-cover shadow-sm"
          />
          <span className="text-xl font-bold tracking-tight font-['Plus_Jakarta_Sans']">
            inwhatgrap
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleDark}
          className="min-h-[40px] min-w-[40px] px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-colors"
          aria-label="تبديل المظهر"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Main Instagram-style split */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Merged Cover Showcase */}
        <section className="lg:col-span-7 flex flex-col gap-6">
          <div className="relative rounded-3xl overflow-hidden border border-slate-200 dark:border-zinc-800 bg-zinc-900 aspect-[16/9] shadow-sm">
            <img
              src="/src/assets/images/inwhatgrap_cover_1795889559236.jpg"
              alt="غلاف inwhatgrap المدمج بين انستغرام وواتساب"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex flex-col justify-end p-6 sm:p-8">
              <h1 className="text-2xl sm:text-4xl font-bold text-white leading-tight [text-wrap:balance]">
                عالم انستغرام وواتساب في مكان واحد
              </h1>
              <p className="mt-2 text-sm sm:text-base text-zinc-200 max-w-xl leading-relaxed">
                انشر القصص والريلز والمنشورات، وتواصل فوراً في دردشات خاصة وقروبات مع مكالمات صوت وفيديو مجانية.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 text-sm">
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
              <p className="font-semibold text-slate-900 dark:text-white">منشورات وقصص وريلز</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                تغذية بصرية، تفاعل مباشر، ومشاركة فورية في المحادثات.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
              <p className="font-semibold text-slate-900 dark:text-white">دردشة وقروبات حية</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                رسائل فورية، تسجيلات صوتية، وإنشاء مجموعات بمرونة كاملة.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
              <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <PhoneCall className="w-4 h-4 text-emerald-500" />
                <span>اتصالات مجانية</span>
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                مكالمات صوتية ومرئية فردية وجماعية بدون أي رسوم.
              </p>
            </div>
          </div>
        </section>

        {/* Auth Form Card */}
        <section className="lg:col-span-5">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col items-center text-center mb-6">
              <img
                src="/src/assets/images/inwhatgrap_logo_1795889559037.jpg"
                alt="inwhatgrap"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover mb-3 shadow-sm"
              />
              <h2 className="text-2xl font-bold tracking-tight font-['Plus_Jakarta_Sans']">
                inwhatgrap
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                {mode === 'register'
                  ? 'أنشئ حسابك كما في انستغرام وابدأ التواصل فوراً'
                  : mode === 'admin'
                    ? 'إعداد ودخول المدير العام للهيمنة الكاملة'
                    : 'سجّل الدخول للوصول إلى حسابك ومحادثاتك'}
              </p>
            </div>

            {/* Mode Segmented Tabs */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-zinc-800 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                حساب جديد
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                تسجيل الدخول
              </button>
              {showAdminTab && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('admin');
                    setError(null);
                  }}
                  className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap flex items-center justify-center gap-1 ${
                    mode === 'admin'
                      ? 'bg-white dark:bg-zinc-900 text-rose-600 dark:text-rose-400 shadow-sm'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>المدير</span>
                </button>
              )}
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'login' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
                      اسم المستخدم، البريد أو الهاتف
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="username أو البريد الإلكتروني"
                        className="w-full h-11 pr-10 pl-3 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
                      كلمة المرور
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-11 pr-10 pl-10 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass(!showPass)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label="إظهار كلمة المرور"
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {(mode === 'register' || (mode === 'admin' && !status?.hasEnvPasscode)) && (
                <>
                  {mode === 'admin' && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                      الإعداد الأولي للمدير: الحساب الذي تنشئه هنا سيحصل على الهيمنة الكاملة (حذف الحسابات، المنشورات، الريلز، والقروبات) وسيتم إغلاق هذا الخيار تلقائياً بعد الإنشاء.
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
                      رقم الهاتف أو البريد الإلكتروني
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required={mode === 'register'}
                        value={contact}
                        onChange={(e) => setContact(e.target.value)}
                        placeholder="name@example.com أو +966..."
                        className="w-full h-11 pr-10 pl-3 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
                      الاسم الكامل
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="مثال: أحمد العتيبي"
                      className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
                      اسم المستخدم (بالإنجليزية)
                    </label>
                    <div className="relative" dir="ltr">
                      <span className="text-slate-400 text-sm absolute left-3.5 top-1/2 -translate-y-1/2">@</span>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ''))}
                        placeholder="ahmed.dev"
                        className="w-full h-11 pl-8 pr-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
                      كلمة المرور (6 أحرف فأكثر)
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-11 pr-10 pl-10 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass(!showPass)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label="إظهار كلمة المرور"
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {mode === 'admin' && status?.hasEnvPasscode && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
                    رمز دخول المدير (ADMIN_PASSCODE)
                  </label>
                  <div className="relative">
                    <Shield className="w-4 h-4 text-rose-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      value={adminPasscode}
                      onChange={(e) => setAdminPasscode(e.target.value)}
                      placeholder="أدخل رمز المدير السري"
                      className="w-full h-11 pr-10 pl-10 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className={`w-full h-11 rounded-xl font-semibold text-sm text-white transition-all flex items-center justify-center gap-2 ${
                  mode === 'admin'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                } disabled:opacity-60`}
              >
                {loading
                  ? 'جاري المعالجة...'
                  : mode === 'register'
                    ? 'إنشاء الحساب والدخول'
                    : mode === 'admin'
                      ? 'تفعيل ودخول المدير العام'
                      : 'تسجيل الدخول'}
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
};
