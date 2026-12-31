"use client";

import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, errorMessage, qs } from "./api";
import type {
  Approvals,
  AppNotification,
  AttendanceRecord,
  AttendanceStatus,
  DashboardStats,
  Match,
  MatchReport,
  MyHome,
  MyProfile,
  PendingClaim,
  Player,
  PlayerDetail,
  PlayerOption,
  PointsRow,
  PointsRules,
  ProgressStats,
  Session,
  SessionBatchLists,
  SessionQr,
  SessionStatus,
  Tournament,
  TrendPoint,
  User,
} from "./types";

export const keys = {
  me: ["me"] as const,
  players: ["players"] as const,
  pendingClaims: ["pending-claims"] as const,
  sessions: ["sessions"] as const,
  tournaments: ["tournaments"] as const,
  matches: ["matches"] as const,
  stats: ["stats"] as const,
  myProfile: ["me", "profile"] as const,
  myHome: ["me", "home"] as const,
  notifications: ["me", "notifications"] as const,
  approvals: ["approvals"] as const,
};

/** Invalidates several query families after a mutation. */
function useInvalidate() {
  const client = useQueryClient();
  return (...families: QueryKey[]) => Promise.all(families.map((queryKey) => client.invalidateQueries({ queryKey })));
}

// ---------- The signed-in player ----------

export function useMyProfile(enabled = true) {
  return useQuery({ queryKey: keys.myProfile, queryFn: () => api<MyProfile>("/me/profile"), enabled });
}

/** Saves the signed-in user's own details (multipart, photo as `profilePic`). */
export function useSaveMyProfile() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (form: FormData) => api<MyProfile>("/me/profile", { method: "PATCH", body: form }),
    onSuccess: () => invalidate(keys.me, keys.players, keys.stats, keys.approvals),
  });
}

/** Refetches every minute so session statuses and new notifications show up without a reload. */
export function useMyHome(enabled = true) {
  return useQuery({ queryKey: keys.myHome, queryFn: () => api<MyHome>("/me/home"), enabled, refetchInterval: 60_000 });
}

/** Roster entries an admin can pick as their own. */
export function useMyPlayerOptions() {
  return useQuery({ queryKey: [...keys.me, "player-options"], queryFn: () => api<PlayerOption[]>("/me/player-options") });
}

/** Links the signed-in admin to the roster entry they play as; null unlinks it. */
export function useSetMyPlayer() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (playerId: string | null) => api<void>("/me/player", { method: "PUT", body: { playerId } }),
    onSuccess: () => invalidate(keys.me, keys.players),
  });
}

export function useNotifications(enabled = true) {
  return useQuery({
    queryKey: keys.notifications,
    queryFn: () => api<{ items: AppNotification[]; unread: number }>("/me/notifications"),
    enabled,
    refetchInterval: 60_000,
  });
}

export function useMarkNotificationsRead() {
  const invalidate = useInvalidate();
  return useMutation({
    /** One notification, or all of them when no id is given. */
    mutationFn: (id?: string) =>
      api<void>(id ? `/me/notifications/${id}/read` : "/me/notifications/read-all", { method: "POST" }),
    onSuccess: () => invalidate(keys.notifications, keys.myHome),
  });
}

// ---------- Approvals ----------

/** Admin: everything waiting. Manager: their own requests, batch lists and batch sign-ups. */
export function useApprovals(enabled = true) {
  return useQuery({ queryKey: keys.approvals, queryFn: () => api<Approvals>("/approvals"), enabled, refetchInterval: 60_000 });
}

/** The number shown on the Approvals tab. */
export function useApprovalCount(enabled = true) {
  return useQuery({
    queryKey: [...keys.approvals, "count"],
    queryFn: () => api<{ total: number }>("/approvals/count"),
    enabled,
    refetchInterval: 60_000,
  });
}

/** Admin approves or rejects (with a reason) a manager's session or match request. */
export function useDecideRequest() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ kind, id, approve, reason }: { kind: "session" | "match"; id: string; approve: boolean; reason?: string }) =>
      api<unknown>(`/${kind === "session" ? "sessions" : "matches"}/${id}/${approve ? "approve" : "reject"}`, {
        method: "POST",
        body: approve ? undefined : { reason },
      }),
    onSuccess: () => invalidate(keys.approvals, keys.sessions, keys.matches, keys.tournaments, keys.stats),
  });
}

