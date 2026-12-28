"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { PlayerAvatar } from "@/components/player-avatar";
import { MyProfileFormDialog } from "@/components/player-form-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPlainDate, positionLabel } from "@/lib/format";
import type { MyProfile } from "@/lib/types";

/** The signed-in user's own details, with an edit form when they may change them. */
export function ProfileCard({ profile, approvalRequired }: { profile: MyProfile; approvalRequired: boolean }) {
  const [editing, setEditing] = useState(false);
  const rows: [string, string][] = [
    ["Index number", profile.indexNo],
    ["Batch", profile.batch ?? "Not set"],
    ["Jersey number", profile.jerseyNumber == null ? "Not set" : `#${profile.jerseyNumber}`],
    ["Playing position", positionLabel(profile.positions.find((p) => p.isPrimary)?.position ?? profile.position)],
    ["Birthday", profile.birthday ? formatPlainDate(profile.birthday) : "Not set"],
    ["Contact number", profile.contactNo ?? "Not set"],
    ["Height", profile.heightCm ? `${profile.heightCm} cm` : "Not set"],
    ["Weight", profile.weightKg ? `${profile.weightKg} kg` : "Not set"],
    ["Faculty", profile.faculty ?? "Not set"],
    ["Department", profile.department ?? "Not set"],
  ];
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-4">
          <PlayerAvatar player={profile} className="size-16" />
          <div>
            <CardTitle>{profile.name}</CardTitle>
            <CardDescription>Your player profile</CardDescription>
          </div>
        </div>
        {profile.canEdit && (
          <CardAction>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil />
              Edit profile
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {approvalRequired && profile.latestProfileChange?.approvalStatus === "PENDING" && (
          <div className="mb-5 rounded-lg border border-status-warning/40 bg-status-warning/10 p-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge variant="secondary">Waiting for admin approval</Badge>
              <span className="text-xs text-muted-foreground">Your current profile remains active until these changes are approved.</span>
            </div>
            <ul className="grid gap-x-5 gap-y-1 text-sm sm:grid-cols-2">
              {Object.entries(profile.latestProfileChange.proposed).map(([key, value]) => (
                <li key={key}>
                  <span className="text-muted-foreground">{({ name: "Full name", jerseyNumber: "Jersey number", position: "Playing position", heightCm: "Height", weightKg: "Weight", birthday: "Birthday", department: "Department", faculty: "Faculty", contactNo: "Contact number", profilePicUrl: "Profile photo" } as Record<string, string>)[key] ?? key}: </span>
                  {key === "profilePicUrl" ? (value ? "Photo updated" : "Photo removal requested") : value == null || value === "" ? "Not set" : String(value)}
                </li>
              ))}
            </ul>
          </div>
        )}
        {approvalRequired && profile.latestProfileChange?.approvalStatus === "REJECTED" && (
          <div className="mb-5 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
            <strong>Your profile change request was rejected.</strong>
            {profile.latestProfileChange.rejectionReason && <p className="mt-1 text-muted-foreground">Admin: {profile.latestProfileChange.rejectionReason}</p>}
            <p className="mt-1 text-muted-foreground">Your saved profile is unchanged. You can edit and submit a new request.</p>
          </div>
        )}
        <dl className="grid gap-3 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
      <MyProfileFormDialog open={editing} onOpenChange={setEditing} profile={profile} approvalRequired={approvalRequired} />
    </Card>
  );
}
