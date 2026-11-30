import { getCurrentUser, requireUser } from "@/lib/auth";
import Sidebar from "./Sidebar";

type NavKey = "dashboard" | "concerts" | "tickets";

export default async function AppShell({
  active,
  children,
  allowGuest = false,
}: {
  active: NavKey;
  allowGuest?: boolean;
  children: React.ReactNode;
}) {
  const user = allowGuest ? await getCurrentUser() : await requireUser();

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar
        active={active}
        isAdmin={user?.role === "ADMIN"}
        user={user ? { displayName: user.displayName, email: user.email, pictureUrl: user.pictureUrl } : null}
      />
      <div className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-5 py-6 lg:px-10 lg:py-8">{children}</div>
      </div>
    </div>
  );
}
