"use client";

import { Bell, CalendarCheck, CalendarDays, Clock, Swords } from "lucide-react";
import { Countdown } from "@/components/countdown";
import { EmptyState, ErrorState } from "@/components/empty-state";
import { NotificationItem } from "@/components/notification-bell";
import { PageHeader } from "@/components/page-header";
import { PlayerAvatar } from "@/components/player-avatar";
import { AttendanceStatusBadge, SessionStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatDateTime,
  formatPercent,
  formatPlainDate,
  formatTime,
  formatWeekdayDate,
  positionLabel,
  SESSION_TYPE_LABELS,
} from "@/lib/format";
import { useMarkNotificationsRead, useMyHome, useMyProfile, useNotifications } from "@/lib/queries";
import type { MyProfile } from "@/lib/types";

/** A player's home: a waiting screen until an admin confirms the account, then their own attendance and schedule. */
export function PlayerHome({ confirmed }: { confirmed: boolean }) {
  return confirmed ? <ConfirmedHome /> : <AwaitingConfirmation />;
}

function AwaitingConfirmation() {
  const profile = useMyProfile();
  return (
    <>
      <PageHeader title="Welcome to Mora Football" description="Your account is waiting for an admin to confirm it." />
      <Card className="ring-status-warning/50">
        <CardHeader className="flex flex-row items-start gap-3">
          <Clock className="mt-0.5 size-5 shrink-0 text-status-warning" />
          <div>
            <CardTitle>Awaiting confirmation</CardTitle>
            <CardDescription>
              An admin will check your details. Once confirmed, this page shows your attendance, upcoming practice sessions, matches and
              notifications. If something below is wrong, tell your admin.
            </CardDescription>
          </div>
        </CardHeader>
      </Card>
      {profile.error ? (
        <ErrorState error={profile.error} onRetry={() => profile.refetch()} />
      ) : profile.data ? (
        <ProfileCard profile={profile.data} />
      ) : (
        <Skeleton className="h-48" />
      )}
    </>
  );
}

