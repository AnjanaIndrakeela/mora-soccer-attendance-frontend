"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { useCurrentUser } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, errorMessage, qs } from "@/lib/api";
import { usePlayers } from "@/lib/queries";
import type { Match } from "@/lib/types";

type Formation = "4-3-3" | "4-4-2" | "4-2-3-1";
type Candidate = { id: string; name: string; jerseyNumber: number | null; primaryPosition: string; score: number; form: number; coach: number; attendance: number | null; eligible: string[]; strengths: string[]; concerns: string[]; availability: string; availabilityReason: string | null };
type Slot = { position: string; player: Candidate | null; alternatives: Candidate[]; explanation?: string };
type PlanDraft = { key: string; starters: { playerId: string; position: string }[]; substitutes: string[]; overrideReason: string };
type AvailabilityValues = Record<string, { status: string; reason: string }>;
type Recommendation = { match: { id: string; opponent: string; date: string }; formation: Formation; starters: Slot[]; substitutes: Candidate[]; eligiblePlayers: Candidate[]; confidence: number; eligibleCount: number; excluded: { playerId: string; status: string; reason: string | null }[]; availability: { playerId: string; status: string; reason: string | null }[]; complete: boolean; savedPlan: { formation: string; starters: { playerId: string; position: string }[]; substitutes: string[]; overrideReason: string | null } | null };
const FORMATIONS: Formation[] = ["4-3-3", "4-4-2", "4-2-3-1"];
const AVAILABILITY = ["AVAILABLE", "DOUBTFUL", "INJURED", "SUSPENDED", "ACADEMIC", "PERSONAL", "OTHER"];
const ZONES = ["TOP_LEFT", "TOP_CENTER", "TOP_RIGHT", "MIDDLE_LEFT", "CENTER", "MIDDLE_RIGHT", "BOTTOM_LEFT", "BOTTOM_CENTER", "BOTTOM_RIGHT"];

