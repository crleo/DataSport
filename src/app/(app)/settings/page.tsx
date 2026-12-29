import {
  getEstimatorActivityBundle,
  getIntegrationsStatus,
  getOrCreateProfile,
  getThresholdHistory,
} from "@/db/queries/settings";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProfileTab } from "@/components/settings/ProfileTab";
import { ZonesThresholdsTab } from "@/components/settings/ZonesThresholdsTab";
import { ThresholdHistoryList } from "@/components/settings/ThresholdHistoryList";
import { DejConstantsTab } from "@/components/settings/DejConstantsTab";
import { IntegrationsBackupTab } from "@/components/settings/IntegrationsBackupTab";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const defaultTab = ["profile", "zones", "nutrition", "integrations"].includes(
    params.tab ?? ""
  )
    ? (params.tab as string)
    : "profile";

  const [profile, history, integrations, estimatorBundle] = await Promise.all([
    getOrCreateProfile(),
    getThresholdHistory(),
    getIntegrationsStatus(),
    getEstimatorActivityBundle(),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold tracking-tight">Réglages</h1>

      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="profile">Profil &amp; Objectif</TabsTrigger>
          <TabsTrigger value="zones">Seuils 3 Zones</TabsTrigger>
          <TabsTrigger value="nutrition">Nutrition &amp; DEJ</TabsTrigger>
          <TabsTrigger value="integrations">Intégrations &amp; Backup</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <ProfileTab profile={profile} />
        </TabsContent>

        <TabsContent value="zones" className="space-y-4">
          <ZonesThresholdsTab
            profile={profile}
            activities={estimatorBundle.activities}
            latestRestingHr={estimatorBundle.latestRestingHr}
          />
          <ThresholdHistoryList history={history} />
        </TabsContent>

        <TabsContent value="nutrition">
          <DejConstantsTab profile={profile} />
        </TabsContent>

        <TabsContent value="integrations">
          <IntegrationsBackupTab status={integrations} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