function ProfileCard({ profile }: { profile: MyProfile }) {
  const rows: [string, string][] = [
    ["Index number", profile.indexNo],
    ["Jersey number", profile.jerseyNumber == null ? "Not set" : `#${profile.jerseyNumber}`],
    ["Playing position", positionLabel(profile.positions.find((p) => p.isPrimary)?.position ?? profile.position)],
    ["Batch", profile.batch ?? "Not set"],
    ["Birthday", profile.birthday ? formatPlainDate(profile.birthday) : "Not set"],
  ];
  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-4">
        <PlayerAvatar player={profile} className="size-16" />
        <div>
          <CardTitle>{profile.name}</CardTitle>
          <CardDescription>Your player profile</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-3 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

function ConfirmedHome() {
  const home = useMyHome();
  const profile = useMyProfile();
  const name = profile.data?.name.split(" ")[0];

  if (home.error) return <ErrorState error={home.error} onRetry={() => home.refetch()} />;
  const d = home.data;
  const nextSession = d?.upcomingSessions[0];

  return (
    <>
      <PageHeader title={name ? `Hi, ${name}` : "Home"} description="Your attendance, upcoming sessions and matches." />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Your attendance</CardDescription>
            {d ? <CardTitle className="text-3xl">{formatPercent(d.attendance?.percent)}</CardTitle> : <Skeleton className="h-9 w-24" />}
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {d && (
              <>
                <Progress value={d.attendance?.percent ?? 0} aria-label="Attendance percentage" />
                <p className="text-sm text-muted-foreground">
                  {d.attendance?.total
                    ? `${d.attendance.approved} of ${d.attendance.total} finalized sessions since you joined`
                    : "Appears after your first finalized session."}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardDescription>Next session</CardDescription>
            {!d ? (
              <Skeleton className="h-9 w-48" />
            ) : nextSession ? (
              <CardTitle className="flex flex-wrap items-center gap-2 text-xl">
                {SESSION_TYPE_LABELS[nextSession.type]} · {formatWeekdayDate(nextSession.startTime)}, {formatTime(nextSession.startTime)}
                <SessionStatusBadge status={nextSession.status} />
              </CardTitle>
            ) : (
              <CardTitle className="text-xl">No sessions scheduled</CardTitle>
            )}
          </CardHeader>
          {nextSession && nextSession.status === "SCHEDULED" && (
            <CardContent className="text-sm text-muted-foreground">
              Starts in <Countdown to={nextSession.startTime} compact className="font-medium text-foreground" />
            </CardContent>
          )}
          {nextSession && nextSession.status === "ACTIVE" && (
            <CardContent className="text-sm">Check-in is open. Scan the session QR code with your phone camera.</CardContent>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Upcoming practice sessions</CardTitle>
            <CardDescription>Times are shown in the team&apos;s timezone.</CardDescription>
          </CardHeader>
          <CardContent>
            {!d ? (
              <Skeleton className="h-40" />
            ) : d.upcomingSessions.length ? (
              <ul className="flex flex-col divide-y">
                {d.upcomingSessions.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                    <div>
                      <div className="font-medium">{SESSION_TYPE_LABELS[s.type]}</div>
                      <div className="text-sm text-muted-foreground">
                        {formatWeekdayDate(s.startTime)}, {formatTime(s.startTime)}–{formatTime(s.endTime)}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      {s.myStatus && <AttendanceStatusBadge status={s.myStatus} />}
                      <SessionStatusBadge status={s.status} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={CalendarDays} title="No upcoming sessions" description="New sessions appear here and in your notifications." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming matches</CardTitle>
            <CardDescription>Tournament matches and friendlies.</CardDescription>
          </CardHeader>
          <CardContent>
            {!d ? (
              <Skeleton className="h-40" />
            ) : d.upcomingMatches.length ? (
              <ul className="flex flex-col divide-y">
                {d.upcomingMatches.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                    <div>
                      <div className="font-medium">vs {m.opponent}</div>
                      <div className="text-sm text-muted-foreground">
                        {m.tournament ? `${m.tournament.name}${m.tournament.venue ? ` · ${m.tournament.venue}` : ""}` : "Friendly"}
                      </div>
                    </div>
                    <div className="text-sm">{formatDateTime(m.date)}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Swords} title="No upcoming matches" />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <NotificationsCard />
        <Card>
          <CardHeader>
            <CardTitle>Recent attendance</CardTitle>
            <CardDescription>Your last finalized sessions.</CardDescription>
          </CardHeader>
          <CardContent>
            {!d ? (
              <Skeleton className="h-40" />
            ) : d.recentSessions.length ? (
              <ul className="flex flex-col divide-y">
                {d.recentSessions.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                    <div>
                      <div className="font-medium">{SESSION_TYPE_LABELS[s.type]}</div>
                      <div className="text-sm text-muted-foreground">{formatWeekdayDate(s.startTime)}</div>
                    </div>
                    <AttendanceStatusBadge status={s.myStatus} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={CalendarCheck} title="No finalized sessions yet" />
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function NotificationsCard() {
  const notifications = useNotifications();
  const markRead = useMarkNotificationsRead();
  const data = notifications.data;
  return (
    <Card id="notifications">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>New, changed and cancelled sessions, and new matches.</CardDescription>
        </div>
        {data && data.unread > 0 && (
          <Button size="sm" variant="outline" disabled={markRead.isPending} onClick={() => markRead.mutate(undefined)}>
            Mark all read
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {notifications.error ? (
          <ErrorState error={notifications.error} onRetry={() => notifications.refetch()} />
        ) : !data ? (
          <Skeleton className="h-40" />
        ) : data.items.length ? (
          <ul className="flex max-h-96 flex-col divide-y overflow-y-auto">
            {data.items.map((n) => (
              <li key={n.id} className="py-2.5 first:pt-0 last:pb-0">
                <NotificationItem notification={n} onRead={() => markRead.mutate(n.id)} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={Bell} title="No notifications yet" description="You'll be notified when a session is added, moved or cancelled, or a match is scheduled." />
        )}
      </CardContent>
    </Card>
  );
}
