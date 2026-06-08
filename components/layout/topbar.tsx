'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import { useTheme as useNextThemesTheme } from 'next-themes';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Sun,
  Moon,
  LogOut,
  User,
  AlertTriangle,
  ChevronDown
} from 'lucide-react';
import Link from 'next/link';

interface TopbarProps {
  onMenuClick?: () => void;
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const { theme, setTheme } = useNextThemesTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Inactivity Timer logic (25 min warning, 30 min logout)
  const WARNING_TIMEOUT = 25 * 60 * 1000; // 25 minutes
  const LOGOUT_TIMEOUT = 30 * 60 * 1000;  // 30 minutes

  const [showWarning, setShowWarning] = useState(false);
  const [countdown, setCountdown] = useState(300); // 5 minutes in seconds

  const lastActivityRef = useRef<number>(Date.now());
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const warningTimerRef = useRef<NodeJS.Timeout | null>(null);
  const logoutTimerRef = useRef<NodeJS.Timeout | null>(null);

  const queryClient = useQueryClient();
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);

  // Notifications Query (polls every 10 seconds)
  const { data: notificationsRes } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await fetch('/api/notifications');
      if (!res.ok) throw new Error('Failed to fetch notifications');
      return res.json();
    },
    refetchInterval: 10000,
    enabled: !!session,
  });

  const notifications = notificationsRes?.data || [];

  const markReadMutation = useMutation({
    mutationFn: async (id?: string) => {
      const res = await fetch('/api/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error('Failed to mark read');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const handleMarkAllRead = () => {
    markReadMutation.mutate(undefined);
  };

  const handleMarkSingleRead = (id: string) => {
    markReadMutation.mutate(id);
  };

  const resetTimers = useCallback(() => {
    lastActivityRef.current = Date.now();
    setShowWarning(false);
    setCountdown(300);

    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

    // Set 25 minute warning timer
    warningTimerRef.current = setTimeout(() => {
      setShowWarning(true);
      // Start 5 minute countdown
      countdownIntervalRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(countdownIntervalRef.current!);
            handleLogout();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }, WARNING_TIMEOUT);

    // Set 30 minute logout timer
    logoutTimerRef.current = setTimeout(() => {
      handleLogout();
    }, LOGOUT_TIMEOUT);
  }, []);

  const handleLogout = async () => {
    // Audit failed log will happen automatically via api or nextauth signout hooks if custom logic.
    // For now we run next-auth signOut
    await signOut({ callbackUrl: '/login' });
  };

  const keepSessionAlive = () => {
    resetTimers();
  };

  useEffect(() => {
    // Attach event listeners for user activity
    const events = ['mousemove', 'keydown', 'scroll', 'click'];
    const handleActivity = () => {
      if (!showWarning) {
        resetTimers();
      }
    };

    events.forEach((event) => window.addEventListener(event, handleActivity));
    resetTimers(); // Start initial timers

    return () => {
      events.forEach((event) => window.removeEventListener(event, handleActivity));
      if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
      if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
  }, [resetTimers, showWarning]);

  // Generate breadcrumbs from pathname
  const segments = pathname.split('/').filter(Boolean);
  const breadcrumbs = segments.map((seg, idx) => {
    const href = '/' + segments.slice(0, idx + 1).join('/');
    const label = seg.charAt(0).toUpperCase() + seg.slice(1).replace('-', ' ');
    return { label, href, isLast: idx === segments.length - 1 };
  });

  const unreadCount = notifications.filter((n: any) => !n.isRead).length;

  return (
    <>
    <header className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 md:px-8 text-slate-800 dark:text-white relative">
      <div className="flex items-center">
        {/* Hamburger Menu on Mobile */}
        <button
          onClick={onMenuClick}
          className="mr-3 rounded-xl p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white transition-colors border border-slate-200 dark:border-slate-800 md:hidden"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
          </svg>
        </button>

        {/* Breadcrumbs */}
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 font-medium overflow-hidden whitespace-nowrap text-ellipsis">
          <Link href="/dashboard" className="hover:text-slate-800 dark:hover:text-white transition-colors">
            CAMS
          </Link>
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb.href}>
              <span className="text-slate-300 dark:text-slate-600">/</span>
              {crumb.isLast ? (
                <span className="text-slate-800 dark:text-white font-semibold truncate max-w-[120px] md:max-w-none">{crumb.label}</span>
              ) : (
                <Link href={crumb.href} className="hover:text-slate-800 dark:hover:text-white transition-colors truncate max-w-[100px] md:max-w-none">
                  {crumb.label}
                </Link>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

        {/* Right side controls */}
        <div className="flex items-center gap-6">
          {/* Theme Toggle */}
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="rounded-xl p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white transition-colors border border-slate-200 dark:border-slate-800"
          >
            {!mounted ? (
              <div className="h-5 w-5" />
            ) : theme === 'dark' ? (
              <Sun className="h-5 w-5" />
            ) : (
              <Moon className="h-5 w-5" />
            )}
          </button>

          {/* Notifications Bell */}
          <div className="relative">
          <button
            onClick={() => {
              setShowNotifDropdown(!showNotifDropdown);
              setShowProfileDropdown(false);
            }}
            className="relative rounded-xl p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white transition-colors border border-slate-200 dark:border-slate-800"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown */}
          {showNotifDropdown && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 shadow-xl z-50">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-bold text-sm text-slate-800 dark:text-white">Notifications</h3>
                  {unreadCount > 0 && (
                    <button
                      onClick={handleMarkAllRead}
                      className="text-[10px] font-bold text-blue-400 hover:text-blue-300 hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="mt-2 space-y-3 max-h-60 overflow-y-auto pr-1">
                  {notifications.length === 0 ? (
                    <div className="text-center text-slate-500 text-xs py-6">No notifications.</div>
                  ) : (
                    notifications.map((notif: any) => (
                      <div
                        key={notif.id}
                        onClick={() => !notif.isRead && handleMarkSingleRead(notif.id)}
                        className={`p-2.5 rounded-xl text-xs transition-colors cursor-pointer ${
                        notif.isRead ? 'bg-slate-50 dark:bg-slate-900/20 text-slate-450 dark:text-slate-400' : 'bg-blue-50/50 dark:bg-blue-950/20 text-slate-800 dark:text-slate-200 border-l-2 border-blue-500 hover:bg-blue-100/40 dark:hover:bg-blue-950/30'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="font-bold text-slate-800 dark:text-slate-100">{notif.title}</span>
                          <span className="text-[9px] text-slate-500">
                            {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="mt-1 leading-relaxed text-[11px]">{notif.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Profile Menu */}
          <div className="relative">
            <button
              onClick={() => {
                setShowProfileDropdown(!showProfileDropdown);
                setShowNotifDropdown(false);
              }}
            className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border border-slate-200 dark:border-slate-800 text-left"
          >
            <div className="h-8 w-8 rounded-lg bg-blue-600/10 dark:bg-blue-600/20 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-sm border border-blue-500/20 dark:border-blue-500/30">
              {session?.user?.name?.[0] || 'U'}
            </div>
            <div className="hidden md:block pr-2">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{session?.user?.name}</p>
              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">
                {((session?.user as any)?.role || 'USER').replace('_', ' ')}
              </p>
            </div>
            <ChevronDown className="h-4 w-4 text-slate-500 hidden md:block" />
          </button>

          {/* Profile Dropdown */}
          {showProfileDropdown && (
            <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2 shadow-xl z-50">
              <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                Signed in as <span className="font-semibold text-slate-800 dark:text-slate-200">{session?.user?.email}</span>
              </div>
                <button
                  onClick={handleLogout}
                className="w-full mt-2 flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-55 dark:hover:bg-rose-950/20 hover:text-rose-600 dark:hover:text-rose-300 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>

    {/* Session Inactivity Timeout Confirmation Modal */}
    {showWarning && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-6 text-slate-800 dark:text-white shadow-2xl animate-in fade-in duration-200">
          <div className="flex items-center gap-4 text-amber-500">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 border border-amber-500/30">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-slate-850 dark:text-slate-100">Session Expiring</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">You have been inactive for 25 minutes.</p>
            </div>
          </div>

            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              For security, you will be automatically logged out in{' '}
              <span className="font-mono font-bold text-amber-400">
                {Math.floor(countdown / 60)}:{String(countdown % 60).padStart(2, '0')}
              </span>{' '}
              minutes. Do you want to stay signed in?
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={handleLogout}
                className="rounded-xl px-4 py-2.5 text-xs font-semibold text-rose-400 hover:bg-rose-950/20 hover:text-rose-300 transition-colors"
              >
                Sign Out
              </button>
              <button
                onClick={keepSessionAlive}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-500 shadow-lg shadow-blue-500/20 transition-all"
              >
                Keep Me Signed In
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
