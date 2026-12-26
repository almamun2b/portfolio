import type { Metadata } from "next";
import { SessionList } from "@/components/admin/session-list";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireAccess } from "@/server/modules/auth/auth.guard";
import { listUserSessions } from "@/server/modules/sessions/sessions.service";
import { ChangePasswordForm } from "./_components/change-password-form";
import { ProfileCard } from "./_components/profile-card";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const admin = await requireAccess("account");
  const sessions = await listUserSessions(admin.id);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Account"
        description="Your profile, password, and the devices you are signed in on."
      />
      <ProfileCard
        name={admin.name}
        email={admin.email}
        imageUrl={admin.imageUrl}
        role={admin.role}
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Change password</CardTitle>
            <CardDescription>
              Changing it signs out every other device.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle>Your sessions</CardTitle>
            <CardDescription>
              Sessions end after 12 hours, or 60 minutes without activity.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SessionList sessions={sessions} userId={admin.id} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
