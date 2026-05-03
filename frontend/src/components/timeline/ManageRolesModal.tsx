"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createRole, deleteRole } from "@/actions/timeline";

type DbRole = { id: string; name: string };

export default function ManageRolesModal({
  open,
  onOpenChange,
  roles,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: DbRole[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [newRoleName, setNewRoleName] = useState("");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  function handleOpenChange(val: boolean) {
    if (!val) {
      setConfirmingId(null);
      setNewRoleName("");
    }
    onOpenChange(val);
  }

  function handleAdd() {
    const trimmed = newRoleName.trim();
    if (!trimmed) return;
    if (roles.some(r => r.name.toLowerCase() === trimmed.toLowerCase())) return;
    startTransition(async () => {
      try {
        await createRole(trimmed);
        router.refresh();
        setNewRoleName("");
      } catch (error) {
        console.error("Failed to create role", error);
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      try {
        await deleteRole(id);
        router.refresh();
        setConfirmingId(null);
      } catch (error) {
        console.error("Failed to delete role", error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Manage Roles</DialogTitle>
          <DialogDescription>
            Add or remove roles available when creating a PIC.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {roles.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-4">No roles yet. Add one below.</p>
          ) : (
            <ul className="space-y-1 max-h-56 overflow-y-auto">
              {roles.map((role) => (
                <li key={role.id} className="flex items-center justify-between rounded-md border border-slate-100 px-3 py-2 text-sm">
                  <span className="text-slate-800">{role.name}</span>
                  {confirmingId === role.id ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-red-600">Delete?</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 px-2 text-xs"
                        onClick={() => setConfirmingId(null)}
                        disabled={isPending}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="h-6 px-2 text-xs"
                        onClick={() => handleDelete(role.id)}
                        disabled={isPending}
                      >
                        {isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Yes"}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0 text-slate-400 hover:text-red-500"
                      onClick={() => setConfirmingId(role.id)}
                      disabled={isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="flex gap-2 pt-1 border-t border-slate-100">
            <Input
              placeholder="New role name..."
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAdd(); } }}
              disabled={isPending}
              className="flex-1"
            />
            <Button
              type="button"
              onClick={handleAdd}
              disabled={isPending || !newRoleName.trim()}
            >
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