export default function SquadPage() {
  const { isAdmin, isManager } = useCurrentUser();
  const canManage = isAdmin || isManager;
  const client = useQueryClient();
  const [selectedMatchId, setMatchId] = useState("");
  const [formation, setFormation] = useState<Formation>("4-3-3");
  const [planDraft, setPlanDraft] = useState<PlanDraft | null>(null);
  const [availabilityDraft, setAvailabilityDraft] = useState<{ matchId: string; values: AvailabilityValues } | null>(null);
  const [performances, setPerformances] = useState<Record<string, Record<string, string | boolean>>>({});
  const [event, setEvent] = useState({ teamContext: "OUR_TEAM", type: "FREE_KICK", ourPlayerId: "", xCoordinate: null as number | null, yCoordinate: null as number | null, shotZone: "", outcome: "GOAL" });
  const [positionChoices, setPositionChoices] = useState<Record<string, string[]>>({});
  const matches = useQuery({ queryKey: ["matches", "all"], queryFn: () => api<Match[]>("/matches?limit=200") });
  const matchId = selectedMatchId || matches.data?.[0]?.id || "";
  const playersQuery = usePlayers({ limit: 500 });
  const players = playersQuery.data?.items ?? [];
  const recommendation = useQuery({ queryKey: ["recommendation", matchId, formation], queryFn: () => api<Recommendation>(`/matches/${matchId}/recommendation${qs({ formation })}`), enabled: Boolean(matchId) });
  const squad = recommendation.data;
  const planKey = `${matchId}:${formation}`;
  const initialPlan = useMemo<PlanDraft>(() => {
    const saved = squad?.savedPlan?.formation === formation ? squad.savedPlan : null;
    return {
      key: planKey,
      starters: saved?.starters ?? squad?.starters.map((slot) => ({ playerId: slot.player?.id ?? "", position: slot.position })) ?? [],
      substitutes: saved?.substitutes ?? squad?.substitutes.map((p) => p.id) ?? [],
      overrideReason: saved?.overrideReason ?? "",
    };
  }, [formation, planKey, squad]);
  const plan = planDraft?.key === planKey ? planDraft : initialPlan;
  const availabilityDefaults = useMemo<AvailabilityValues>(() => Object.fromEntries(
    (squad?.availability ?? []).map((player) => [player.playerId, { status: player.status, reason: player.reason ?? "" }]),
  ), [squad]);
  const availability = availabilityDraft?.matchId === matchId ? availabilityDraft.values : availabilityDefaults;
  const updatePlan = (changes: Partial<Omit<PlanDraft, "key">>) =>
    setPlanDraft((current) => ({ ...(current?.key === planKey ? current : initialPlan), ...changes, key: planKey }));
  const updateAvailability = (playerId: string, changes: Partial<{ status: string; reason: string }>) =>
    setAvailabilityDraft((current) => {
      const values = current?.matchId === matchId ? current.values : availabilityDefaults;
      return { matchId, values: { ...values, [playerId]: { status: values[playerId]?.status ?? "AVAILABLE", reason: values[playerId]?.reason ?? "", ...changes } } };
    });

  const candidates = useMemo(() => {
    if (!squad) return [];
    return squad.eligiblePlayers;
  }, [squad]);
  const refresh = () => client.invalidateQueries({ queryKey: ["recommendation", matchId] });
  async function savePlan() {
    if (plan.starters.length !== 11) return toast.error("Choose a player for every starting position");
    try {
      await api(`/matches/${matchId}/squad`, { method: "PUT", body: { formation, starters: plan.starters, substitutes: plan.substitutes, overrideReason: plan.overrideReason || null } });
      toast.success("Squad saved");
      refresh();
    } catch (error) { toast.error(errorMessage(error)); }
  }
  async function saveAvailability() {
    try {
      await api(`/matches/${matchId}/availability`, { method: "PUT", body: { players: players.map((p) => ({ playerId: p.id, status: availability[p.id]?.status ?? "AVAILABLE", reason: availability[p.id]?.reason || null })) } });
      toast.success("Availability saved");
      refresh();
    } catch (error) { toast.error(errorMessage(error)); }
  }
  async function savePositions(playerId: string) {
    try {
      const positions = positionChoices[playerId];
      if (!positions?.length) return toast.error("Choose at least one position");
      await api(`/players/${playerId}/positions`, { method: "PUT", body: { positions } });
      toast.success("Player positions saved");
      refresh();
      client.invalidateQueries({ queryKey: ["players"] });
    } catch (error) { toast.error(errorMessage(error)); }
  }
  async function savePerformances() {
    try {
      await api(`/matches/${matchId}/performances`, { method: "PUT", body: { performances: players.filter((p) => performances[p.id]?.played).map((p) => ({ playerId: p.id, started: Boolean(performances[p.id]?.started), substitute: !performances[p.id]?.started, minutes: Number(performances[p.id]?.minutes ?? 0), goals: Number(performances[p.id]?.goals ?? 0), shots: Number(performances[p.id]?.shots ?? 0), shotsOnTarget: Number(performances[p.id]?.shotsOnTarget ?? 0), yellowCards: Number(performances[p.id]?.yellowCards ?? 0), redCards: Number(performances[p.id]?.redCards ?? 0), coachRating: performances[p.id]?.coachRating ? Number(performances[p.id]?.coachRating) : null })) } });
      toast.success("Match performance saved");
      refresh();
    } catch (error) { toast.error(errorMessage(error)); }
  }
  async function saveEvent(e: FormEvent) {
    e.preventDefault();
    try {
      await api(`/matches/${matchId}/set-pieces`, { body: { ...event, xCoordinate: event.xCoordinate, yCoordinate: event.yCoordinate, shotZone: event.shotZone || null } });
      toast.success("Set piece saved");
      setEvent((old) => ({ ...old, xCoordinate: null, yCoordinate: null, shotZone: "" }));
    } catch (error) { toast.error(errorMessage(error)); }
  }
  const updateStat = (playerId: string, field: string, value: string | boolean) => setPerformances((old) => ({ ...old, [playerId]: { ...old[playerId], played: true, [field]: value } }));

  return <>
    <PageHeader title="Squad planner" description="Prepare an explainable match squad from player form, positions, attendance and availability." />
    <Card><CardContent className="flex flex-wrap items-end gap-4 pt-5">
      <label className="grid gap-1 text-sm font-medium">Match<select className="h-9 min-w-56 rounded-lg border border-input bg-background px-3" value={matchId} onChange={(e) => setMatchId(e.target.value)}>{(matches.data ?? []).map((m) => <option key={m.id} value={m.id}>vs {m.opponent} · {new Date(m.date).toLocaleDateString()}</option>)}</select></label>
      <label className="grid gap-1 text-sm font-medium">Formation<select className="h-9 rounded-lg border border-input bg-background px-3" value={formation} onChange={(e) => setFormation(e.target.value as Formation)}>{FORMATIONS.map((f) => <option key={f}>{f}</option>)}</select></label>
      {squad && <span className="pb-2 text-sm text-muted-foreground">{squad.eligibleCount} eligible · {squad.confidence}% position coverage</span>}
    </CardContent></Card>
    {!matchId ? <Card><CardContent className="py-10 text-center text-muted-foreground">Create a match in Tournaments to start planning a squad.</CardContent></Card> : <>
      <Card><CardHeader><CardTitle>{squad?.savedPlan?.formation === formation ? "Approved starting XI" : "Recommended starting XI"}</CardTitle><CardDescription>Position fit, role-based performance, recent form and training attendance inform each choice. Existing participation points are separate.</CardDescription></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {squad?.starters.map((slot, index) => {
          const selected = plan.starters[index]?.playerId ?? slot.player?.id ?? "";
          const options = [...new Map([...candidates, ...(slot.player ? [slot.player] : []), ...slot.alternatives].map((p) => [p.id, p])).values()];
          return <div key={`${slot.position}-${index}`} className="rounded-xl border p-3"><div className="mb-2 flex items-center justify-between"><strong>{slot.position}</strong><span className="text-xs text-muted-foreground">{slot.player?.score ?? "—"}/100</span></div>
            <select disabled={!canManage} className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm" value={selected} onChange={(e) => { const next = [...plan.starters]; next[index] = { playerId: e.target.value, position: slot.position }; updatePlan({ starters: next }); }}>
              <option value="">No compatible player</option>{options.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.primaryPosition ?? p.eligible[0] ?? "position missing"} · {p.score}</option>)}
            </select><p className="mt-2 text-xs text-muted-foreground">{selected === slot.player?.id ? slot.explanation : "Coach selection"}</p>{slot.player?.strengths.length ? <p className="mt-1 text-xs text-emerald-700">Strengths: {slot.player.strengths.join(" · ")}</p> : null}{slot.player?.concerns.length ? <p className="mt-1 text-xs text-amber-700">Concerns: {slot.player.concerns.join(" · ")}</p> : null}{slot.player?.availability === "DOUBTFUL" && <p className="mt-1 text-xs text-amber-600">Doubtful: {slot.player.availabilityReason || "availability uncertain"}</p>}
          </div>;
        })}
      </CardContent><CardContent className="grid gap-4 border-t pt-4 md:grid-cols-[1fr_auto]">
        <div><h3 className="mb-2 font-semibold">Substitutes · up to 14</h3><div className="flex flex-wrap gap-2">{(squad?.substitutes ?? []).map((p) => { const checked = plan.substitutes.includes(p.id); return <label key={p.id} className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm"><input type="checkbox" disabled={!canManage} checked={checked} onChange={(e) => updatePlan({ substitutes: e.target.checked ? [...plan.substitutes, p.id].slice(0, 14) : plan.substitutes.filter((id) => id !== p.id) })} />{p.name}<span className="text-muted-foreground">{p.primaryPosition || p.eligible[0]} · {p.score}</span></label>; })}</div></div>
        {canManage && <div className="flex min-w-52 flex-col gap-2"><Input value={plan.overrideReason} onChange={(e) => updatePlan({ overrideReason: e.target.value })} placeholder="Reason for coach changes (optional)" /><Button onClick={savePlan}>Approve and save squad</Button></div>}
      </CardContent></Card>
      {squad?.excluded.length ? <p className="text-sm text-muted-foreground">{squad.excluded.length} player(s) excluded by availability status.</p> : null}
      {canManage && <div className="grid gap-4 xl:grid-cols-2">
        <Card><CardHeader><CardTitle>Match availability</CardTitle><CardDescription>Only available and doubtful players are considered for recommendations.</CardDescription></CardHeader><CardContent className="flex flex-col gap-2">{players.map((p) => <div key={p.id} className="grid grid-cols-[1fr_140px_1fr] items-center gap-2"><span className="truncate text-sm">{p.name}</span><select className="h-8 rounded-md border bg-background px-2 text-sm" value={availability[p.id]?.status ?? "AVAILABLE"} onChange={(e) => updateAvailability(p.id, { status: e.target.value })}>{AVAILABILITY.map((s) => <option key={s}>{s}</option>)}</select><Input aria-label={`${p.name} availability reason`} placeholder="Reason (optional)" value={availability[p.id]?.reason ?? ""} onChange={(e) => updateAvailability(p.id, { reason: e.target.value })} /></div>)}<Button className="mt-2 self-end" onClick={saveAvailability}>Save availability</Button></CardContent></Card>
        <Card><CardHeader><CardTitle>Player positions</CardTitle><CardDescription>Choose a primary position first, then add secondary positions. The original primary stays selected when you add another role.</CardDescription></CardHeader><CardContent className="flex flex-col gap-3">{players.map((p) => <div key={p.id} className="grid grid-cols-[minmax(90px,1fr)_minmax(150px,2fr)_auto] items-center gap-2"><span className="truncate text-sm">{p.name}<span className="block text-xs text-muted-foreground">Primary: {positionChoices[p.id]?.[0] ?? (["GK", "CB", "LB", "RB", "DM", "CM", "AM", "LW", "RW", "ST"].includes(p.position ?? "") ? p.position : "Not set")}</span></span><select multiple aria-label={`${p.name} positions; first selected position is primary`} className="h-20 rounded-md border bg-background px-2 text-sm" value={positionChoices[p.id] ?? (p.position && ["GK", "CB", "LB", "RB", "DM", "CM", "AM", "LW", "RW", "ST"].includes(p.position) ? [p.position] : [])} onChange={(e) => setPositionChoices((old) => { const selected = Array.from(e.target.selectedOptions).map((o) => o.value); const previousPrimary = old[p.id]?.[0] ?? (p.position && selected.includes(p.position) ? p.position : ""); const primary = selected.includes(previousPrimary) ? previousPrimary : selected[0]; return { ...old, [p.id]: primary ? [primary, ...selected.filter((position) => position !== primary)] : [] }; })}>{["GK", "CB", "LB", "RB", "DM", "CM", "AM", "LW", "RW", "ST"].map((position) => <option key={position} value={position}>{position}</option>)}</select><Button variant="outline" size="sm" onClick={() => savePositions(p.id)}>Save</Button></div>)}</CardContent></Card>
        <Card><CardHeader><CardTitle>Post-match player statistics</CardTitle><CardDescription>Coach rating is a major signal; enter only stats your team can collect reliably.</CardDescription></CardHeader><CardContent className="overflow-x-auto"><table className="w-full min-w-[730px] text-xs"><thead><tr>{["Played", "Player", "Start", "Mins", "Goals", "Shots", "On target", "YC", "RC", "Coach /10"].map((h) => <th key={h} className="p-1 text-left">{h}</th>)}</tr></thead><tbody>{players.map((p) => <tr key={p.id} className="border-t"><td className="p-1"><input type="checkbox" checked={Boolean(performances[p.id]?.played)} onChange={(e) => setPerformances((old) => ({ ...old, [p.id]: { ...old[p.id], played: e.target.checked } }))} /></td><td className="p-1">{p.name}</td><td className="p-1"><input type="checkbox" checked={Boolean(performances[p.id]?.started)} onChange={(e) => updateStat(p.id, "started", e.target.checked)} /></td>{["minutes", "goals", "shots", "shotsOnTarget", "yellowCards", "redCards", "coachRating"].map((f) => <td key={f} className="p-1"><Input type="number" min="0" max={f === "coachRating" ? 10 : undefined} className="h-7 w-16 px-1" value={String(performances[p.id]?.[f] ?? "")} onChange={(e) => updateStat(p.id, f, e.target.value)} /></td>)}</tr>)}</tbody></table><Button className="mt-3" onClick={savePerformances}>Save match report</Button></CardContent></Card>
      </div>}
      {canManage && <Card><CardHeader><CardTitle>Set-piece entry</CardTitle><CardDescription>Events always reference one of your players. No opponent player records are created.</CardDescription></CardHeader><CardContent><form onSubmit={saveEvent} className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className="grid content-start gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm">Team context<select className="h-9 rounded-md border bg-background px-2" value={event.teamContext} onChange={(e) => setEvent({ ...event, teamContext: e.target.value })}><option value="OUR_TEAM">Our team</option><option value="OPPONENT">Opponent</option></select></label><label className="grid gap-1 text-sm">Set piece<select className="h-9 rounded-md border bg-background px-2" value={event.type} onChange={(e) => setEvent({ ...event, type: e.target.value, xCoordinate: null, yCoordinate: null, shotZone: "" })}><option value="FREE_KICK">Free kick</option><option value="PENALTY">Penalty</option></select></label><label className="grid gap-1 text-sm sm:col-span-2">{event.teamContext === "OUR_TEAM" ? "Taker" : "Our goalkeeper"}<select required className="h-9 rounded-md border bg-background px-2" value={event.ourPlayerId} onChange={(e) => setEvent({ ...event, ourPlayerId: e.target.value })}><option value="">Choose player</option>{players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="grid gap-1 text-sm sm:col-span-2">Outcome<select className="h-9 rounded-md border bg-background px-2" value={event.outcome} onChange={(e) => setEvent({ ...event, outcome: e.target.value })}>{["GOAL", "SAVED", "MISSED", "BLOCKED", "CLEARED"].map((x) => <option key={x}>{x}</option>)}</select></label>
          {event.type === "FREE_KICK" ? <><p className="text-sm text-muted-foreground sm:col-span-2">Click the pitch to record the location (0–100 coordinates).</p><Button type="submit" disabled={event.xCoordinate === null}>Record free kick</Button></> : <><div className="grid grid-cols-3 gap-1 sm:col-span-2">{ZONES.map((zone) => <button type="button" key={zone} onClick={() => setEvent({ ...event, shotZone: zone })} className={`min-h-12 rounded border text-xs ${event.shotZone === zone ? "bg-primary text-primary-foreground" : "bg-muted/40"}`}>{zone.replaceAll("_", " ")}</button>)}</div><Button type="submit" disabled={!event.shotZone}>Record penalty</Button></>}
        </div>
        {event.type === "FREE_KICK" && <svg viewBox="0 0 600 400" role="button" aria-label="Select free kick location on pitch" onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); setEvent({ ...event, xCoordinate: Math.round(((e.clientX - b.left) / b.width) * 100), yCoordinate: Math.round(((e.clientY - b.top) / b.height) * 100) }); }} className="w-full cursor-crosshair rounded-xl border bg-emerald-800"><rect x="12" y="12" width="576" height="376" fill="none" stroke="white" strokeWidth="3"/><line x1="300" y1="12" x2="300" y2="388" stroke="white" strokeWidth="3"/><circle cx="300" cy="200" r="55" fill="none" stroke="white" strokeWidth="3"/><rect x="12" y="110" width="75" height="180" fill="none" stroke="white" strokeWidth="3"/><rect x="513" y="110" width="75" height="180" fill="none" stroke="white" strokeWidth="3"/><rect x="12" y="155" width="28" height="90" fill="none" stroke="white" strokeWidth="3"/><rect x="560" y="155" width="28" height="90" fill="none" stroke="white" strokeWidth="3"/>{event.xCoordinate !== null && event.yCoordinate !== null && <circle cx={12 + event.xCoordinate * 5.76} cy={12 + event.yCoordinate * 3.76} r="8" fill="#facc15" stroke="white" strokeWidth="2"/>}</svg>}
      </form></CardContent></Card>}
    </>}
  </>;
}
