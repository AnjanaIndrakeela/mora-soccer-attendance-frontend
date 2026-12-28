"use client";

import { useCurrentUser } from "@/components/app-shell";
import { ErrorState } from "@/components/empty-state";
import { MyPlayerStats } from "@/components/my-player-stats";
import { PageHeader } from "@/components/page-header";
import { ProfileCard } from "@/components/profile-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyProfile } from "@/lib/queries";

export default function ProfilePage() {
  const { user } = useCurrentUser();
  const hasProfile = Boolean(user?.playerId);
  const profile = useMyProfile(hasProfile);

  return (
    <>
      <PageHeader title="My profile" description={user?.email} />
      {!hasProfile ? (
        // Admin accounts aren't created through sign-up, so they first pick who they are on the roster.
        <MyPlayerStats />
      ) : profile.error ? (
        <ErrorState error={profile.error} onRetry={() => profile.refetch()} />
      ) : profile.data ? (
        <ProfileCard profile={profile.data} approvalRequired={user?.role !== "ADMIN"} />
      ) : (
        <Skeleton className="h-64" />
      )}
    </>
  );
}
