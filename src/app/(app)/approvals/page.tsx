"use client";

import { CalendarDays, Check, ClipboardCheck, Inbox, Pencil, Swords, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useCurrentUser } from "@/components/app-shell";
import { EmptyState, ErrorState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PendingClaims } from "@/components/pending-claims";
import { PendingProfileChanges } from "@/components/pending-profile-changes";
import { SessionFormDialog } from "@/components/session-form-dialog";
import { MatchDialog } from "@/components/tournament-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/api";
import { formatDateTime, formatTime, formatWeekdayDate, SESSION_TYPE_LABELS } from "@/lib/format";
import { useApprovals, useDecideRequest, useTournaments, useWithdrawRequest } from "@/lib/queries";
import type { ApprovalStatus, Approvals } from "@/lib/types";

type SessionRequest = Approvals["sessions"][number];
type MatchRequest = Approvals["matches"][number];
type Kind = "session" | "match";

const REQUEST_STATUS: Record<ApprovalStatus, { label: string; variant: "secondary" | "default" | "destructive" }> = {
  PENDING: { label: "Waiting for admin", variant: "secondary" },
  APPROVED: { label: "Approved", variant: "default" },
  REJECTED: { label: "Rejected", variant: "destructive" },
};

export default function ApprovalsPage() {
  const { isAdmin, isManager } = useCurrentUser();
  const approvals = useApprovals(isAdmin || isManager);
  const decide = useDecideRequest();
  const withdraw = useWithdrawRequest();
  const tournaments = useTournaments(true);
  const [rejecting, setRejecting] = useState<{ kind: Kind; id: string; label: string } | null>(null);
  const [editingSession, setEditingSession] = useState<SessionRequest | null>(null);
  const [editingMatch, setEditingMatch] = useState<MatchRequest | null>(null);

  if (!isAdmin && !isManager) return <ErrorState error={new Error("Only admins and approved batch managers can see approvals.")} />;
  if (approvals.error) return <ErrorState error={approvals.error} onRetry={() => approvals.refetch()} />;

  const d = approvals.data;
  const approve = (kind: Kind, id: string, label: string) =>
    decide.mutate(
      { kind, id, approve: true },
      { onSuccess: () => toast.success(`Approved ${label}. Players have been notified.`), onError: (err) => toast.error(errorMessage(err)) },
    );
  const remove = (kind: Kind, id: string) =>
    withdraw.mutate({ kind, id }, { onSuccess: () => toast.success("Request withdrawn"), onError: (err) => toast.error(errorMessage(err)) });

  /** Buttons for one request: approve/reject for the admin; edit/withdraw for the manager who asked. */
  const actions = (kind: Kind, r: { id: string; approvalStatus: ApprovalStatus }, label: string, onEdit: () => void) =>
    isAdmin ? (
      <div className="flex shrink-0 gap-2">
        <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => setRejecting({ kind, id: r.id, label })}>
          <X />
          Reject
        </Button>
        <Button size="sm" disabled={decide.isPending} onClick={() => approve(kind, r.id, label)}>
          <Check />
          Approve
        </Button>
      </div>
    ) : r.approvalStatus !== "APPROVED" ? (
      <div className="flex shrink-0 gap-2">
        <Button size="sm" variant="ghost" disabled={withdraw.isPending} onClick={() => remove(kind, r.id)}>
          <Trash2 />
          Withdraw
        </Button>
        <Button size="sm" variant="outline" onClick={onEdit}>
          <Pencil />
          {r.approvalStatus === "REJECTED" ? "Edit & resend" : "Edit"}
        </Button>
      </div>
    ) : null;

  const requester = (r: SessionRequest | MatchRequest) =>
    r.createdBy ? `Requested by ${r.createdBy.player?.name ?? r.createdBy.email}${r.createdBy.player?.batch ? ` (batch ${r.createdBy.player.batch})` : ""}` : "";

  const empty = d && !d.sessions.length && !d.matches.length && !d.batchLists.length && !d.pendingSignUps && !d.profileChanges.length;

  return (
    <>
      <PageHeader
        title="Approvals"
        description={
          isAdmin
            ? "Sign-ups, player profile changes, manager requests, and batch attendance lists waiting for you."
            : `Sign-ups from batch ${d?.batch ?? "…"}, and the sessions, matches and attendance lists you sent to the admin.`
        }
      />

      <PendingClaims />
      {isAdmin && <PendingProfileChanges requests={d?.profileChanges ?? []} />}

      {!d ? (
        <Skeleton className="h-64" />
      ) : empty ? (
        <EmptyState icon={Inbox} title="Nothing waiting" description={isAdmin ? "You're all caught up." : "Requests you send appear here with the admin's decision."} />
      ) : (
        <>
          {d.batchLists.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Batch attendance lists</CardTitle>
                <CardDescription>
                  {isAdmin ? "Lists managers have sent. Open the session to check and approve them." : "Your batch's lists and where they stand."}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col divide-y">
                {d.batchLists.map((l) => (
                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-medium">
                        Batch {l.batch} · {SESSION_TYPE_LABELS[l.session.type]}, {formatWeekdayDate(l.session.startTime)}
                        {!isAdmin && (
                          <Badge variant={l.status === "REJECTED" ? "destructive" : l.status === "APPROVED" ? "default" : "secondary"}>
                            {l.status === "SUBMITTED" ? "Waiting for admin" : l.status === "APPROVED" ? "Approved" : "Sent back"}
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Sent {formatDateTime(l.submittedAt)}
                        {l.submittedBy && ` by ${l.submittedBy.player?.name ?? l.submittedBy.email}`}
                      </div>
                      {l.status === "REJECTED" && l.note && <p className="mt-1 text-sm text-destructive">Admin: {l.note}</p>}
                    </div>
                    <Link href={`/sessions/${l.session.id}/review`} className={buttonVariants({ size: "sm", variant: isAdmin ? "default" : "outline" })}>
                      <ClipboardCheck />
                      {isAdmin ? "Review" : "Open"}
                    </Link>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {d.sessions.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Session requests</CardTitle>
                <CardDescription>{isAdmin ? "Approving a session publishes it and notifies players." : "Sessions you asked for."}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col divide-y">
                {d.sessions.map((s) => {
                  const label = `${SESSION_TYPE_LABELS[s.type]} on ${formatWeekdayDate(s.startTime)}`;
                  return (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="flex items-start gap-3">
                        <CalendarDays className="mt-0.5 size-4 shrink-0 text-brand" />
                        <div>
                          <div className="flex flex-wrap items-center gap-2 font-medium">
                            {SESSION_TYPE_LABELS[s.type]} · {formatWeekdayDate(s.startTime)}, {formatTime(s.startTime)}–{formatTime(s.endTime)}
                            {!isAdmin && <Badge variant={REQUEST_STATUS[s.approvalStatus].variant}>{REQUEST_STATUS[s.approvalStatus].label}</Badge>}
                          </div>
                          <div className="text-xs text-muted-foreground">{isAdmin ? requester(s) : `Requested ${formatDateTime(s.createdAt)}`}</div>
                          {s.rejectionReason && <p className="mt-1 text-sm text-destructive">Admin: {s.rejectionReason}</p>}
                        </div>
                      </div>
                      {actions("session", s, label, () => setEditingSession(s))}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {d.matches.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Match requests</CardTitle>
                <CardDescription>{isAdmin ? "Approving a match publishes it and notifies players." : "Matches you asked for."}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col divide-y">
                {d.matches.map((m) => {
                  const label = `the match vs ${m.opponent}`;
                  return (
                    <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="flex items-start gap-3">
                        <Swords className="mt-0.5 size-4 shrink-0 text-brand" />
                        <div>
                          <div className="flex flex-wrap items-center gap-2 font-medium">
                            vs {m.opponent} · {formatDateTime(m.date)}
                            {!isAdmin && <Badge variant={REQUEST_STATUS[m.approvalStatus].variant}>{REQUEST_STATUS[m.approvalStatus].label}</Badge>}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {m.tournament ? m.tournament.name : "Friendly"}
                            {isAdmin && ` · ${requester(m)}`}
                          </div>
                          {m.rejectionReason && <p className="mt-1 text-sm text-destructive">Admin: {m.rejectionReason}</p>}
                        </div>
                      </div>
                      {actions("match", m, label, () => setEditingMatch(m))}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </>
      )}

      <RejectDialog
        target={rejecting}
        busy={decide.isPending}
        onClose={() => setRejecting(null)}
        onReject={(reason) =>
          rejecting &&
          decide.mutate(
            { kind: rejecting.kind, id: rejecting.id, approve: false, reason },
            {
              onSuccess: () => {
                toast.success(`Rejected ${rejecting.label}`);
                setRejecting(null);
              },
              onError: (err) => toast.error(errorMessage(err)),
            },
          )
        }
      />
      {isManager && (
        <>
          <SessionFormDialog open={editingSession !== null} onOpenChange={(open) => !open && setEditingSession(null)} session={editingSession} />
          <MatchDialog
            open={editingMatch !== null}
            onOpenChange={(open) => !open && setEditingMatch(null)}
            tournaments={tournaments.data ?? []}
            match={editingMatch ? { ...editingMatch, scoreFor: null, scoreAgainst: null } : undefined}
          />
        </>
      )}
    </>
  );
}

function RejectDialog({
  target,
  busy,
  onClose,
  onReject,
}: {
  target: { label: string } | null;
  busy: boolean;
  onClose: () => void;
  onReject: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const close = () => {
    onClose();
    setReason("");
  };
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject {target?.label}?</DialogTitle>
          <DialogDescription>The manager sees your reason and can edit the request and send it again.</DialogDescription>
        </DialogHeader>
        <Textarea aria-label="Reason" placeholder="Why can't this go ahead?" value={reason} onChange={(e) => setReason(e.target.value)} />
        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={busy || !reason.trim()} onClick={() => onReject(reason.trim())}>
            Reject
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
