import { requirePageAdmin } from "@/lib/auth";
import { AdminConsole } from "@/components/admin-console";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  // Server-side RBAC check — redirects non-admins before rendering any admin UI
  await requirePageAdmin();
  return <AdminConsole />;
}
