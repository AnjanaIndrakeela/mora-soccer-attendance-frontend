"use client";

import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { PlayerAvatar } from "@/components/player-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { errorMessage } from "@/lib/api";
import { formatDate, formatPlainDate, positionLabel } from "@/lib/format";
import { usePendingClaims, useResolveClaim } from "@/lib/queries";

/** Sign-ups waiting for confirmation. The API limits a manager's list to their own batch. Renders nothing when empty. */
export function PendingClaims() {
  const pending = usePendingClaims();
  const resolve = useResolveClaim();
  if (!pending.data?.length) return null;

  const act = (userId: string, approve: boolean, name: string) =>
    resolve.mutate(
      { userId, approve },
      {
        onSuccess: () => toast.success(approve ? `Confirmed ${name}` : `Rejected sign-up for ${name}`),
        onError: (err) => toast.error(errorMessage(err)),
      },
    );

  return (
    <Card id="pending" className="ring-status-warning/50">
      <CardHeader>
        <CardTitle>Pending sign-ups</CardTitle>
        <CardDescription>
          Check each player&apos;s details. Confirming adds new players to the roster and lets them see their attendance, sessions and
          matches. Rejecting deletes the account, and any roster entry the sign-up created.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col divide-y">
        {pending.data.map((claim) => (
          <div key={claim.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="flex items-center gap-3">
              <PlayerAvatar player={claim.player} />
              <div>
                <div className="flex flex-wrap items-center gap-2 font-medium">
                  {claim.player.name} <span className="text-muted-foreground">· {claim.player.indexNo}</span>
                  <Badge variant={claim.player.selfRegistered ? "secondary" : "outline"}>
                    {claim.player.selfRegistered ? "New player" : "Claims existing entry"}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  {[
                    claim.player.jerseyNumber != null && `#${claim.player.jerseyNumber}`,
                    claim.player.position && positionLabel(claim.player.position),
                    claim.player.batch && `Batch ${claim.player.batch}`,
                    claim.player.birthday && `Born ${formatPlainDate(claim.player.birthday)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
                <div className="text-xs text-muted-foreground">
                  {claim.email} · signed up {formatDate(claim.createdAt)}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={resolve.isPending} onClick={() => act(claim.id, false, claim.player.name)}>
                <X />
                Reject
              </Button>
              <Button size="sm" disabled={resolve.isPending} onClick={() => act(claim.id, true, claim.player.name)}>
                <Check />
                Confirm
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
