import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Menu, Search, Bell, Sparkles, Filter, ChevronDown, ChevronRight,
  HardHat, LogOut, User, Shield, X,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useGlobalFilters } from '../../context/GlobalFilterContext';
import { SIDEBAR_NAV } from './SidebarConfig';

export const AppShell: React.FC = () => {
  const { user, logout, hasPermission } = useAuth();
  const { projectId, period, setProjectId, setPeriod } = useGlobalFilters();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawer, setMobileDrawer] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');

  const { data: projects = [] } = useQuery({
    queryKey: ['projects-list'],
    queryFn: async () => (await api.get('/projects')).data.data,
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications-bell'],
    queryFn: async () => (await api.get('/notifications')).data.data,
  });

  const { data: searchResults = [] } = useQuery({
    queryKey: ['cmd-search', cmdQuery],
    enabled: cmdOpen && cmdQuery.trim().length > 0,
    queryFn: async () => (await api.get('/search', { params: { q: cmdQuery } })).data.data,
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setMobileDrawer(false);
  }, [location.pathname]);

  const unreadCount = notifications.filter((n: any) => !n.is_read).length;

  const visibleNav = SIDEBAR_NAV.filter((item) => {
    if (item.superAdminOnly && !user?.isSuperAdmin) return false;
    if (item.moduleKey && !hasPermission(item.moduleKey, 'view')) return false;
    return true;
  });

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#141D2B] text-slate-200 w-64">
      <div className="px-4 py-4 border-b border-slate-800 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
          <HardHat className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-white truncate">Construction ERP</div>
          <div className="text-[11px] text-slate-400 truncate">{user?.company_name || 'Techvant Infra Pvt. Ltd.'}</div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5 text-sm">
        {visibleNav.map((item) => {
          const hasChildren = Boolean(item.children?.length);
          const isActiveGroup = location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
          const isOpen = expanded[item.label] ?? isActiveGroup;

          if (!hasChildren) {
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center px-3 py-2 rounded-lg transition ${
                    isActive ? 'bg-blue-600 text-white font-medium' : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            );
          }

          return (
            <div key={item.label}>
              <button
                type="button"
                onClick={() => setExpanded((p) => ({ ...p, [item.label]: !isOpen }))}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition ${
                  isActiveGroup ? 'bg-slate-800 text-white font-medium' : 'text-slate-300 hover:bg-slate-800/70'
                }`}
              >
                <span>{item.label}</span>
                {isOpen ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
              </button>
              {isOpen && (
                <div className="ml-3 pl-3 border-l border-slate-700/70 mt-1 space-y-0.5">
                  {item.children!.map((sub) => (
                    <NavLink
                      key={sub.path}
                      to={sub.path}
                      end={sub.path === item.path}
                      className={({ isActive }) =>
                        `block px-2.5 py-1.5 rounded-md text-xs transition ${
                          isActive ? 'bg-blue-600/90 text-white font-medium' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                        }`
                      }
                    >
                      {sub.label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="px-4 py-3 border-t border-slate-800 text-[11px] text-slate-400">
        Phase 1 — Foundation build / v1.0.0
      </div>
    </div>
  );

  const initials = (user?.full_name || 'RD')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      {sidebarOpen && <aside className="hidden lg:block shrink-0">{SidebarContent}</aside>}

      {/* Mobile Drawer */}
      {mobileDrawer && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="relative z-10">{SidebarContent}</div>
          <div className="flex-1 bg-slate-900/50" onClick={() => setMobileDrawer(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="bg-white border-b border-slate-200 px-4 py-2.5 sticky top-0 z-30">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => (window.innerWidth < 1024 ? setMobileDrawer(true) : setSidebarOpen((s) => !s))}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                title="Toggle Sidebar"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="hidden md:block min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {user?.company_name || 'Techvant Infra Pvt. Ltd.'}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Construction & Infrastructure Enterprise Resource Planning
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Context Filters */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setFilterOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Filter className="w-3.5 h-3.5 text-blue-600" />
                  <span className="hidden sm:inline">Context filters</span>
                </button>
                {filterOpen && (
                  <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-xl shadow-lg p-4 z-40 space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Project</label>
                      <select
                        value={projectId}
                        onChange={(e) => setProjectId(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm"
                      >
                        <option value="all">All Projects</option>
                        {projects.map((p: any) => (
                          <option key={p.id} value={p.id}>
                            {p.code} — {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Period</label>
                      <select
                        value={period}
                        onChange={(e) => setPeriod(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm"
                      >
                        <option value="today">Today</option>
                        <option value="this_week">This Week</option>
                        <option value="this_month">This Month</option>
                        <option value="this_quarter">This Quarter</option>
                        <option value="fy_2026_27">FY 2026-27</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Command Palette Search */}
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-500 hover:border-slate-300"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search projects, POs, materials…</span>
                <kbd className="px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded">⌘K</kbd>
              </button>

              <Link
                to="/ai-assistant"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-medium hover:bg-indigo-100"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden md:inline">AI Assistant</span>
              </Link>

              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg p-3 z-40">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-800">Recent Notifications</span>
                      <Link to="/notifications" onClick={() => setNotifOpen(false)} className="text-xs text-blue-600">
                        View all
                      </Link>
                    </div>
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {notifications.slice(0, 6).map((n: any) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            setNotifOpen(false);
                            if (n.link_route) navigate(n.link_route);
                          }}
                          className="p-2 rounded-lg hover:bg-slate-50 cursor-pointer border border-slate-100"
                        >
                          <div className="text-xs font-semibold text-slate-800">{n.title}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{n.message}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* User Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  className="flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50"
                >
                  <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
                    {initials}
                  </div>
                  <div className="hidden md:block text-left">
                    <div className="text-xs font-semibold text-slate-800 leading-tight">{user?.full_name}</div>
                    <div className="text-[10px] text-slate-500 leading-tight">{user?.role_name}</div>
                  </div>
                </button>
                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-40 text-sm">
                    <Link to="/settings" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50">
                      <User className="w-4 h-4 text-slate-500" /> Profile & Settings
                    </Link>
                    {user?.isSuperAdmin && (
                      <Link to="/superadmin" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50">
                        <Shield className="w-4 h-4 text-indigo-600" /> Super Admin
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await logout();
                        navigate('/login');
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="w-4 h-4" /> Logout
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Main View */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Command Palette Modal */}
      {cmdOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-start justify-center pt-20 p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                autoFocus
                type="text"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Search projects, POs, RA bills, materials, tenders…"
                className="flex-1 text-sm focus:outline-none"
              />
              <button onClick={() => setCmdOpen(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {searchResults.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  {cmdQuery ? 'No matching ERP records found.' : 'Type to search across all Construction ERP modules…'}
                </div>
              ) : (
                searchResults.map((r: any, i: number) => (
                  <button
                    key={i}
                    onClick={() => {
                      setCmdOpen(false);
                      navigate(r.route);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-800">{r.title}</div>
                      <div className="text-xs text-slate-500">{r.subtitle}</div>
                    </div>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      {r.category}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
