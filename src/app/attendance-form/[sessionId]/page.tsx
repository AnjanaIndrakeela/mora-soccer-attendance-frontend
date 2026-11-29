"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/brand-mark";
import { Card, CardContent } from "@/components/ui/card";
import { formatTime, formatWeekdayDate, SESSION_TYPE_LABELS } from "@/lib/format";

type FormAccess =
  | { available: true; url: string }
  | { available: false; ended: boolean; opensAt: string; closesAt: string; type: string; startTime: string; endTime: string };

export default function AttendanceFormLandingPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [access, setAccess] = useState<FormAccess | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const response = await fetch(`/api/attendance/form-access/${encodeURIComponent(sessionId)}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load this session form");
        const result = await response.json() as FormAccess;
        if (!active) return;
        setAccess(result);
        setError(false);
        if (result.available) {
          window.location.replace(result.url);
          return;
        }
        if (!result.ended) timer = setTimeout(load, 5000);
      } catch {
        if (active) setError(true);
      }
    };
    void load();
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [sessionId]);

  const closed = access && !access.available && access.ended;
  const openAt = access && !access.available ? new Date(access.opensAt) : null;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background bg-app-glow px-4 py-10">
      <BrandMark size={44} priority wordmarkClassName="text-foreground" accentClassName="text-brand-text" className="flex-col gap-3" />
      <Card className="w-full max-w-sm shadow-xl shadow-black/5">
        <CardContent className="flex flex-col gap-3 py-8 text-center">
          <h1 className="text-xl font-semibold">Session attendance</h1>
          {error ? (
            <p className="text-sm text-destructive">Could not check this form. Please scan the session QR code again.</p>
          ) : closed ? (
            <p className="text-sm text-muted-foreground">Attendance entry for this session is closed.</p>
          ) : openAt ? (
            <>
              <p className="text-sm text-muted-foreground">This form opens 30 minutes before the session.</p>
              <p className="text-sm font-medium">{formatWeekdayDate(openAt)} at {formatTime(openAt)}</p>
              {access && !access.available && <p className="text-xs text-muted-foreground">{SESSION_TYPE_LABELS[access.type as keyof typeof SESSION_TYPE_LABELS]} session · {formatTime(new Date(access.startTime))}</p>}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Checking session access…</p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
