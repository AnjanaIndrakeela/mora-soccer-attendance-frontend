"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { PlayerAvatar } from "@/components/player-avatar";
import { MyProfileFormDialog } from "@/components/player-form-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPlainDate, positionLabel } from "@/lib/format";
import type { MyProfile } from "@/lib/types";

/** The signed-in user's own details, with an edit form when they may change them. */
export function ProfileCard({ profile }: { profile: MyProfile }) {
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
        <dl className="grid gap-3 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
      <MyProfileFormDialog open={editing} onOpenChange={setEditing} profile={profile} />
    </Card>
  );
}
