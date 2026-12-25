'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ComponentType, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cn } from 'cn';
import {
  ArrowLeft,
  Bell,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Crown,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  ReceiptText,
  RotateCcw,
  Settings,
  Shield,
  TrendingDown,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { SportFieldLogo } from '@/components/brand/SportFieldLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { api } from '@/lib/api';
import { useCurrentUser, useLogout } from '@/lib/auth-hooks';
import type { AdminDashboardResponse } from '@/types/api';

interface NavLinkItem {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  badgeKey?: 'pending_pembayaran' | 'pending_pembatalan' | 'pending_member';
}

interface NavGroup {
  title: string;
  items: NavLinkItem[];
}

const ADMIN_GROUPS: NavGroup[] = [
  {
    title: 'Utama',
    items: [
      { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/admin/booking', label: 'Booking & Walk-In', icon: CalendarClock },
      {
        href: '/admin/pembayaran',
        label: 'Validasi Pembayaran',
        icon: CreditCard,
        badgeKey: 'pending_pembayaran',
      },
      {
        href: '/admin/pembatalan',
        label: 'Pembatalan & Refund',
        icon: RotateCcw,
        badgeKey: 'pending_pembatalan',
      },
    ],
  },
  {
    title: 'Lapangan & Jadwal',
    items: [
      { href: '/admin/lapangan', label: 'Lapangan', icon: Trophy },
      { href: '/admin/jam-operasional', label: 'Jam Operasional', icon: Clock },
      { href: '/admin/jadwal', label: 'Jadwal & Sinkron', icon: CalendarDays },
      { href: '/admin/produk', label: 'Produk Tambahan', icon: Package },
    ],
  },
  {
    title: 'Membership',
    items: [
      {
        href: '/admin/member',
        label: 'Daftar Member',
        icon: Crown,
        badgeKey: 'pending_member',
      },
      { href: '/admin/member/jadwal', label: 'Jadwal Member', icon: CalendarClock },
    ],
  },
  {
    title: 'Keuangan & Lainnya',
    items: [
      { href: '/admin/keuangan', label: 'Laporan Keuangan', icon: Wallet },
      { href: '/admin/pengeluaran', label: 'Pengeluaran', icon: TrendingDown },
      { href: '/admin/saran', label: 'Saran & Masukan', icon: MessageSquare },
      { href: '/admin/pengguna', label: 'Pengguna', icon: Users },
      { href: '/admin/admin', label: 'Kelola Admin', icon: Shield },
      { href: '/admin/pengaturan', label: 'Pengaturan', icon: Settings },
    ],
  },
];

export function AdminSidebarShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: user } = useCurrentUser();
  const logoutMutation = useLogout();

  const { data: dashSummary } = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: async () => {
      const res = await api.get<AdminDashboardResponse>('/admin/dashboard');
      return res.data;
    },
    enabled: user?.role === 'admin',
    staleTime: 30_000,
  });

  const notifications = dashSummary?.notifications ?? {
    pending_pembayaran: 0,
    pending_pembatalan: 0,
    pending_member: 0,
    total_pending: 0,
  };

  const isActive = (href: string) => {
    if (href === '/admin') {
      return pathname === '/admin';
    }
    if (href === '/admin/member' && pathname.startsWith('/admin/member/jadwal')) {
      return false;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    toast.success('Berhasil keluar dari Panel Admin.');
    router.push('/login');
  };

  const renderSidebarLinks = (isCollapsed: boolean, closeMobile?: () => void) => (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'flex h-16 items-center border-b border-white/15 px-4',
          isCollapsed ? 'justify-center' : 'justify-between'
        )}
      >
        <Link href="/admin" onClick={closeMobile}>
          {isCollapsed ? (
            <SportFieldLogo variant="light" size="sm" iconOnly />
          ) : (
            <SportFieldLogo variant="light" size="sm" showTagline />
          )}
        </Link>
        {!isCollapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="hidden rounded-lg p-1.5 text-blue-100 transition hover:bg-white/15 lg:inline-flex"
            aria-label="Perkecil sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {isCollapsed && (
        <div className="hidden justify-center pt-2 lg:flex">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="rounded-lg p-1.5 text-blue-100 transition hover:bg-white/15"
            aria-label="Perbesar sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {ADMIN_GROUPS.map((group) => (
          <div key={group.title}>
            {!isCollapsed && (
              <p className="mb-1.5 px-3 text-[10px] font-bold tracking-wider uppercase text-blue-200/75">
                {group.title}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                const badgeCount = item.badgeKey
                  ? notifications[item.badgeKey]
                  : 0;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeMobile}
                    title={isCollapsed ? item.label : undefined}
                    className={cn(
                      'group relative flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200 active:scale-[0.98]',
                      active
                        ? 'bg-white text-[#0e5c91] font-semibold shadow-sm'
                        : 'text-blue-50/90 hover:translate-x-1 hover:bg-white/12 hover:text-white'
                    )}
                  >
                    <span className="flex items-center gap-2.5 overflow-hidden">
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110',
                          active ? 'text-[#0b63d6]' : 'text-blue-200'
                        )}
                      />
                      {!isCollapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </span>

                    {badgeCount > 0 && !isCollapsed && (
                      <Badge className="sf-animate-pop ml-2 h-5 min-w-5 bg-[#facc15] px-1.5 text-[11px] font-extrabold text-slate-950">
                        {badgeCount}
                      </Badge>
                    )}
                    {badgeCount > 0 && isCollapsed && (
                      <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#facc15]" />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/15 p-3 space-y-1.5">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-blue-100 transition hover:bg-white/12 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Lihat Website Publik</span>}
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-red-200 transition hover:bg-red-500/20 hover:text-white"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Logout Admin</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[100dvh] bg-[#f6f8fb]">
      {/* Sidebar Desktop: Gradasi biru #0e5c91 -> #1874ad */}
      <aside
        className={cn(
          'sticky top-0 hidden h-[100dvh] shrink-0 bg-gradient-to-b from-[#0e5c91] to-[#1874ad] text-white shadow-lg transition-all duration-300 lg:block print:hidden',
          collapsed ? 'w-20' : 'w-68'
        )}
      >
        {renderSidebarLinks(collapsed)}
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar Admin */}
        <header className="sticky top-0 z-[100] flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 print:hidden">
          <div className="flex items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon-sm"
                    className="lg:hidden"
                    aria-label="Menu Admin"
                  />
                }
              >
                <Menu className="h-4 w-4" />
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-72 border-r-0 bg-gradient-to-b from-[#0e5c91] to-[#1874ad] p-0 text-white"
              >
                {renderSidebarLinks(false, () => setMobileOpen(false))}
              </SheetContent>
            </Sheet>

            <div>
              <p className="text-xs font-semibold tracking-wide text-[#0b63d6] uppercase">
                Panel Admin SportField
              </p>
              <p className="text-xs text-slate-500">
                Selamat datang,{' '}
                <span className="font-semibold text-slate-800">
                  {user?.nama ?? 'Administrator'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Dropdown Notifikasi Pending */}
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon"
                    className="relative rounded-xl"
                    aria-label="Notifikasi pending admin"
                  />
                }
              >
                <Bell className="h-4 w-4 text-slate-700" />
                {notifications.total_pending > 0 && (
                  <span className="sf-pulse-dot absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {notifications.total_pending}
                  </span>
                )}
              </DropdownMenuTrigger>

              <DropdownMenuContent
                align="end"
                className="w-72 rounded-2xl p-2 shadow-xl"
              >
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="px-2 py-1.5 font-heading text-xs font-bold text-slate-900">
                    Antrean Verifikasi Admin
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />

                <DropdownMenuItem
                  render={<Link href="/admin/pembayaran" />}
                  className="flex cursor-pointer items-center justify-between rounded-xl px-2.5 py-2"
                >
                  <span className="flex items-center gap-2 text-xs font-medium">
                    <CreditCard className="h-4 w-4 text-[#0b63d6]" />
                    Pembayaran Menunggu
                  </span>
                  <Badge
                    variant={
                      notifications.pending_pembayaran > 0
                        ? 'default'
                        : 'secondary'
                    }
                  >
                    {notifications.pending_pembayaran}
                  </Badge>
                </DropdownMenuItem>

                <DropdownMenuItem
                  render={<Link href="/admin/pembatalan" />}
                  className="flex cursor-pointer items-center justify-between rounded-xl px-2.5 py-2"
                >
                  <span className="flex items-center gap-2 text-xs font-medium">
                    <ReceiptText className="h-4 w-4 text-amber-600" />
                    Pengajuan Refund
                  </span>
                  <Badge
                    variant={
                      notifications.pending_pembatalan > 0
                        ? 'default'
                        : 'secondary'
                    }
                  >
                    {notifications.pending_pembatalan}
                  </Badge>
                </DropdownMenuItem>

                <DropdownMenuItem
                  render={<Link href="/admin/member" />}
                  className="flex cursor-pointer items-center justify-between rounded-xl px-2.5 py-2"
                >
                  <span className="flex items-center gap-2 text-xs font-medium">
                    <Crown className="h-4 w-4 text-[#d97706]" />
                    Pendaftaran Member
                  </span>
                  <Badge
                    variant={
                      notifications.pending_member > 0 ? 'default' : 'secondary'
                    }
                  >
                    {notifications.pending_member}
                  </Badge>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
