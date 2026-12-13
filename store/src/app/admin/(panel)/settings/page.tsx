import type { Metadata } from "next";
import { Suspense } from "react";
import SettingsForms from "@/components/admin/settings-forms";
import { PageHeader, TableSkeleton } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/dal";
import { razorpayConfigured } from "@/lib/razorpay";
import { loadSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" subtitle="Store information, delivery charges, tax and payment options." />
      <Suspense fallback={<TableSkeleton rows={10} />}>
        <SettingsLoader />
      </Suspense>
    </>
  );
}

async function SettingsLoader() {
  await requireAdmin();
  const settings = await loadSettings();
  return <SettingsForms settings={settings} razorpayReady={razorpayConfigured()} />;
}
