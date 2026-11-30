import Link from "next/link";
import { getCurrentUser, requireUser } from "@/lib/auth";
import Sidebar from "./Sidebar";

type NavKey = "dashboard" | "concerts" | "tickets";

// Wraps every logged-in page with the navy sidebar.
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
  if (!user) {
    return (
      <main className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-6xl px-5 py-6 lg:px-10 lg:py-8">
          <Link href="/" className="mb-5 inline-flex items-center gap-2 font-semibold text-brand-navy">
            <img src="/logo.svg" alt="" width={32} height={32} />
            ผ่อนบัตรร้านอิ๊งค์
          </Link>
          {children}
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar
        active={active}
        isAdmin={user.role === "ADMIN"}
        user={{ displayName: user.displayName, email: user.email, pictureUrl: user.pictureUrl }}
      />
      <div className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-5 py-6 lg:px-10 lg:py-8">{children}</div>
      </div>
    </div>
  );
}
