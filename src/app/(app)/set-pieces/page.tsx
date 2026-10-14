"use client";

import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";

type Row = { player: { id: string; name: string; position: string | null }; attempts: number; goals: number; saved: number; missed: number; blocked: number; cleared: number; conversion: number };
type Analytics = { goalkeeper: Row[]; specialists: Row[]; locations: { id: string; x: number; y: number; context: string; outcome: string; player: string; opponent: string }[]; penaltyZones: { zone: string; context: string; outcome: string }[]; recentEvents: { id: string; type: string; teamContext: string; outcome: string; ourPlayer: { name: string }; match: { opponent: string; date: string } }[] };

export default function SetPiecesPage() {
  const data = useQuery({ queryKey: ["set-piece-analytics"], queryFn: () => api<Analytics>("/stats/set-pieces") });
  if (data.isPending) return <Skeleton className="h-96" />;
  if (data.error || !data.data) return <p className="text-sm text-muted-foreground">Set-piece analytics could not be loaded.</p>;
  const d = data.data;
  return <>
    <PageHeader title="Set-piece analytics" description="Free kicks use saved pitch coordinates; penalties use a visual nine-zone goal selector." />
    <div className="grid gap-4 xl:grid-cols-2">
      <Summary title="Goalkeeper record" description="Events created for opponent set pieces, linked to our goalkeeper." rows={d.goalkeeper} />
      <Summary title="Set-piece specialists" description="Our players' free kicks and penalties." rows={d.specialists} />
    </div>
    <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
      <Card><CardHeader><CardTitle>Free-kick locations</CardTitle><CardDescription>Click locations recorded on the pitch; gold is our team and red is opponent activity.</CardDescription></CardHeader><CardContent><svg viewBox="0 0 600 400" className="w-full rounded-xl border bg-emerald-800"><rect x="12" y="12" width="576" height="376" fill="none" stroke="white" strokeWidth="3"/><line x1="300" y1="12" x2="300" y2="388" stroke="white" strokeWidth="3"/><circle cx="300" cy="200" r="55" fill="none" stroke="white" strokeWidth="3"/><rect x="12" y="110" width="75" height="180" fill="none" stroke="white" strokeWidth="3"/><rect x="513" y="110" width="75" height="180" fill="none" stroke="white" strokeWidth="3"/><rect x="12" y="155" width="28" height="90" fill="none" stroke="white" strokeWidth="3"/><rect x="560" y="155" width="28" height="90" fill="none" stroke="white" strokeWidth="3"/>{d.locations.map((p) => <circle key={p.id} cx={12 + p.x * 5.76} cy={12 + p.y * 3.76} r="7" fill={p.context === "OUR_TEAM" ? "#facc15" : "#fb7185"} stroke="white" strokeWidth="2"><title>{p.player} · {p.context} · {p.outcome} vs {p.opponent}</title></circle>)}</svg></CardContent></Card>
      <Card><CardHeader><CardTitle>Penalty zones</CardTitle><CardDescription>Attempt counts and results for each goal zone.</CardDescription></CardHeader><CardContent><div className="grid grid-cols-3 gap-2">{["TOP_LEFT", "TOP_CENTER", "TOP_RIGHT", "MIDDLE_LEFT", "CENTER", "MIDDLE_RIGHT", "BOTTOM_LEFT", "BOTTOM_CENTER", "BOTTOM_RIGHT"].map((zone) => { const rows = d.penaltyZones.filter((x) => x.zone === zone); return <div key={zone} className="flex min-h-20 flex-col justify-center rounded-lg border bg-muted/30 p-2 text-center"><span className="text-xs text-muted-foreground">{zone.replaceAll("_", " ")}</span><strong>{rows.length} attempts</strong><span className="text-xs">{rows.filter((x) => x.outcome === "GOAL").length} goals</span></div>; })}</div></CardContent></Card>
    </div>
    <Card><CardHeader><CardTitle>Recent set-piece events</CardTitle><CardDescription>{d.recentEvents.length} most recent saved events.</CardDescription></CardHeader><CardContent className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-2">Date</th><th className="p-2">Match</th><th className="p-2">Context</th><th className="p-2">Player</th><th className="p-2">Type</th><th className="p-2">Outcome</th></tr></thead><tbody>{d.recentEvents.map((event) => <tr key={event.id} className="border-b"><td className="p-2">{new Date(event.match.date).toLocaleDateString()}</td><td className="p-2">vs {event.match.opponent}</td><td className="p-2">{event.teamContext === "OUR_TEAM" ? "Our team" : "Opponent"}</td><td className="p-2">{event.ourPlayer.name}</td><td className="p-2">{event.type.replace("_", " ")}</td><td className="p-2">{event.outcome}</td></tr>)}</tbody></table>{!d.recentEvents.length && <p className="py-8 text-center text-sm text-muted-foreground">No set pieces recorded yet. Add them from Squad planner.</p>}</CardContent></Card>
  </>;
}

function Summary({ title, description, rows }: { title: string; description: string; rows: Row[] }) {
  return <Card><CardHeader><CardTitle>{title}</CardTitle><CardDescription>{description}</CardDescription></CardHeader><CardContent>{rows.length ? <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-2">Player</th><th className="p-2">Attempts</th><th className="p-2">Goals</th><th className="p-2">Saved</th><th className="p-2">Conversion</th></tr></thead><tbody>{rows.map((r) => <tr key={r.player.id} className="border-b"><td className="p-2">{r.player.name}<span className="ml-1 text-xs text-muted-foreground">{r.player.position}</span></td><td className="p-2">{r.attempts}</td><td className="p-2">{r.goals}</td><td className="p-2">{r.saved}</td><td className="p-2">{r.conversion}%</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No events recorded yet.</p>}</CardContent></Card>;
}
