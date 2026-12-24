import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from './BrandMark';

interface AuthPagesProps {
  mode: 'login' | 'register';
  onSwitchMode: (mode: 'login' | 'register') => void;
  onSuccess: () => void;
  onNavigateHome: () => void;
}

export function AuthPages({
  mode,
  onSwitchMode,
  onSuccess,
  onNavigateHome,
}: AuthPagesProps) {
  const { signInWithGoogle, loginWithEmail, registerWithEmail } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleGoogleAuth = async () => {
    setErrorMessage('');
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle();
      onSuccess();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Google sign-in failed.');
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanEmail = email.trim();
    const cleanName = name.trim();

    if (mode === 'register' && cleanName.length < 2) {
      setErrorMessage('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await registerWithEmail(cleanName, cleanEmail, password);
      } else {
        await loginWithEmail(cleanEmail, password);
      }
      onSuccess();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] flex flex-col">
      <header className="border-b border-[#0F2E22]/10 bg-[#FAF7F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onNavigateHome}
            className="cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F2E22] rounded-md"
            aria-label="Return to Kasuwanci Link Home"
          >
            <BrandMark />
          </button>

          <button
            type="button"
            onClick={onNavigateHome}
            className="min-h-10 inline-flex items-center gap-1.5 text-sm font-medium text-[#0F2E22] hover:text-[#8A631D] cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Website
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-16">
        <div className="w-full max-w-md rounded-2xl bg-white border border-[#0F2E22]/12 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#8A631D] uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            Business Owner Portal
          </div>

          <h1 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#0F2E22]">
            {mode === 'login' ? 'Sign in to Your Store' : 'Create Your Business Account'}
          </h1>
          <p className="mt-1.5 text-sm text-[#475950] leading-relaxed">
            {mode === 'login'
              ? 'Manage your storefront profile, products, Naira pricing, and incoming customer orders.'
              : 'Create your business account and set up products immediately. New storefronts start in Pending Review before appearing publicly on the marketplace.'}
          </p>

          {/* Mode Tabs */}
          <div className="mt-6 grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EDE6D6]">
            <button
              type="button"
              onClick={() => {
                setErrorMessage('');
                onSwitchMode('login');
              }}
              className={`min-h-10 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#0F2E22] text-[#FAF7F0]'
                  : 'text-[#354B41] hover:text-[#0F2E22]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setErrorMessage('');
                onSwitchMode('register');
              }}
              className={`min-h-10 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#0F2E22] text-[#FAF7F0]'
                  : 'text-[#354B41] hover:text-[#0F2E22]'
              }`}
            >
              Register
            </button>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 p-3.5 rounded-lg bg-[#FDF2F0] border border-[#9E3B2B]/30 text-sm text-[#7A271A] leading-relaxed"
            >
              {errorMessage}
            </div>
          )}

          {/* Primary Google Sign-In */}
          <button
            type="button"
            onClick={handleGoogleAuth}
            disabled={googleSubmitting || submitting}
            className="mt-5 min-h-12 w-full inline-flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] hover:bg-[#EDE6D6] border border-[#0F2E22]/20 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            {googleSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            Continue with Google
          </button>

          <div className="my-5 flex items-center gap-3 text-xs text-[#6B7A72]">
            <span className="h-px flex-1 bg-[#0F2E22]/12" />
            <span>or use email and password</span>
            <span className="h-px flex-1 bg-[#0F2E22]/12" />
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-semibold text-[#0F2E22] mb-1.5"
                >
                  Full Name *
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ibrahim Musa"
                  className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-[#0F2E22] mb-1.5"
              >
                Email Address *
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@yourbusiness.com"
                className="w-full min-h-11 px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-[#0F2E22] mb-1.5"
              >
                Password *
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full min-h-11 pl-3.5 pr-11 py-2.5 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center text-[#5E6E66] hover:text-[#0F2E22] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || googleSubmitting}
              className="min-h-12 w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'login' ? 'Sign In to Dashboard' : 'Create Owner Account'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
