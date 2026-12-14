import { Building2, Headset, Mail, Phone } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useDemoStore } from "@/lib/tractor/demo-store";

interface PlatformSupportCardProps {
  className?: string;
}

/**
 * Displays the Super Admin's saved platform name, support email, and support mobile
 * so Tractor Owners can reach out for application help or manual subscription renewal.
 */
export function PlatformSupportCard({ className }: PlatformSupportCardProps) {
  const { platformSettings } = useDemoStore();
  const supportEmail = platformSettings.supportEmail.trim();
  const supportPhone = platformSettings.supportPhone.trim();

  return (
    <Card className={className ?? "border-indigo-200/80 bg-indigo-50/30"}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Headset className="size-4 text-indigo-600" />
          Platform Support &amp; Manual Subscription Help
        </CardTitle>
        <CardDescription>
          Facing an issue in the app or want to subscribe / renew manually? Contact{" "}
          <strong>{platformSettings.platformName}</strong> support directly.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3">
            <Building2 className="mt-0.5 size-4 shrink-0 text-indigo-600" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Platform Name
              </p>
              <p className="truncate text-sm font-semibold text-slate-900">
                {platformSettings.platformName}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3">
            <Mail className="mt-0.5 size-4 shrink-0 text-indigo-600" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Support Email
              </p>
              {supportEmail ? (
                <a
                  href={`mailto:${supportEmail}`}
                  className="block truncate text-sm font-semibold text-indigo-700 hover:underline"
                >
                  {supportEmail}
                </a>
              ) : (
                <p className="text-sm text-slate-400">Not configured</p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3">
            <Phone className="mt-0.5 size-4 shrink-0 text-indigo-600" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Support Mobile
              </p>
              {supportPhone ? (
                <a
                  href={`tel:${supportPhone.replace(/\s+/g, "")}`}
                  className="block truncate font-mono text-sm font-semibold text-indigo-700 hover:underline"
                >
                  {supportPhone}
                </a>
              ) : (
                <p className="text-sm text-slate-400">Not configured</p>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
