import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HardHat } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@demo.com');
  const [password, setPassword] = useState('demo123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const doLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Sign in failed. Verify credentials & API connection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left Brand Panel */}
      <div className="bg-[#141D2B] text-white p-8 sm:p-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 mb-10">
            <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center">
              <HardHat className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="font-bold text-lg">Techvant Infra Pvt. Ltd.</div>
              <div className="text-xs text-slate-400">Construction & Infrastructure Enterprise Resource Planning</div>
            </div>
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold leading-tight max-w-lg">
            One platform for projects, procurement, billing and site operations.
          </h1>

          <div className="grid grid-cols-3 gap-4 mt-10 max-w-lg">
            <div className="bg-white/5 border border-white/10 rounded-xl p-4">
              <div className="text-xl sm:text-2xl font-bold tabular-nums">₹148.5 Cr</div>
              <div className="text-xs text-slate-400 mt-1">Project value</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-4">
              <div className="text-xl sm:text-2xl font-bold tabular-nums">12</div>
              <div className="text-xs text-slate-400 mt-1">Projects</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-4">
              <div className="text-xl sm:text-2xl font-bold tabular-nums">71%</div>
              <div className="text-xs text-slate-400 mt-1">Fleet utilisation</div>
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-400 mt-8">
          Techvant Infra Pvt. Ltd. • Centralized Web + Flutter Mobile Production ERP
        </div>
      </div>

      {/* Right Login Card */}
      <div className="bg-[#F8FAFC] flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-8">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
            <HardHat className="w-5 h-5" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Sign in</h2>
          <p className="text-sm text-slate-500 mt-1">Enter your enterprise credentials to continue.</p>

          {error && (
            <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={doLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-[#1D4ED8] hover:bg-blue-800 text-white font-semibold rounded-lg text-sm transition disabled:opacity-60"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>

            <button
              type="button"
              onClick={() => doLogin()}
              className="w-full py-2.5 px-4 border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium rounded-lg text-sm transition"
            >
              Continue as Demo
            </button>
          </form>

          <div className="mt-6 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
            <div>Demo Admin: <code className="font-semibold">admin@demo.com</code> / <code className="font-semibold">demo123</code></div>
            <div className="mt-1">Super Admin: <code className="font-semibold">superadmin@techvant.com</code> / <code className="font-semibold">demo123</code></div>
          </div>
        </div>
      </div>
    </div>
  );
};