/** A manager withdraws their own session or match request. */
export function useWithdrawRequest() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ kind, id }: { kind: "session" | "match"; id: string }) =>
      api<void>(`/${kind === "session" ? "sessions" : "matches"}/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidate(keys.approvals),
  });
}

/** Admin approves or rejects a player's proposed profile update. */
export function useReviewProfileChange() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, approve, reason }: { id: string; approve: boolean; reason?: string }) =>
      api<{ id: string; approvalStatus: "APPROVED" | "REJECTED" }>(`/approvals/profile-changes/${id}/${approve ? "approve" : "reject"}`, {
        method: "POST",
        body: approve ? undefined : { reason },
      }),
    onSuccess: () => invalidate(keys.approvals, keys.myProfile, keys.players, keys.stats),
  });
}

export function useBatchLists(sessionId: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.sessions, sessionId, "batch-lists"],
    queryFn: () => api<SessionBatchLists>(`/sessions/${sessionId}/batch-lists`),
    enabled,
  });
}

/** Manager sends their batch list; admin approves (`batch`) or sends it back (`batch` + `note`). */
export function useBatchListAction(sessionId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (action: { kind: "submit" } | { kind: "approve"; batch: string } | { kind: "reject"; batch: string; note: string }) =>
      api<{ sessionFinalized?: boolean; absentMarked?: number }>(`/sessions/${sessionId}/batch-lists/${action.kind}`, {
        method: "POST",
        body: action.kind === "submit" ? undefined : action.kind === "approve" ? { batch: action.batch } : { batch: action.batch, note: action.note },
      }),
    onSuccess: () => invalidate(keys.sessions, keys.approvals, keys.stats, keys.players),
  });
}

// ---------- Auth ----------

export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: () => api<{ user: User }>("/auth/me").then((r) => r.user),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
}

export function useLogin() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) => api<{ user: User }>("/auth/login", { body }),
    onSuccess: ({ user }) => {
      client.clear();
      client.setQueryData(keys.me, user);
    },
  });
}

export function useRegister() {
  const client = useQueryClient();
  return useMutation({
    /** Multipart: profile fields plus the photo as `profilePic`. */
    mutationFn: (form: FormData) => api<{ user: User }>("/auth/register", { body: form }),
    onSuccess: ({ user }) => {
      client.clear();
      client.setQueryData(keys.me, user);
    },
  });
}

export function useGoogleLogin() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { credential: string }) => api<{ user: User }>("/auth/google", { body }),
    onSuccess: ({ user }) => {
      client.clear();
      client.setQueryData(keys.me, user);
    },
  });
}

export function useGoogleRegister() {
  const client = useQueryClient();
  return useMutation({
    /** Multipart: the Google credential, profile fields and the photo as `profilePic`. */
    mutationFn: (form: FormData) => api<{ user: User }>("/auth/google/register", { body: form }),
    onSuccess: ({ user }) => {
      client.clear();
      client.setQueryData(keys.me, user);
    },
  });
}

/**
 * Logs out, then loads the login page from scratch so nothing of this account stays in memory.
 * If the server can't be reached the cookie is still valid, so stay put and say so.
 */
export function useLogout() {
  return useMutation({
    mutationFn: () => api<void>("/auth/logout", { method: "POST" }),
    onSuccess: () => window.location.replace("/login"),
    onError: (err) => toast.error(`You're still logged in. ${errorMessage(err)}`),
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (body: { email: string }) => api<{ message: string }>("/auth/forgot-password", { body }),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (body: { token: string; password: string }) => api<{ message: string }>("/auth/reset-password", { body }),
  });
}

// ---------- Players ----------

export interface PlayerListParams {
  sort?: "attendance" | "points" | "name" | "number";
  limit?: number;
  includeInactive?: boolean;
  search?: string;
}

export function usePlayers(params: PlayerListParams = {}) {
  return useQuery({
    queryKey: [...keys.players, "list", params],
    queryFn: () => api<{ items: Player[]; total: number }>(`/players${qs({ ...params })}`),
  });
}

export function usePlayer(id: string) {
  return useQuery({ queryKey: [...keys.players, id], queryFn: () => api<PlayerDetail>(`/players/${id}`) });
}

export function useSavePlayer(id?: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (form: FormData) => api<Player>(id ? `/players/${id}` : "/players", { method: id ? "PATCH" : "POST", body: form }),
    onSuccess: () => invalidate(keys.players, keys.stats, keys.me),
  });
}

