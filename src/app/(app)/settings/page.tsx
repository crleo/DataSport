import {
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

  const [profile, history, integrations] = await Promise.all([
    getOrCreateProfile(),
    getThresholdHistory(),
    getIntegrationsStatus(),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Réglages</h1>
        <p className="text-xs text-muted-foreground">
          Profil athlète, seuils 3 zones historisés, constantes DEJ v4.1, intégrations et sauvegardes.
        </p>
      </div>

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
          <ZonesThresholdsTab profile={profile} />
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
