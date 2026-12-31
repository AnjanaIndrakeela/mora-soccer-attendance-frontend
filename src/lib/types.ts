export type Role = "ADMIN" | "MANAGER" | "PLAYER";
export type SessionType = "PRACTICE" | "FITNESS" | "MATCH_PREP" | "OTHER";
export type SessionStatus = "SCHEDULED" | "ACTIVE" | "ENDED" | "FINALIZED";
export type AttendanceStatus = "PENDING" | "APPROVED" | "REJECTED" | "ABSENT";
export type MatchResult = "WIN" | "DRAW" | "LOSS";
/** Manager-created sessions and matches wait for an admin; admin-created ones start APPROVED. */
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type BatchListStatus = "SUBMITTED" | "APPROVED" | "REJECTED";

export interface PlayerSummary {
  id: string;
  name: string;
  indexNo?: string;
  jerseyNumber: number | null;
  profilePicUrl: string | null;
}

export interface User {
  id: string;
  email: string;
  role: Role;
  playerId: string | null;
  playerConfirmedAt: string | null;
  createdAt: string;
  player: (PlayerSummary & { batch: string | null }) | null;
}

export interface AttendanceSummary {
  approved: number;
  total: number;
  percent: number | null;
}

export interface PointsSummary {
  appearances: number;
  manOfTheMatch: number;
  yellowCards: number;
  redCards: number;
  practicesAttended: number;
  points: number;
}

export interface PointsRules {
  appearance: number;
  manOfTheMatch: number;
  yellowCard: number;
  redCard: number;
  practiceAttended: number;
}

export interface Player extends PlayerSummary {
  position: string | null;
  heightCm: number | null;
  weightKg: number | null;
  batch: string | null;
  department: string | null;
  faculty: string | null;
  isActive: boolean;
  joinedAt: string;
  // Only present for admins and the player themselves.
  birthday?: string | null;
  contactNo?: string | null;
  attendance: AttendanceSummary;
  points: PointsSummary;
}

export interface PlayerMatch {
  id: string;
  opponent: string;
  date: string;
  result: MatchResult | null;
  scoreFor: number | null;
  scoreAgainst: number | null;
  tournament: { id: string; name: string } | null;
  yellowCards: number;
  redCards: number;
  manOfTheMatch: boolean;
  points: number;
}

export interface PlayerDetail extends Player {
  isManager: boolean;
  /** Only present for admins; null when nobody has signed up with this roster entry. */
  account?: { id: string; email: string; role: Role; confirmed: boolean } | null;
  matchHistory: PlayerMatch[];
  recentAttendance: {
    id: string;
    status: AttendanceStatus;
    scannedAt: string | null;
    session: { id: string; date: string; type: SessionType; startTime: string };
  }[];
}

export interface PendingClaim {
  id: string;
  email: string;
  createdAt: string;
  player: PlayerSummary & {
    indexNo: string;
    position: string | null;
    birthday: string | null;
    batch: string | null;
    /** True when the sign-up created this roster entry; false when it claimed one an admin added. */
    selfRegistered: boolean;
  };
}

/** A roster entry without an account (GET /me/player-options). */
export interface PlayerOption {
  id: string;
  name: string;
  indexNo: string;
  jerseyNumber: number | null;
  batch: string | null;
}

/** The signed-in player's own roster entry (GET /me/profile). */
export interface MyProfile {
  id: string;
  name: string;
  indexNo: string;
  jerseyNumber: number | null;
  position: string | null;
  heightCm: number | null;
  weightKg: number | null;
  birthday: string | null;
  batch: string | null;
  department: string | null;
  faculty: string | null;
  contactNo: string | null;
  profilePicUrl: string | null;
  isActive: boolean;
  joinedAt: string;
  positions: { position: string; isPrimary: boolean }[];
  confirmed: boolean;
  /** False while claiming an entry an admin added: it can be edited once the claim is confirmed. */
  canEdit: boolean;
  latestProfileChange: { id: string; proposed: Record<string, unknown>; submittedAt: string; approvalStatus: ApprovalStatus; rejectionReason: string | null } | null;
}

/** A confirmed player's home page (GET /me/home). */
export interface MyHome {
  attendance: AttendanceSummary | null;
  upcomingSessions: {
    id: string;
    type: SessionType;
    date: string;
    startTime: string;
    endTime: string;
    status: SessionStatus;
    myStatus: AttendanceStatus | null;
  }[];
  recentSessions: { id: string; type: SessionType; startTime: string; endTime: string; myStatus: AttendanceStatus }[];
  upcomingMatches: { id: string; opponent: string; date: string; tournament: { id: string; name: string; venue: string | null } | null }[];
  /** Missing when the backend is older than this page. */
  upcomingTournaments?: Pick<Tournament, "id" | "name" | "venue" | "startDate" | "endDate">[];
  unreadNotifications: number;
}