export function useDeactivatePlayer() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/players/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidate(keys.players, keys.stats),
  });
}

export function usePendingClaims(enabled = true) {
  return useQuery({ queryKey: keys.pendingClaims, queryFn: () => api<PendingClaim[]>("/users/pending"), enabled });
}

export function useResolveClaim() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ userId, approve }: { userId: string; approve: boolean }) =>
      approve ? api<void>(`/users/${userId}/confirm`, { method: "POST" }) : api<void>(`/users/${userId}`, { method: "DELETE" }),
    // Confirming a self-registered player adds them to the roster.
    onSuccess: () => invalidate(keys.pendingClaims, keys.players, keys.stats, keys.approvals),
  });
}

/** Admin promotes a player to batch manager, or back. */
export function useSetUserRole() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: "PLAYER" | "MANAGER" }) =>
      api<void>(`/users/${userId}/role`, { method: "PATCH", body: { role } }),
    onSuccess: () => invalidate(keys.players),
  });
}

/** Admin permanently deletes a confirmed player's or manager's login; the roster entry becomes inactive. */
export function useDeleteAccount() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (userId: string) => api<void>(`/users/${userId}/account`, { method: "DELETE" }),
    onSuccess: () => invalidate(keys.players, keys.stats, keys.approvals, keys.sessions, keys.matches),
  });
}

// ---------- Sessions & attendance ----------

export function useSessions(params: { limit?: number; status?: SessionStatus } = {}) {
  return useQuery({
    queryKey: [...keys.sessions, "list", params],
    queryFn: () => api<Session[]>(`/sessions${qs({ ...params })}`),
    // Session status depends on the clock (scan window), so keep it fresh.
    refetchInterval: 60 * 1000,
  });
}

export interface SessionInput {
  date: string;
  startTime: string;
  endTime: string;
  type: Session["type"];
}

export function useSaveSession(id?: string) {
  const invalidate = useInvalidate();
  return useMutation({
    // Edits may send only the changed fields.
    mutationFn: (body: SessionInput | Partial<SessionInput>) =>
      api<Session>(id ? `/sessions/${id}` : "/sessions", { method: id ? "PATCH" : "POST", body: { ...body } }),
    // A new date moves the session in the trend and progress stats.
    onSuccess: () => (id ? invalidate(keys.sessions, keys.stats, keys.players, keys.approvals) : invalidate(keys.sessions, keys.approvals)),
  });
}

export function useDeleteSession() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/sessions/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidate(keys.sessions, keys.stats, keys.players),
  });
}

export function useSessionQr(id: string | null) {
  return useQuery({
    queryKey: [...keys.sessions, id, "qr"],
    queryFn: () => api<SessionQr>(`/sessions/${id}/qr`),
    enabled: Boolean(id),
    staleTime: Infinity,
  });
}

export function useSessionAttendance(id: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...keys.sessions, id, "attendance"],
    // `batch` is set for managers, who only see players from their own batch.
    queryFn: () => api<{ session: Session; records: AttendanceRecord[]; batch: string | null }>(`/sessions/${id}/attendance`),
    // Scans keep arriving while the session is live.
    refetchInterval: 15 * 1000,
  });
}

/** End, approve-all and finalize all refresh the same data. */
export function useSessionAction(action: "end" | "approve-all" | "finalize") {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api<unknown>(`/sessions/${id}/${action}`, { method: "POST" }),
    onSuccess: () => invalidate(keys.sessions, keys.players, keys.stats),
  });
}

export function useReviewAttendance() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ recordId, status }: { recordId: string; status: Exclude<AttendanceStatus, "PENDING"> }) =>
      api(`/attendance/${recordId}`, { method: "PATCH", body: { status } }),
    onSuccess: () => invalidate(keys.sessions, keys.players, keys.stats),
  });
}

export function useSetPlayerAttendance(sessionId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: { playerId: string; status: Exclude<AttendanceStatus, "PENDING"> }) =>
      api(`/sessions/${sessionId}/attendance`, { body }),
    onSuccess: () => invalidate(keys.sessions, keys.players, keys.stats),
  });
}

export interface CheckInPreview {
  session: Pick<Session, "id" | "type" | "status" | "startTime" | "endTime">;
  player: { name: string } | null;
  record: { id: string; status: AttendanceStatus; scannedAt: string | null; reportedPresent: boolean | null } | null;
  canCheckIn: boolean;
  reason: string | null;
}

