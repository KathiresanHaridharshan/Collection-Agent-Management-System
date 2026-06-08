'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  LayoutDashboard,
  Users,
  Briefcase,
  UserCheck,
  CreditCard,
  CalendarDays,
  Map,
  BarChart3,
  Bell,
  Settings,
  ChevronLeft,
  ChevronRight,
  Shield,
  Layers,
  ClipboardList
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Role } from '@/lib/types';

interface SidebarProps {
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  mobileOpen?: boolean;
  setMobileOpen?: (open: boolean) => void;
}

export function Sidebar({ collapsed, setCollapsed, mobileOpen = false, setMobileOpen }: SidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = (session?.user as any)?.role as Role;

  const menuItems = [
    {
      label: 'Dashboard',
      icon: LayoutDashboard,
      href: '/dashboard',
      allowedRoles: ['ADMINISTRATOR', 'COLLECTION_MANAGER', 'SUPERVISOR', 'COLLECTION_AGENT', 'FINANCE_OFFICER', 'AUDITOR'],
    },
    {
      label: 'Customers',
      icon: Users,
      href: '/customers',
      allowedRoles: ['ADMINISTRATOR', 'COLLECTION_MANAGER', 'SUPERVISOR', 'COLLECTION_AGENT', 'AUDITOR'],
    },
    {
      label: 'Cases',
      icon: Briefcase,
      href: '/cases',
      allowedRoles: ['ADMINISTRATOR', 'COLLECTION_MANAGER', 'SUPERVISOR', 'COLLECTION_AGENT', 'AUDITOR'],
    },
    {
      label: 'Agents',
      icon: UserCheck,
      href: '/agents',
      allowedRoles: ['ADMINISTRATOR', 'COLLECTION_MANAGER', 'SUPERVISOR', 'AUDITOR'],
    },
    {
      label: 'Payments',
      icon: CreditCard,
      href: '/payments',
      allowedRoles: ['ADMINISTRATOR', 'COLLECTION_MANAGER', 'SUPERVISOR', 'COLLECTION_AGENT', 'FINANCE_OFFICER', 'AUDITOR'],
    },
    {
      label: 'Promises',
      icon: CalendarDays,
      href: '/promises',
      allowedRoles: ['ADMINISTRATOR', 'COLLECTION_MANAGER', 'SUPERVISOR', 'COLLECTION_AGENT', 'AUDITOR'],
    },
    {
      label: 'Routes',
      icon: Map,
      href: '/routes',
      allowedRoles: ['ADMINISTRATOR', 'COLLECTION_MANAGER', 'SUPERVISOR', 'COLLECTION_AGENT', 'AUDITOR'],
    },
    {
      label: 'Reports',
      icon: BarChart3,
      href: '/reports',
      allowedRoles: ['ADMINISTRATOR', 'COLLECTION_MANAGER', 'SUPERVISOR', 'FINANCE_OFFICER', 'AUDITOR'],
    },
    {
      label: 'Notifications',
      icon: Bell,
      href: '/notifications',
      allowedRoles: ['ADMINISTRATOR', 'COLLECTION_MANAGER', 'SUPERVISOR', 'COLLECTION_AGENT', 'FINANCE_OFFICER', 'AUDITOR'],
    },
    {
      label: 'Users',
      icon: Shield,
      href: '/users',
      allowedRoles: ['ADMINISTRATOR'],
    },
    {
      label: 'Integrations',
      icon: Layers,
      href: '/integrations',
      allowedRoles: ['ADMINISTRATOR'],
    },
  ];

  const filteredItems = menuItems.filter(
    (item) => !role || item.allowedRoles.includes(role)
  );

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div 
          onClick={() => setMobileOpen?.(false)}
          className="fixed inset-0 z-35 bg-slate-950/40 backdrop-blur-sm md:hidden"
        />
      )}

      <aside
        className={cn(
          'flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] text-slate-800 dark:text-slate-100 transition-all duration-300 ease-in-out h-screen',
          // Mobile responsive behaviour
          'fixed inset-y-0 left-0 z-40 w-64 -translate-x-full',
          mobileOpen && 'translate-x-0 shadow-2xl',
          // Desktop behavior
          'md:relative md:translate-x-0 md:z-20',
          collapsed ? 'md:w-20' : 'md:w-64'
        )}
      >
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between px-6 border-b border-slate-200 dark:border-slate-800">
        <Link href="/dashboard" className="flex items-center gap-2 font-bold text-xl text-slate-800 dark:text-white">
          <div className="flex items-center justify-center h-9 w-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white shadow-lg shadow-blue-500/20">
            <ClipboardList className="h-5 w-5" />
          </div>
          {!collapsed && (
            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-200 bg-clip-text text-transparent tracking-tight">
              CAMS
            </span>
          )}
        </Link>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden md:flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Nav List */}
      <nav className="flex-1 space-y-1 px-4 py-6 overflow-y-auto">
        {filteredItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname.startsWith(item.href);

          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileOpen?.(false)}
              className={cn(
                'group flex items-center gap-4 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-800 dark:hover:text-white',
                isActive
                  ? 'sidebar-glow-active text-slate-950 dark:text-white font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              )}
            >
              <Icon
                className={cn(
                  'h-5 w-5 transition-transform duration-200 group-hover:scale-110',
                  isActive ? 'text-blue-600 dark:text-blue-500' : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200'
                )}
              />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Footer Role Badge */}
      {!collapsed && session?.user && (
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-blue-600/20 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs uppercase border border-blue-500/20 dark:border-blue-500/30">
              {session.user.name?.[0] || 'U'}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold truncate text-slate-700 dark:text-slate-200">{session.user.name}</p>
              <p className="text-[10px] text-blue-600 dark:text-blue-400 font-bold tracking-wider uppercase truncate">
                {role?.replace('_', ' ')}
              </p>
            </div>
          </div>
        </div>
      )}
    </aside>
    </>
  );
}
