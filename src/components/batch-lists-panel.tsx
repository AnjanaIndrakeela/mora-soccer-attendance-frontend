"use client";

import { CheckCircle2, Clock, Send, Undo2, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useBatchListAction, useBatchLists } from "@/lib/queries";
import type { BatchListStatus, SessionBatchLists } from "@/lib/types";

const STATUS: Record<BatchListStatus | "NONE", { label: string; icon: typeof Clock; variant: "secondary" | "outline" | "destructive" | "default" }> = {
  NONE: { label: "Not sent", icon: Clock, variant: "outline" },
  SUBMITTED: { label: "Waiting for admin", icon: Send, variant: "secondary" },
  APPROVED: { label: "Approved", icon: CheckCircle2, variant: "default" },
  REJECTED: { label: "Sent back", icon: XCircle, variant: "destructive" },
};

type Batch = SessionBatchLists["batches"][number];

/**
 * Batch attendance lists for one session. A manager sends their batch's reviewed list to the admin; the admin
 * approves each batch (marking its no-shows absent) or sends it back with a note. The session finalizes once
 * every batch is approved.
 */
export function BatchListsPanel({ sessionId, isAdmin, ended }: { sessionId: string; isAdmin: boolean; ended: boolean }) {
  const lists = useBatchLists(sessionId);
  const action = useBatchListAction(sessionId);
  const [sendingBack, setSendingBack] = useState<string | null>(null);

  if (lists.error) return <ErrorState error={lists.error} onRetry={() => lists.refetch()} />;
  if (!lists.data) return <Skeleton className="h-32" />;
  const batches = lists.data.batches.filter((b) => b.batch !== null || isAdmin);
  const finalized = lists.data.sessionStatus === "FINALIZED";

  const run = (a: Parameters<typeof action.mutate>[0], success: string) =>
    action.mutate(a, {
      onSuccess: (res) => toast.success(res?.sessionFinalized ? `${success}. All batches approved: the session is finalized.` : success),
      onError: (err) => toast.error(errorMessage(err)),
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Batch attendance lists</CardTitle>
        <CardDescription>
          {isAdmin
            ? "Managers send their batch's reviewed list. Approving a batch marks its no-shows absent; the session finalizes when every batch is approved."
            : "Once every check-in from your batch is reviewed, send the list to the admin. It counts once the admin approves it."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col divide-y">
        {batches.length === 0 && <p className="text-sm text-muted-foreground">No players are eligible for this session.</p>}
        {batches.map((b) => (
          <BatchRow
            key={b.batchKey ?? "none"}
            batch={b}
            isAdmin={isAdmin}
            ended={ended}
            finalized={finalized}
            busy={action.isPending}
            onSubmit={() => run({ kind: "submit" }, "List sent to the admin")}
            onApprove={() => b.batch && run({ kind: "approve", batch: b.batch }, `Batch ${b.batch} approved`)}
            onSendBack={() => b.batch && setSendingBack(b.batch)}
          />
        ))}
      </CardContent>
      <SendBackDialog
        batch={sendingBack}
        busy={action.isPending}
        onClose={() => setSendingBack(null)}
        onSend={(note) =>
          sendingBack &&
          action.mutate(
            { kind: "reject", batch: sendingBack, note },
            {
              onSuccess: () => {
                toast.success(`Sent batch ${sendingBack}'s list back to its manager`);
                setSendingBack(null);
              },
              onError: (err) => toast.error(errorMessage(err)),
            },
          )
        }
      />
    </Card>
  );
}

function BatchRow({
  batch: b,
  isAdmin,
  ended,
  finalized,
  busy,
  onSubmit,
  onApprove,
  onSendBack,
}: {
  batch: Batch;
  isAdmin: boolean;
  ended: boolean;
  finalized: boolean;
  busy: boolean;
  onSubmit: () => void;
  onApprove: () => void;
  onSendBack: () => void;
}) {
  const status = b.list?.status ?? "NONE";
  const { label, icon: Icon, variant } = STATUS[status];
  const c = b.counts;
  const present = c.APPROVED;
  const canSubmit = !isAdmin && ended && !finalized && c.PENDING === 0 && (status === "NONE" || status === "REJECTED");

  return (
    <div className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 font-medium">
          {b.batch ? `Batch ${b.batch}` : "No batch"}
          {b.batch && (
            <Badge variant={variant}>
              <Icon />
              {label}
            </Badge>
          )}
        </div>
        <div className="text-sm text-muted-foreground">
          {present} present · {c.ABSENT} absent · {c.REJECTED} rejected
          {c.PENDING > 0 && ` · ${c.PENDING} pending`}
          {c.noRecord > 0 && ` · ${c.noRecord} no check-in`} · {c.players} players
        </div>
        {b.list?.status === "REJECTED" && b.list.note && <p className="mt-1 text-sm text-destructive">Admin: {b.list.note}</p>}
        {b.list?.status === "SUBMITTED" && (
          <p className="text-xs text-muted-foreground">
            Sent {formatDateTime(b.list.submittedAt)}
            {b.list.submittedBy && ` by ${b.list.submittedBy.email}`}
          </p>
        )}
        {!b.batch && isAdmin && <p className="text-xs text-muted-foreground">Players without a batch: review them above. Finalize marks the rest absent.</p>}
      </div>

      <div className="flex shrink-0 gap-2">
        {canSubmit && (
          <Button size="sm" disabled={busy} onClick={onSubmit}>
            <Send />
            {status === "REJECTED" ? "Resend to admin" : "Send to admin"}
          </Button>
        )}
        {!isAdmin && !finalized && c.PENDING > 0 && <span className="text-xs text-muted-foreground">Review pending check-ins first</span>}
        {!isAdmin && !ended && <span className="text-xs text-muted-foreground">Available after the session ends</span>}
        {isAdmin && b.batch && !finalized && status !== "APPROVED" && (
          <>
            {status === "SUBMITTED" && (
              <Button size="sm" variant="outline" disabled={busy} onClick={onSendBack}>
                <Undo2 />
                Send back
              </Button>
            )}
            <Button size="sm" disabled={busy || !ended || c.PENDING > 0} onClick={onApprove} title={status === "NONE" ? "Approve without a manager's list" : undefined}>
              <CheckCircle2 />
              Approve
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function SendBackDialog({ batch, busy, onClose, onSend }: { batch: string | null; busy: boolean; onClose: () => void; onSend: (note: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <Dialog
      open={batch !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
          setNote("");
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Send batch {batch}&apos;s list back?</DialogTitle>
          <DialogDescription>The manager sees your note, can change their batch&apos;s records again, and resend the list.</DialogDescription>
        </DialogHeader>
        <Textarea aria-label="Note for the manager" placeholder="What needs fixing?" value={note} onChange={(e) => setNote(e.target.value)} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button disabled={busy || !note.trim()} onClick={() => onSend(note.trim())}>
            Send back
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
