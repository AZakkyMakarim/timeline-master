"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2 } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { createUserWithRoles } from "@/actions/timeline";

type DbRole = { id: string; name: string };

const formSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(255, "Name must be 255 characters or fewer."),
});

export default function CreatePICModal({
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
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "" },
  });

  function handleOpenChange(val: boolean) {
    if (!val) {
      form.reset();
      setSelectedRoleIds([]);
    }
    onOpenChange(val);
  }

  function toggleRole(roleId: string, checked: boolean) {
    setSelectedRoleIds(prev =>
      checked ? [...prev, roleId] : prev.filter(id => id !== roleId)
    );
  }

  function onSubmit(values: z.infer<typeof formSchema>) {
    startTransition(async () => {
      try {
        await createUserWithRoles({ name: values.name, roleIds: selectedRoleIds });
        router.refresh();
        form.reset();
        setSelectedRoleIds([]);
        onOpenChange(false);
      } catch (error) {
        console.error("Failed to create PIC", error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>New PIC</DialogTitle>
          <DialogDescription>
            Add a new Person in Charge to assign tasks on the timeline.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Dewi Rahayu" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <label className="text-sm font-medium leading-none">
                Roles <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              {roles.length === 0 ? (
                <p className="text-xs text-slate-400">No roles available. Add roles via the Roles button.</p>
              ) : (
                <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-md p-2 space-y-1">
                  {roles.map(r => (
                    <label key={r.id} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-slate-50 rounded px-1 py-0.5">
                      <input
                        type="checkbox"
                        className="rounded"
                        checked={selectedRoleIds.includes(r.id)}
                        onChange={e => toggleRole(r.id, e.target.checked)}
                      />
                      {r.name}
                    </label>
                  ))}
                </div>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add PIC
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
