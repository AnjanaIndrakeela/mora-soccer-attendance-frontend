"use client";

import { Bell, CalendarClock, CalendarPlus, CalendarX, Swords } from "lucide-react";
import { cn } from "cn";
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
import { formatDateTime, formatTime, formatWeekdayDate, SESSION_TYPE_LABELS } from "@/lib/format";
import { useMarkNotificationsRead, useNotifications } from "@/lib/queries";
import type { AppNotification } from "@/lib/types";

const KIND = {
  SESSION_CREATED: { icon: CalendarPlus, title: "New session" },
  SESSION_UPDATED: { icon: CalendarClock, title: "Session changed" },
  SESSION_CANCELLED: { icon: CalendarX, title: "Session cancelled" },
  MATCH_CREATED: { icon: Swords, title: "New match" },
} as const;

/** "Practice · Tue 2 Dec, 4:30 pm–6:30 pm" from the details stored on the notification. */
export function describeNotification(n: AppNotification) {
  if (n.kind === "MATCH_CREATED") {
    const when = n.startTime ? ` · ${formatWeekdayDate(n.startTime)}, ${formatTime(n.startTime)}` : "";
    return { ...KIND[n.kind], body: `vs ${n.opponent ?? "TBC"}${when}` };
  }
  const type = n.sessionType ? SESSION_TYPE_LABELS[n.sessionType] : "Session";
  const when = n.startTime ? `${formatWeekdayDate(n.startTime)}, ${formatTime(n.startTime)}${n.endTime ? `–${formatTime(n.endTime)}` : ""}` : "";
  return { ...KIND[n.kind], body: when ? `${type} · ${when}` : type };
}

export function NotificationItem({ notification, onRead }: { notification: AppNotification; onRead?: () => void }) {
  const { icon: Icon, title, body } = describeNotification(notification);
  const unread = !notification.readAt;
  return (
    <div className="flex items-start gap-3">
      <Icon className={cn("mt-0.5 size-4 shrink-0", notification.kind === "SESSION_CANCELLED" ? "text-destructive" : "text-brand")} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-sm font-medium">
          {title}
          {unread && <span className="size-2 rounded-full bg-brand" aria-label="Unread" />}
        </div>
        <div className="text-sm text-muted-foreground">{body}</div>
        <div className="text-xs text-muted-foreground">{formatDateTime(notification.createdAt)}</div>
      </div>
      {unread && onRead && (
        <button type="button" onClick={onRead} className="shrink-0 text-xs underline-offset-4 hover:underline">
          Mark read
        </button>
      )}
    </div>
  );
}

/** Header bell for confirmed players: unread count plus the latest notices. */
export function NotificationBell() {
  const notifications = useNotifications();
  const markRead = useMarkNotificationsRead();
  const unread = notifications.data?.unread ?? 0;
  const items = notifications.data?.items.slice(0, 8) ?? [];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" className="relative text-white hover:bg-white/10 hover:text-white" />}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      >
        <Bell />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between">
            <span className="text-sm font-medium text-foreground">Notifications</span>
            {unread > 0 && (
              <button type="button" className="text-xs underline-offset-4 hover:underline" onClick={() => markRead.mutate(undefined)}>
                Mark all read
              </button>
            )}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {items.length ? (
          items.map((n) => (
            <DropdownMenuItem key={n.id} onClick={() => !n.readAt && markRead.mutate(n.id)} className="items-start">
              <NotificationItem notification={n} />
            </DropdownMenuItem>
          ))
        ) : (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">No notifications yet.</p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
