import Link from "next/link";
import { Settings } from "lucide-react";
import { getProfilePageData } from "@/db/queries/profile";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProfileOverviewCard } from "@/components/profile/ProfileOverviewCard";
import { ProfileRecordsCard } from "@/components/profile/ProfileRecordsCard";
import { ProfileTab } from "@/components/settings/ProfileTab";
import { ZonesThresholdsTab } from "@/components/settings/ZonesThresholdsTab";
import { ThresholdHistoryList } from "@/components/settings/ThresholdHistoryList";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const defaultTab =
    params.tab === "zones" || params.tab === "metrics" ? params.tab : "records";
  const data = await getProfilePageData();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-widest text-[#7f6eb8] dark:text-[#c4b5fd]">
            Athlète
          </p>
          <h1 className="text-xl font-extrabold tracking-tight">Profil &amp; Seuils</h1>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/settings">
            <Settings className="h-3.5 w-3.5" />
            Réglages avancés
          </Link>
        </Button>
      </div>

      <ProfileOverviewCard
        profile={data.profile}
        today={data.today}
        currentWeightKg={data.currentWeightKg}
        latestWeightDate={data.latestWeightDate}
        totalCompletedWorkouts={data.totalCompletedWorkouts}
      />

      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="records">Records personnels (PRs)</TabsTrigger>
          <TabsTrigger value="zones">Zones &amp; Seuils 3Z</TabsTrigger>
          <TabsTrigger value="metrics">Métriques &amp; Objectif</TabsTrigger>
        </TabsList>

        <TabsContent value="records">
          <ProfileRecordsCard
            records={data.records}
            suggestions={data.suggestions}
          />
        </TabsContent>

        <TabsContent value="zones" className="space-y-4">
          <ZonesThresholdsTab profile={data.profile} />
          <ThresholdHistoryList history={data.history} />
        </TabsContent>

        <TabsContent value="metrics">
          <ProfileTab profile={data.profile} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
