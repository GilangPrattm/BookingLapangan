'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { cn } from 'cn';
import {
  CalendarCheck,
  Crown,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { toast } from 'sonner';
import { SportFieldLogo } from '@/components/brand/SportFieldLogo';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useCurrentUser, useLogout } from '@/lib/auth-hooks';
import { formatCountdown, getInitials } from '@/lib/format';
import { useCart } from '@/stores/cart-context';

const NAV_ITEMS = [
  { href: '/', label: 'Beranda', vip: false },
  { href: '/lapangan', label: 'Pesan Lapangan', vip: false },
  { href: '/member', label: 'Member VIP', vip: true },
  { href: '/kontak', label: 'Kontak', vip: false },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: user, isLoading: isAuthLoading } = useCurrentUser();
  const logoutMutation = useLogout();
  const { totalSlotsCount, openDrawer, remainingSeconds } = useCart();

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
      toast.success('Anda berhasil logout.');
      router.push('/');
    } catch {
      toast.error('Gagal logout. Coba lagi.');
    }
  };

  const isActive = (href: string) => {
    if (href === '/') {
      return pathname === '/';
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="sticky top-0 z-[100] w-full border-b border-slate-200/75 bg-white/85 backdrop-blur-md transition-shadow duration-300">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Kiri: Hamburger (mobile) + Logo */}
        <div className="flex items-center gap-2.5">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden"
                  aria-label="Buka menu navigasi"
                />
              }
            >
              <Menu className="h-5 w-5 text-slate-700" />
            </SheetTrigger>
            <SheetContent side="left" className="w-76 bg-white p-0">
              <SheetHeader className="border-b border-slate-100 px-5 py-4 text-left">
                <SheetTitle>
                  <SportFieldLogo size="sm" showTagline />
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1.5 p-4">
                {NAV_ITEMS.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-[0.98]',
                        active && item.vip
                          ? 'bg-amber-50 text-[#b45309] ring-1 ring-amber-300/70'
                          : active
                            ? 'bg-[#e7f0ff] text-[#094ea8]'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      )}
                    >
                      <span className="flex items-center gap-2">
                        {item.vip && (
                          <Crown className="h-4 w-4 text-[#d97706]" />
                        )}
                        {item.label}
                      </span>
                      {item.vip && (
                        <Badge className="bg-gradient-to-r from-[#facc15] to-[#f59e0b] text-[10px] font-bold text-slate-950">
                          VIP
                        </Badge>
                      )}
                    </Link>
                  );
                })}

                {user && (
                  <>
                    <div className="my-2 h-px bg-slate-100" />
                    <Link
                      href="/dashboard"
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        'flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors',
                        isActive('/dashboard')
                          ? 'bg-[#e7f0ff] text-[#094ea8]'
                          : 'text-slate-600 hover:bg-slate-100'
                      )}
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      Dashboard Saya
                    </Link>
                    <Link
                      href="/riwayat"
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        'flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors',
                        isActive('/riwayat')
                          ? 'bg-[#e7f0ff] text-[#094ea8]'
                          : 'text-slate-600 hover:bg-slate-100'
                      )}
                    >
                      <History className="h-4 w-4" />
                      Riwayat Booking
                    </Link>
                    {user.role === 'admin' && (
                      <Link
                        href="/admin"
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0e5c91] to-[#1874ad] px-3.5 py-2.5 text-sm font-semibold text-white"
                      >
                        <ShieldCheck className="h-4 w-4 text-[#facc15]" />
                        Panel Admin
                      </Link>
                    )}
                  </>
                )}

                {!user && !isAuthLoading && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <Button
                      className="w-full"
                      render={<Link href="/login" />}
                      onClick={() => setMobileOpen(false)}
                    >
                      <LogIn />
                      Masuk
                    </Button>
                  </div>
                )}
              </nav>
            </SheetContent>
          </Sheet>

          <Link href="/" className="shrink-0">
            <SportFieldLogo size="md" showTagline />
          </Link>
        </div>

        {/* Tengah: Menu Desktop */}
        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-1 rounded-2xl bg-slate-100/75 p-1 lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'relative flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-all duration-200 active:scale-[0.97]',
                  active && item.vip
                    ? 'bg-gradient-to-r from-amber-100 to-yellow-50 text-[#b45309] shadow-2xs ring-1 ring-amber-300/80'
                    : active
                      ? 'bg-white text-[#0b63d6] shadow-2xs ring-1 ring-slate-200/80'
                      : item.vip
                        ? 'text-[#b45309] hover:bg-amber-50/90'
                        : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                )}
              >
                {item.vip && (
                  <Crown
                    className={cn(
                      'h-3.5 w-3.5 transition-transform duration-300',
                      active ? 'text-[#d97706]' : 'text-amber-500'
                    )}
                  />
                )}
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Kanan: Keranjang + Auth / Profil */}
        <div className="flex items-center gap-2">
          {/* Tombol Keranjang dengan badge & timer sinkron desktop + mobile */}
          <Button
            variant="outline"
            size="sm"
            onClick={openDrawer}
            className={cn(
              'relative h-10 gap-2 rounded-xl border-slate-200 px-3',
              totalSlotsCount > 0 &&
                'border-[#0b63d6]/40 bg-[#e7f0ff]/60 text-[#094ea8]'
            )}
            aria-label="Buka keranjang jadwal"
          >
            <ShoppingBag className="h-4 w-4 text-[#0b63d6]" />
            <span className="hidden text-xs font-semibold sm:inline">
              {remainingSeconds > 0 ? (
                <span className="font-mono text-[#0b63d6]">
                  {formatCountdown(remainingSeconds)}
                </span>
              ) : (
                'Keranjang'
              )}
            </span>

            {totalSlotsCount > 0 && (
              <span className="sf-animate-pop relative inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0b63d6] px-1.5 text-[11px] font-bold text-white shadow-xs">
                {totalSlotsCount}
              </span>
            )}
          </Button>

          {isAuthLoading ? (
            <div className="h-10 w-24 animate-pulse rounded-xl bg-slate-200/70" />
          ) : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    className={cn(
                      'h-10 gap-2 rounded-xl pl-1.5 pr-3',
                      user.is_member_active &&
                        'border-amber-300 bg-amber-50/60 hover:border-amber-400 hover:bg-amber-50'
                    )}
                  />
                }
              >
                <Avatar size="sm" className="ring-2 ring-white">
                  {user.foto_profil && (
                    <AvatarImage src={user.foto_profil} alt={user.nama} />
                  )}
                  <AvatarFallback
                    className={cn(
                      'text-[11px] font-bold',
                      user.is_member_active
                        ? 'bg-gradient-to-br from-[#facc15] to-[#d97706] text-slate-950'
                        : 'bg-[#0b63d6] text-white'
                    )}
                  >
                    {getInitials(user.nama)}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden max-w-28 truncate text-xs font-semibold text-slate-800 sm:inline">
                  {user.nama}
                </span>
                {user.is_member_active && (
                  <Crown className="hidden h-3.5 w-3.5 text-[#d97706] sm:inline" />
                )}
              </DropdownMenuTrigger>

              <DropdownMenuContent
                align="end"
                className="w-60 rounded-2xl p-1.5 shadow-xl"
              >
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-heading text-sm font-bold text-slate-900">
                        {user.nama}
                      </p>
                      {user.is_member_active && (
                        <Badge className="bg-gradient-to-r from-[#facc15] to-[#f59e0b] px-1.5 py-0 text-[10px] font-bold text-slate-950">
                          VIP
                        </Badge>
                      )}
                    </div>
                    <p className="truncate text-xs font-normal text-slate-500">
                      @{user.username}
                    </p>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  render={<Link href="/dashboard" />}
                  className="cursor-pointer rounded-xl px-2.5 py-2 font-medium"
                >
                  <LayoutDashboard className="text-[#0b63d6]" />
                  Dashboard Saya
                </DropdownMenuItem>
                <DropdownMenuItem
                  render={<Link href="/lapangan" />}
                  className="cursor-pointer rounded-xl px-2.5 py-2 font-medium"
                >
                  <CalendarCheck className="text-[#0b63d6]" />
                  Pesan Lapangan
                </DropdownMenuItem>
                <DropdownMenuItem
                  render={<Link href="/riwayat" />}
                  className="cursor-pointer rounded-xl px-2.5 py-2 font-medium"
                >
                  <History className="text-[#0b63d6]" />
                  Riwayat & QR Tiket
                </DropdownMenuItem>

                {user.role === 'admin' && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      render={<Link href="/admin" />}
                      className="cursor-pointer rounded-xl bg-[#e7f0ff]/60 px-2.5 py-2 font-semibold text-[#094ea8]"
                    >
                      <ShieldCheck className="text-[#0b63d6]" />
                      Masuk Panel Admin
                    </DropdownMenuItem>
                  </>
                )}

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  variant="destructive"
                  onClick={handleLogout}
                  className="cursor-pointer rounded-xl px-2.5 py-2 font-medium"
                >
                  <LogOut />
                  Keluar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button
              size="sm"
              render={<Link href="/login" />}
              className="px-4"
            >
              <LogIn className="h-3.5 w-3.5" />
              Masuk
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
