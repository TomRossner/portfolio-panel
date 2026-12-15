import type { ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, FolderKanban, Layers, LogOut, UserRound } from 'lucide-react';
import { api } from '../api';

const NAV = [
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/technologies', label: 'Technologies', icon: Layers },
  { to: '/about', label: 'About me', icon: UserRound },
  { to: '/resume', label: 'Resume', icon: FileText },
];

export const SITE_URL = 'https://www.tomrossner.dev';

export default function Layout() {
  const qc = useQueryClient();
  const logout = useMutation({
    mutationFn: api.logout,
    onSettled: () => {
      qc.clear();
      qc.setQueryData(['me'], { authenticated: false });
    },
  });

  return (
    <div className="flex h-full flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col border-b border-zinc-800 bg-zinc-900/40 md:w-60 md:border-r md:border-b-0">
        <div className="flex items-start justify-between px-5 py-5">
          <div>
            <p className="text-lg leading-tight font-bold">Portfolio Admin</p>
            <a href={SITE_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-accent">
              tomrossner.dev <ExternalLink className="size-3" />
            </a>
          </div>
          <button className="btn-ghost px-2 md:hidden" onClick={() => logout.mutate()} aria-label="Sign out">
            <LogOut className="size-4" />
          </button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
                  isActive ? 'bg-accent/15 text-white' : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
                }`
              }
            >
              <Icon className="size-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto hidden p-3 md:block">
          <button className="btn-ghost w-full justify-start" onClick={() => logout.mutate()}>
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="text-sm text-zinc-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
