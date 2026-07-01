import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import ClientShell from "./ClientShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  // Secondary safeguard (primary guard is handled by edge middleware.ts)
  if (!session) {
    redirect("/login");
  }

  return (
    <ClientShell session={session}>
      {children}
    </ClientShell>
  );
}
