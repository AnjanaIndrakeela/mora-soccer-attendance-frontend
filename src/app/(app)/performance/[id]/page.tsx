"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";

type Profile = { player: { id: string; name: string; position: string | null; positions: { position: string; isPrimary: boolean }[] }; totals: { appearances: number; minutes: number; goals: number; shots: number; shotsOnTarget: number; yellowCards: number; redCards: number }; score: { score: number; coach: number; discipline: number }; recentForm: { last3: number; last5: number; last10: number; season: number }; attendance: { percent: number | null } | null; ratingTrend: { date: string; rating: number }[]; setPieces: { id: string; teamContext: string; type: string; shotZone: string | null; outcome: string; match: { opponent: string; date: string } }[] };

export default function PlayerPerformancePage() {
  const { id } = useParams<{ id: string }>();
  const profile = useQuery({ queryKey: ["player-performance", id], queryFn: () => api<Profile>(`/players/${id}/performance`), enabled: Boolean(id) });
  if (profile.isPending) return <Skeleton className="h-96" />;
  if (profile.error || !profile.data) return <p className="text-sm text-muted-foreground">Player performance could not be loaded.</p>;
  const p = profile.data;
  const stats = [["Performance score", `${p.score.score}/100`], ["Appearances", p.totals.appearances], ["Minutes", p.totals.minutes], ["Goals", p.totals.goals], ["Shots on target", p.totals.shotsOnTarget], ["Attendance", p.attendance?.percent == null ? "No data" : `${p.attendance.percent}%`]];
  return <>
    <PageHeader title={`${p.player.name} · Performance`} description={`Position profile: ${p.player.positions.map((x) => `${x.position}${x.isPrimary ? " (primary)" : ""}`).join(", ") || p.player.position || "Not set"}`} />
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{stats.map(([label, value]) => <Card key={label}><CardHeader className="pb-2"><CardDescription>{label}</CardDescription><CardTitle className="text-2xl">{value}</CardTitle></CardHeader></Card>)}</div>
    <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHeader><CardTitle>Recent form</CardTitle><CardDescription>Rolling performance scores from match-by-match records.</CardDescription></CardHeader><CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Object.entries(p.recentForm).map(([label, value]) => <div key={label} className="rounded-lg bg-muted/50 p-3"><div className="text-xs text-muted-foreground">{label.replace("last", "Last ")}</div><div className="mt-1 text-xl font-semibold">{value}</div></div>)}</CardContent></Card>
      <Card><CardHeader><CardTitle>Coach rating trend</CardTitle><CardDescription>Individual post-match ratings on the 1–10 scale.</CardDescription></CardHeader><CardContent className="flex min-h-32 items-end gap-2">{p.ratingTrend.length ? p.ratingTrend.map((x, i) => <div key={`${x.date}-${i}`} className="flex flex-1 flex-col items-center gap-1"><span className="text-xs">{x.rating}</span><div className="w-full rounded-t bg-primary/75" style={{ height: `${x.rating * 9}px` }} /><span className="text-[10px] text-muted-foreground">{new Date(x.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span></div>) : <p className="text-sm text-muted-foreground">No coach ratings recorded yet.</p>}</CardContent></Card>
    </div>
    <Card><CardHeader><CardTitle>Discipline and set-piece record</CardTitle><CardDescription>Attendance is shown as training consistency; it does not affect the club points leaderboard.</CardDescription></CardHeader><CardContent><div className="mb-3 flex gap-6 text-sm"><span>Yellow cards: <strong>{p.totals.yellowCards}</strong></span><span>Red cards: <strong>{p.totals.redCards}</strong></span><span>Set-piece events: <strong>{p.setPieces.length}</strong></span></div>{p.setPieces.length ? <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-2">Match</th><th className="p-2">Context</th><th className="p-2">Type</th><th className="p-2">Location</th><th className="p-2">Outcome</th></tr></thead><tbody>{p.setPieces.map((event) => <tr key={event.id} className="border-b"><td className="p-2">vs {event.match.opponent}</td><td className="p-2">{event.teamContext === "OUR_TEAM" ? "Our team" : "Opponent"}</td><td className="p-2">{event.type.replace("_", " ")}</td><td className="p-2">{event.shotZone?.replaceAll("_", " ") ?? "Pitch location recorded"}</td><td className="p-2">{event.outcome}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No set-piece events recorded.</p>}</CardContent></Card>
  </>;
}
