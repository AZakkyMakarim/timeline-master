"use client";

import { useState, useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { PlusCircle, Pencil, Settings, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TablePagination } from "@/components/ui/table-pagination";
import CreatePICModal from "@/components/timeline/CreatePICModal";
import EditPICModal from "@/components/timeline/EditPICModal";
import ManageRolesModal from "@/components/timeline/ManageRolesModal";
import { deleteUser } from "@/actions/timeline";

type Role = { id: string; name: string };
type User = {
  id: string;
  name: string;
  createdAt: Date;
  userRoles: { role: Role }[];
  tasks: unknown[];
};

export default function PICTable({
  users,
  roles,
}: {
  users: User[];
  roles: Role[];
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [createOpen, setCreateOpen] = useState(false);
  const [rolesOpen, setRolesOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const paginated = useMemo(
    () => users.slice((page - 1) * pageSize, page * pageSize),
    [users, page, pageSize]
  );

  function handleDelete(user: User) {
    if (deletingIds.size > 0) return;
    if (!confirm(`Delete "${user.name}"? This cannot be undone.`)) return;
    setDeletingIds((prev) => new Set(prev).add(user.id));
    startTransition(async () => {
      try {
        await deleteUser(user.id);
        router.refresh();
      } catch {
        alert("Failed to delete PIC. Please try again.");
      } finally {
        setDeletingIds((prev) => { const next = new Set(prev); next.delete(user.id); return next; });
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {users.length} person{users.length !== 1 ? "s" : ""} in charge
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setRolesOpen(true)}>
            <Settings className="mr-2 h-4 w-4" />
            Manage Roles
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <PlusCircle className="mr-2 h-4 w-4" />
            New PIC
          </Button>
        </div>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Roles</TableHead>
              <TableHead>Tasks</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="w-[100px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                  No PICs yet. Add one to get started.
                </TableCell>
              </TableRow>
            ) : (
              paginated.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {user.userRoles.length === 0
                      ? "—"
                      : user.userRoles.map((ur) => ur.role.name).join(", ")}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {(user.tasks as unknown[]).length}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {format(new Date(user.createdAt), "dd MMM yyyy")}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditTarget(user)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-500 hover:text-red-600 hover:bg-red-50"
                        onClick={() => handleDelete(user)}
                        disabled={deletingIds.size > 0}
                      >
                        {deletingIds.has(user.id) ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <TablePagination
        page={page}
        pageSize={pageSize}
        total={users.length}
        onPageChange={setPage}
        onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
      />

      <CreatePICModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        roles={roles}
      />
      <EditPICModal
        pic={editTarget}
        onClose={() => setEditTarget(null)}
        allRoles={roles}
      />
      <ManageRolesModal
        open={rolesOpen}
        onOpenChange={setRolesOpen}
        roles={roles}
      />
    </div>
  );
}
