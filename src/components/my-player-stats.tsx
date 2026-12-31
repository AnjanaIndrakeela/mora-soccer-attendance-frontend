"use client";

import { CalendarCheck, Medal, Swords, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useCurrentUser } from "@/components/app-shell";
import { CardCounts, MotmStar } from "@/components/card-icons";
import { ErrorState } from "@/components/empty-state";
import { StatCard } from "@/components/stat-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPercent } from "@/lib/format";
import { useMyPlayerOptions, usePlayer, useSetMyPlayer } from "@/lib/queries";

/** Admins and managers are players too: their own stats, or for an admin without a roster entry, a way to pick it. */
export function MyPlayerStats() {
  const { user, isAdmin } = useCurrentUser();
  const [choosing, setChoosing] = useState(false);
  if (!user) return null;

  return (
    <>
      {user.playerId ? (
        <Stats playerId={user.playerId} onChange={isAdmin ? () => setChoosing(true) : undefined} />
      ) : (
        isAdmin && (
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <UserRound className="mt-0.5 size-5 shrink-0 text-brand" />
                <div>
                  <CardTitle>Do you play too?</CardTitle>
                  <CardDescription>Choose yourself from the roster to see your own attendance, points and matches here.</CardDescription>
                </div>
              </div>
              <Button onClick={() => setChoosing(true)}>Choose my player profile</Button>
            </CardHeader>
          </Card>
        )
      )}
      <Dialog open={choosing} onOpenChange={setChoosing}>
        <DialogContent>{choosing && <ChooseProfile currentId={user.playerId} onDone={() => setChoosing(false)} />}</DialogContent>
      </Dialog>
    </>
  );
}

function Stats({ playerId, onChange }: { playerId: string; onChange?: () => void }) {
  const player = usePlayer(playerId);
  const p = player.data;
  const loading = player.isPending;

  return (
    <section aria-labelledby="my-stats" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="my-stats" className="text-lg font-semibold tracking-tight">
          Your stats
        </h2>
        <div className="flex gap-2">
          {onChange && (
            <Button variant="ghost" size="sm" onClick={onChange}>
              Change profile
            </Button>
          )}
          <Link href={`/team/${playerId}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
            Matches and sessions
          </Link>
        </div>
      </div>
      {player.error ? (
        <ErrorState error={player.error} onRetry={() => player.refetch()} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Your attendance"
            icon={CalendarCheck}
            loading={loading}
            value={formatPercent(p?.attendance.percent)}
            hint={p?.attendance.total ? `${p.attendance.approved} of ${p.attendance.total} sessions since you joined` : "Appears after your first finalized session"}
          />
          <StatCard label="Your points" icon={Medal} loading={loading} value={p?.points.points} hint="From matches and practices" />
          <StatCard
            label="Your matches"
            icon={Swords}
            loading={loading}
            value={p?.points.appearances}
            hint={
              p && (
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1">
                    <MotmStar className="size-3.5" />
                    {p.points.manOfTheMatch} man of the match
                  </span>
                  {p.points.yellowCards + p.points.redCards > 0 ? <CardCounts yellow={p.points.yellowCards} red={p.points.redCards} /> : "No cards"}
                </span>
              )
            }
          />
        </div>
      )}
    </section>
  );
}

function ChooseProfile({ currentId, onDone }: { currentId: string | null; onDone: () => void }) {
  const options = useMyPlayerOptions();
  const save = useSetMyPlayer();
  const [playerId, setPlayerId] = useState("");
  const submit = (id: string | null) =>
    save.mutate(id, {
      onSuccess: () => {
        toast.success(id ? "Your stats are now on your dashboard" : "Player profile removed from your account");
        onDone();
      },
    });

  return (
    <>
      <DialogHeader>
        <DialogTitle>Choose your player profile</DialogTitle>
        <DialogDescription>Only active players without an account are listed.</DialogDescription>
      </DialogHeader>
      {save.error && <ErrorState error={save.error} />}
      {options.error ? (
        <ErrorState error={options.error} onRetry={() => options.refetch()} />
      ) : !options.data ? (
        <Skeleton className="h-8" />
      ) : options.data.length ? (
        <NativeSelect aria-label="Your player profile" value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
          <option value="">Select your name</option>
          {options.data.map((p) => (
            <option key={p.id} value={p.id}>
              {[p.name, p.indexNo, p.batch && `Batch ${p.batch}`].filter(Boolean).join(" · ")}
            </option>
          ))}
        </NativeSelect>
      ) : null}
      <p className="text-sm text-muted-foreground">
        Not listed? Add yourself on the{" "}
        <Link href="/team" className="text-foreground underline underline-offset-4">
          Team page
        </Link>{" "}
        first, then come back here.
      </p>
      <DialogFooter>
        {currentId && (
          <Button variant="outline" disabled={save.isPending} onClick={() => submit(null)}>
            Remove from my account
          </Button>
        )}
        <Button disabled={!playerId || save.isPending} onClick={() => submit(playerId)}>
          {save.isPending ? "Saving…" : "This is me"}
        </Button>
      </DialogFooter>
    </>
  );
}
