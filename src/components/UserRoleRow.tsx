"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateUserRole } from "@/server/admin";
import type { AppRole } from "@/server/permissions";

export function UserRoleRow({
  u,
  isSelf,
}: {
  u: { id: string; name: string; email: string; role: AppRole };
  isSelf: boolean;
}) {
  const router = useRouter();

  async function handleRoleChange(newRole: AppRole) {
    try {
      await updateUserRole(u.id, newRole);
      toast.success(`Updated ${u.name}'s role to ${newRole}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update role");
    }
  }

  return (
    <tr>
      <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
      <td className="px-4 py-3 text-slate-600">{u.email}</td>
      <td className="px-4 py-3">
        <select
          disabled={isSelf}
          value={u.role}
          onChange={(e) => handleRoleChange(e.target.value as AppRole)}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-sm disabled:opacity-50"
        >
          <option value="customer">customer</option>
          <option value="agent">agent</option>
          <option value="admin">admin</option>
        </select>
      </td>
    </tr>
  );
}