/** Validates a scanned QR code and shows the session before the player confirms. */
export function useCheckInPreview(sessionId: string, token: string | null) {
  return useQuery({
    queryKey: [...keys.sessions, sessionId, "check-in", token],
    queryFn: () => api<CheckInPreview>(`/attend/${sessionId}${qs({ t: token })}`),
    enabled: Boolean(token),
  });
}

/** Checks the player in, or reports them absent with `present: false`. */
export function useAttend() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: { sessionId: string; token: string; present: boolean }) =>
      api<{ record: { id: string; status: AttendanceStatus; scannedAt: string; reportedPresent: boolean | null }; session: Pick<Session, "id" | "type" | "startTime" | "endTime">; player: { name: string } }>(
        "/attend",
        { body },
      ),
    onSuccess: () => invalidate(keys.sessions),
  });
}

// ---------- Tournaments & matches ----------

export function useTournaments(upcoming?: boolean) {
  return useQuery({
    queryKey: [...keys.tournaments, { upcoming }],
    queryFn: () => api<Tournament[]>(`/tournaments${qs({ upcoming })}`),
  });
}

export interface TournamentInput {
  name: string;
  venue?: string;
  startDate: string;
  endDate?: string | null;
  description?: string;
}

export function useSaveTournament(id?: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: TournamentInput) =>
      api<Tournament>(id ? `/tournaments/${id}` : "/tournaments", { method: id ? "PATCH" : "POST", body: { ...body } }),
    onSuccess: () => invalidate(keys.tournaments, keys.stats),
  });
}

export function useDeleteTournament() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/tournaments/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidate(keys.tournaments, keys.matches, keys.stats),
  });
}

export function useFriendlies() {
  return useQuery({ queryKey: [...keys.matches, "friendlies"], queryFn: () => api<Match[]>("/matches?friendlies=true") });
}

export interface MatchInput {
  tournamentId?: string | null;
  opponent: string;
  date: string;
  result?: Match["result"];
  scoreFor?: number | null;
  scoreAgainst?: number | null;
}

export function useSaveMatch(id?: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ tournamentId, ...body }: MatchInput) =>
      id
        ? api<Match>(`/matches/${id}`, { method: "PATCH", body: { ...body, ...(tournamentId !== undefined ? { tournamentId } : {}) } })
        : tournamentId
          ? api<Match>(`/tournaments/${tournamentId}/matches`, { body: { ...body } })
          : api<Match>("/matches", { body: { ...body } }),
    onSuccess: () => invalidate(keys.tournaments, keys.matches, keys.stats, keys.approvals),
  });
}

export function useMatchReport(id: string | null) {
  return useQuery({
    queryKey: [...keys.matches, id, "report"],
    queryFn: () => api<MatchReport>(`/matches/${id}`),
    enabled: Boolean(id),
  });
}

export interface MatchReportInput {
  appearances: { playerId: string; yellowCards: number; redCards: number }[];
  manOfTheMatchId: string | null;
}

/** Saving a report changes points, so refresh matches, players and stats. */
export function useSaveMatchReport(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: MatchReportInput) => api<MatchReport>(`/matches/${id}/report`, { method: "PUT", body: { ...body } }),
    onSuccess: () => invalidate(keys.matches, keys.tournaments, keys.players, keys.stats),
  });
}

export function useDeleteMatch() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/matches/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidate(keys.tournaments, keys.matches, keys.stats, keys.players),
  });
}

// ---------- Stats ----------

export function useDashboardStats() {
  return useQuery({ queryKey: [...keys.stats, "dashboard"], queryFn: () => api<DashboardStats>("/stats/dashboard") });
}

export function useAttendanceTrend(params: { groupBy?: "session" | "week"; limit?: number } = {}) {
  return useQuery({
    queryKey: [...keys.stats, "trend", params],
    queryFn: () => api<TrendPoint[]>(`/stats/attendance-trend${qs({ ...params })}`),
  });
}

export function usePointsTable() {
  return useQuery({
    queryKey: [...keys.stats, "points"],
    queryFn: () => api<{ rules: PointsRules; players: PointsRow[] }>("/stats/points"),
  });
}

export function useProgress(params: { from?: string; to?: string; atRiskThreshold?: number }) {
  return useQuery({
    queryKey: [...keys.stats, "progress", params],
    queryFn: () => api<ProgressStats>(`/stats/progress${qs({ ...params })}`),
  });
}
