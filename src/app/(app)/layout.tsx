import * as React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ImportDropzoneDialog } from "@/components/layout/ImportDropzoneDialog";

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppShell importTrigger={<ImportDropzoneDialog />}>{children}</AppShell>
  );
}
