import { listUsers } from "@/server/admin";
import { requireRole } from "@/server/permissions";
import { Card } from "@/components/ui/card";
import { UserRoleRow } from "@/components/UserRoleRow";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const currentAdmin = await requireRole("admin");
  const users = await listUsers();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">User Management</h1>
        <p className="text-sm text-slate-600">
          Promote customers to support agents or admins.
        </p>
      </div>

      <Card className="overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {users.map((u) => (
              <UserRoleRow
                key={u.id}
                u={u}
                isSelf={u.id === currentAdmin.id}
              />
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
