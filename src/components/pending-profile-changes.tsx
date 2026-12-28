"use client";

import { Check, Clock3, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PlayerAvatar } from "@/components/player-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/api";
import { formatDate, formatPlainDate, positionLabel } from "@/lib/format";
import { useReviewProfileChange } from "@/lib/queries";
import type { ProfileChangeRequest } from "@/lib/types";

const FIELD_LABELS: Record<string, string> = {
  name: "Full name",
  jerseyNumber: "Jersey number",
  position: "Playing position",
  heightCm: "Height",
  weightKg: "Weight",
  birthday: "Birthday",
  department: "Department",
  faculty: "Faculty",
  contactNo: "Contact number",
  profilePicUrl: "Profile photo",
};

function pretty(key: string, value: unknown) {
  if (value == null || value === "") return "Not set";
  if (key === "birthday") return formatPlainDate(String(value));
  if (key === "position") return positionLabel(String(value));
  if (key === "jerseyNumber") return `#${value}`;
  if (key === "heightCm") return `${value} cm`;
  if (key === "weightKg") return `${value} kg`;
  if (key === "profilePicUrl") return "Photo updated";
  return String(value);
}

export function PendingProfileChanges({ requests }: { requests: ProfileChangeRequest[] }) {
  const review = useReviewProfileChange();
  const [rejecting, setRejecting] = useState<ProfileChangeRequest | null>(null);
  const [reason, setReason] = useState("");
  if (!requests.length) return null;

  const approve = (request: ProfileChangeRequest) =>
    review.mutate(
      { id: request.id, approve: true },
      { onSuccess: () => toast.success(`Approved profile changes for ${request.player.name}`), onError: (err) => toast.error(errorMessage(err)) },
    );
  const reject = () => {
    if (!rejecting) return;
    review.mutate(
      { id: rejecting.id, approve: false, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(`Rejected profile changes for ${rejecting.player.name}`);
          setRejecting(null);
          setReason("");
        },
        onError: (err) => toast.error(errorMessage(err)),
      },
    );
  };

  return (
    <>
      <Card className="ring-status-warning/50">
        <CardHeader>
          <CardTitle>Profile changes</CardTitle>
          <CardDescription>Player-submitted details stay unchanged on the roster until you approve them.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col divide-y">
          {requests.map((request) => {
            const changes = Object.entries(request.proposed).filter(([key]) => FIELD_LABELS[key]);
            return (
              <div key={request.id} className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <PlayerAvatar player={request.player} />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-medium">
                        {request.player.name} <span className="text-muted-foreground">· {request.player.indexNo}</span>
                        <Badge variant="secondary"><Clock3 /> Waiting for review</Badge>
                      </div>
                      <div className="text-xs text-muted-foreground">{request.player.user?.email} · submitted {formatDate(request.submittedAt)}</div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" disabled={review.isPending} onClick={() => { setRejecting(request); setReason(""); }}>
                      <X /> Reject
                    </Button>
                    <Button size="sm" disabled={review.isPending} onClick={() => approve(request)}>
                      <Check /> Approve
                    </Button>
                  </div>
                </div>
                <dl className="grid gap-x-5 gap-y-3 rounded-md bg-muted/40 p-3 sm:grid-cols-2">
                  {changes.map(([key, value]) => (
                    <div key={key}>
                      <dt className="text-xs text-muted-foreground">{FIELD_LABELS[key]}</dt>
                      <dd className="text-sm"><span className="text-muted-foreground">{pretty(key, request.player[key as keyof ProfileChangeRequest["player"]])}</span>{" → "}<strong>{pretty(key, value)}</strong></dd>
                    </div>
                  ))}
                </dl>
                {Object.hasOwn(request.proposed, "profilePicUrl") && (
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <div className="flex items-center gap-2"><PlayerAvatar player={request.player} size="sm" /> Current photo</div>
                    <span aria-hidden="true">→</span>
                    <div className="flex items-center gap-2">
                      <PlayerAvatar
                        player={{ name: request.player.name, profilePicUrl: typeof request.proposed.profilePicUrl === "string" ? request.proposed.profilePicUrl : null }}
                        size="sm"
                      />
                      Proposed photo
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>
      <Dialog open={rejecting !== null} onOpenChange={(open) => { if (!open) { setRejecting(null); setReason(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject profile changes?</DialogTitle>
            <DialogDescription>The player&apos;s current profile will remain unchanged. Include a reason for the decision.</DialogDescription>
          </DialogHeader>
          <Textarea aria-label="Reason" placeholder="Why are these changes being rejected?" value={reason} onChange={(event) => setReason(event.target.value)} />
          <DialogFooter>
            <Button variant="outline" disabled={review.isPending} onClick={() => setRejecting(null)}>Cancel</Button>
            <Button variant="destructive" disabled={review.isPending || !reason.trim()} onClick={reject}>Reject changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