export type NotificationKind = "SESSION_CREATED" | "SESSION_UPDATED" | "SESSION_CANCELLED" | "MATCH_CREATED";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  sessionId: string | null;
  matchId: string | null;
  /** Match notices: the opponent. startTime is the kick-off. */
  opponent: string | null;
  sessionType: SessionType | null;
  startTime: string | null;
  endTime: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface Session {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  type: SessionType;
  status: SessionStatus;
  createdById: string | null;
  approvalStatus: ApprovalStatus;
  rejectionReason: string | null;
  counts: Record<AttendanceStatus, number>;
  attendancePercent: number | null;
}

export interface SessionQr {
  url: string;
  pngDataUrl: string;
  svg: string;
  status: SessionStatus;
  startTime: string;
  endTime: string;
}

export interface AttendanceRecord {
  id: string;
  status: AttendanceStatus;
  reportedPresent: boolean | null;
  specialNote: string | null;
  googleFormResponseId: string | null;
  scannedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: { id: string; email: string } | null;
  player: PlayerSummary & { batch: string | null; position: string | null };
}

export interface Match {
  id: string;
  tournamentId: string | null;
  opponent: string;
  date: string;
  result: MatchResult | null;
  scoreFor: number | null;
  scoreAgainst: number | null;
  approvalStatus: ApprovalStatus;
  rejectionReason: string | null;
  tournament?: { id: string; name: string } | null;
  manOfTheMatch?: { id: string; name: string; profilePicUrl: string | null } | null;
  _count?: { appearances: number };
}

export interface MatchAppearance {
  yellowCards: number;
  redCards: number;
  player: PlayerSummary & { position: string | null };
}

export interface MatchReport extends Match {
  appearances: MatchAppearance[];
}

export interface PointsRow extends PointsSummary {
  id: string;
  attendance: AttendanceSummary;
  name: string;
  jerseyNumber: number | null;
  profilePicUrl: string | null;
  position: string | null;
  batch: string | null;
}

export interface Tournament {
  id: string;
  name: string;
  venue: string | null;
  startDate: string;
  endDate: string | null;
  description: string | null;
  matches: Match[];
}

export interface DashboardStats {
  totalPlayers: number;
  totalSessions: number;
  totalMatches: number;
  nextTournament: Omit<Tournament, "matches" | "description"> | null;
  attendance: { APPROVED: number; REJECTED: number; ABSENT: number; total: number; percent: number | null };
}

export interface TrendPoint {
  date: string;
  sessionId: string | null;
  type: SessionType | null;
  approved: number;
  total: number;
  percent: number | null;
}

export interface GroupStat {
  key: string;
  approved: number;
  total: number;
  percent: number | null;
}

export interface PlayerStat extends AttendanceSummary {
  id: string;
  name: string;
  jerseyNumber: number | null;
  profilePicUrl: string | null;
  batch: string | null;
  position: string | null;
}

export interface ProgressStats {
  trend: TrendPoint[];
  byType: GroupStat[];
  byBatch: GroupStat[];
  byPosition: GroupStat[];
  perPlayer: PlayerStat[];
  atRisk: PlayerStat[];
  atRiskThreshold: number;
  streaks: { playerId: string; name: string; current: number; longest: number }[];
  matchRecord: { WIN: number; DRAW: number; LOSS: number; goalsFor: number; goalsAgainst: number };
}

/** Who asked for a session or match, and where the request stands. */
interface RequestInfo {
  id: string;
  approvalStatus: ApprovalStatus;
  rejectionReason: string | null;
  approvalReviewedAt: string | null;
  createdAt: string;
  createdBy: { id: string; email: string; player: { name: string; batch: string | null } | null } | null;
}

export interface BatchList {
  id: string;
  sessionId: string;
  batch: string;
  status: BatchListStatus;
  note: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

/** GET /approvals: everything waiting for an admin, or a manager's own requests and batch. */
export interface Approvals {
  /** The manager's batch; null for an admin. */
  batch: string | null;
  sessions: (RequestInfo & { type: SessionType; date: string; startTime: string; endTime: string })[];
  matches: (RequestInfo & { opponent: string; date: string; tournament: { id: string; name: string } | null })[];
  batchLists: (BatchList & {
    session: { id: string; type: SessionType; startTime: string; endTime: string; status: SessionStatus };
    submittedBy: { id: string; email: string; player: { name: string } | null } | null;
  })[];
  pendingSignUps: number;
  profileChanges: ProfileChangeRequest[];
}

export interface ProfileChangeRequest {
  id: string;
  proposed: Record<string, unknown>;
  submittedAt: string;
  player: {
    id: string;
    name: string;
    indexNo: string;
    jerseyNumber: number | null;
    position: string | null;
    heightCm: number | null;
    weightKg: number | null;
    birthday: string | null;
    batch: string | null;
    department: string | null;
    faculty: string | null;
    contactNo: string | null;
    profilePicUrl: string | null;
    user: { email: string } | null;
  };
}

/** GET /sessions/:id/batch-lists: each batch's attendance for one session and its list's status. */
export interface SessionBatchLists {
  sessionStatus: SessionStatus;
  batches: {
    /** Null groups players without a batch. */
    batch: string | null;
    batchKey: string | null;
    counts: Record<AttendanceStatus, number> & { noRecord: number; players: number };
    list: (BatchList & { submittedBy: { email: string } | null; reviewedBy: { email: string } | null }) | null;
  }[];
}
