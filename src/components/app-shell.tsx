"use client";

import { BarChart3, CalendarDays, Inbox, LayoutDashboard, LogOut, Medal, Menu, Trophy, UserRound, Users, ClipboardList, Target } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "cn";
import { BrandMark } from "@/components/brand-mark";
import { NotificationBell } from "@/components/notification-bell";
import { PlayerAvatar } from "@/components/player-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/theme-toggle";
import { ApiError } from "@/lib/api";
import { useApprovalCount, useLogout, useMe } from "@/lib/queries";
import type { User } from "@/lib/types";

const ROLE_LABELS: Record<User["role"], string> = { ADMIN: "Admin", MANAGER: "Manager", PLAYER: "Player" };

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/team", label: "Team", icon: Users },
  { href: "/approvals", label: "Approvals", icon: Inbox },
  { href: "/sessions", label: "Sessions", icon: CalendarDays },
  { href: "/tournaments", label: "Tournaments", icon: Trophy },
  { href: "/points", label: "Points", icon: Medal },
  { href: "/squad", label: "Squad", icon: ClipboardList },
  { href: "/set-pieces", label: "Set pieces", icon: Target },
  { href: "/progress", label: "Progress", icon: BarChart3 },
];

function NavLinks({ onNavigate, className, role }: { onNavigate?: () => void; className?: string; role?: User["role"] }) {
  const pathname = usePathname();
  const links = role === undefined ? [] : role === "PLAYER" ? [{ ...NAV[0]!, label: "Home" }] : NAV;
  const waiting = useApprovalCount(role === "ADMIN" || role === "MANAGER").data?.total ?? 0;
  return (
    <nav className={className}>
      {links.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
              active
                ? "bg-white/10 text-white after:absolute after:inset-x-3 after:bottom-0.5 after:h-0.5 after:rounded-full after:bg-brand-gradient"
                : "text-white/70 hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon className={cn("size-4", active && "text-brand")} />
            {label}
            {href === "/approvals" && waiting > 0 && (
              <span className="rounded-full bg-destructive px-1.5 text-[10px] leading-4 font-semibold text-white" aria-label={`${waiting} waiting`}>
                {waiting > 99 ? "99+" : waiting}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function UserMenu({ user }: { user: User }) {
  const router = useRouter();
  const logout = useLogout();
  const name = user.player?.name ?? (user.role === "ADMIN" ? "Admin" : user.email);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" className="h-9 gap-2 px-1.5 text-white hover:bg-white/10 hover:text-white" />}
        aria-label="Account menu"
      >
        <PlayerAvatar player={{ name, profilePicUrl: user.player?.profilePicUrl ?? null }} size="sm" />
        <span className="hidden max-w-32 truncate text-sm sm:inline xl:hidden 2xl:inline">{name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <div className="truncate text-sm font-medium text-foreground">{user.email}</div>
            <div className="text-xs">
              {ROLE_LABELS[user.role]}
              {user.role === "MANAGER" && user.player?.batch && ` · Batch ${user.player.batch}`}
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {user.playerId && (
          <DropdownMenuItem render={<Link href={`/team/${user.playerId}`} />}>
            <UserRound />
            My profile
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          variant="destructive"
          onClick={() => logout.mutate(undefined, { onSettled: () => router.replace("/login") })}
        >
          <LogOut />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const me = useMe();
  const logout = useLogout();
  const [menuOpen, setMenuOpen] = useState(false);

  // A stale or invalid cookie: clear it so the proxy stops treating us as logged in.
  const unauthorized = me.error instanceof ApiError && me.error.status === 401;
  useEffect(() => {
    if (unauthorized) logout.mutate(undefined, { onSettled: () => router.replace("/login") });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unauthorized]);

  const user = me.data;
  const playerOutsideAttendance = user?.role === "PLAYER" && pathname !== "/dashboard";

  useEffect(() => {
    if (playerOutsideAttendance) router.replace("/dashboard");
  }, [playerOutsideAttendance, router]);

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-background bg-app-glow bg-fixed">
      {/* Charcoal brand bar with a teal gradient hairline, in both themes. */}
      <header className="sticky top-0 z-40 bg-navy-gradient text-white shadow-lg shadow-navy/20 after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-transparent after:via-brand/70 after:to-transparent">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 2xl:max-w-[96rem]">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger
              render={<Button variant="ghost" size="icon" className="text-white hover:bg-white/10 hover:text-white xl:hidden" />}
              aria-label="Open navigation"
            >
              <Menu />
            </SheetTrigger>
            <SheetContent side="left" className="w-64 bg-navy text-white">
              <SheetHeader>
                <SheetTitle className="text-white">
                  <BrandMark size={28} wordmarkClassName="text-white" />
                </SheetTitle>
              </SheetHeader>
              <NavLinks role={user?.role} onNavigate={() => setMenuOpen(false)} className="flex flex-col gap-1 px-2" />
            </SheetContent>
          </Sheet>

          <Link href="/dashboard" aria-label="Mora Football dashboard" className="shrink-0">
            <BrandMark size={28} className="shrink-0" wordmarkClassName="hidden text-xs whitespace-nowrap text-white sm:inline xl:hidden 2xl:inline" />
          </Link>

          <NavLinks role={user?.role} className="ml-2 hidden min-w-0 items-center gap-0.5 xl:flex" />

          <div className="ml-auto flex shrink-0 items-center gap-1">
            {user?.playerId && user.playerConfirmedAt && <NotificationBell />}
            {user?.role !== "PLAYER" && <ThemeToggle className="text-white hover:bg-white/10 hover:text-white aria-expanded:bg-white/10 aria-expanded:text-white" />}
            {user?.role === "PLAYER" ? (
              <Button variant="ghost" className="gap-2 text-white hover:bg-white/10 hover:text-white" onClick={() => logout.mutate(undefined, { onSettled: () => router.replace("/login") })}>
                <LogOut className="size-4" /> Log out
              </Button>
            ) : user ? <UserMenu user={user} /> : <Skeleton className="size-8 rounded-full bg-white/10" />}
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6">
        {me.isPending || unauthorized || playerOutsideAttendance ? <ShellSkeleton /> : children}
      </main>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Skeleton className="h-8 w-48" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}

/** Current user from the cached /auth/me query (the shell guarantees it is loaded). */
export function useCurrentUser() {
  const { data } = useMe();
  const isAdmin = data?.role === "ADMIN";
  // Admins only make confirmed players managers; the check guards against stale data.
  const isManager = data?.role === "MANAGER" && Boolean(data.playerConfirmedAt);
  return { user: data, isAdmin, isManager, canReview: isAdmin || isManager };
}
