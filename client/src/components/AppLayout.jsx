import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BrainCircuit, LayoutDashboard, LogOut, Moon, PanelsTopLeft, ShieldCheck, SunMedium } from 'lucide-react';
import { useAuthStore } from '../store/authStore.js';
import { useTheme } from '../theme/ThemeProvider.jsx';

export function AppLayout() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const signOut = () => {
    logout();
    navigate('/login');
  };
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(20,184,166,0.12),_transparent_35%)] transition-colors duration-300 dark:bg-[radial-gradient(circle_at_top_left,_rgba(45,212,191,0.16),_transparent_35%)]">
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/80 backdrop-blur dark:border-slate-700 dark:bg-slate-900/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3 lg:px-6">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-cyan-500 text-white shadow-lg shadow-teal-500/20">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="text-lg font-semibold">Cognexa AI</div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Smarter workflows, faster</div>
            </div>
          </Link>
          <nav className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50/80 p-1 text-sm md:flex dark:border-slate-700 dark:bg-slate-800/80">
            <NavLink to="/" className={({ isActive }) => `btn rounded-full transition-all ${isActive ? 'border-teal-600 bg-teal-50 text-teal-800 shadow-sm dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-200' : 'hover:border-teal-200 hover:bg-white dark:hover:border-slate-600 dark:hover:bg-slate-700'}`}>
              <LayoutDashboard className="h-4 w-4" /> Dashboard
            </NavLink>
            <NavLink to="/workspaces" className={({ isActive }) => `btn rounded-full transition-all ${isActive ? 'border-teal-600 bg-teal-50 text-teal-800 shadow-sm dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-200' : 'hover:border-teal-200 hover:bg-white dark:hover:border-slate-600 dark:hover:bg-slate-700'}`}>
              <PanelsTopLeft className="h-4 w-4" /> Workspaces
            </NavLink>
            <NavLink to="/trust" className={({ isActive }) => `btn rounded-full transition-all ${isActive ? 'border-teal-600 bg-teal-50 text-teal-800 shadow-sm dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-200' : 'hover:border-teal-200 hover:bg-white dark:hover:border-slate-600 dark:hover:bg-slate-700'}`}>
              <ShieldCheck className="h-4 w-4" /> Trust &amp; Safety
            </NavLink>
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <button type="button" onClick={toggleTheme} className="btn rounded-full p-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100" title="Toggle theme">
              {theme === 'dark' ? <SunMedium className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link to="/trust" className="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-200 sm:flex">
              <ShieldCheck className="h-4 w-4" />
              <span className="font-medium">TrustAI Guardrails Active</span>
            </Link>
            <span className="hidden text-slate-600 dark:text-slate-300 sm:inline">{user?.email}</span>
            <button className="btn rounded-full dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100" onClick={signOut} title="Log out"><LogOut className="h-4 w-4" /></button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-6 lg:px-6">
        <div className="mb-4 flex gap-2 md:hidden">
          <NavLink to="/" className="btn flex-1 text-xs">Dashboard</NavLink>
          <NavLink to="/workspaces" className="btn flex-1 text-xs">Workspaces</NavLink>
          <NavLink to="/trust" className="btn flex-1 text-xs">Trust &amp; Safety</NavLink>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
