"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, Trash2 } from "lucide-react";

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
import { Textarea } from "@/components/ui/textarea";
import { updateProject, deleteProject } from "@/actions/timeline";

type DbProject = { id: string; name: string; description: string | null; status: string | null; };

const formSchema = z.object({
  name: z.string().trim().min(2, "Project name must be at least 2 characters.").max(255, "Project name must be 255 characters or fewer."),
  description: z.string().optional(),
});

export default function EditProjectModal({
  project,
  onClose,
}: {
  project: DbProject | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showConfirm, setShowConfirm] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", description: "" },
  });

  useEffect(() => {
    if (project) {
      form.reset({ name: project.name, description: project.description ?? "" });
      setShowConfirm(false);
    } else {
      form.reset({ name: "", description: "" });
      setShowConfirm(false);
    }
  }, [project, form]);

  function handleOpenChange(val: boolean) {
    if (isPending) return;
    if (!val) onClose();
  }

  function onSubmit(values: z.infer<typeof formSchema>) {
    if (!project) return;
    startTransition(async () => {
      try {
        await updateProject(project.id, { name: values.name, description: values.description || null });
        router.refresh();
        onClose();
      } catch (error) {
        console.error("Failed to update project", error);
      }
    });
  }

  function handleDelete() {
    if (!project) return;
    startTransition(async () => {
      try {
        await deleteProject(project.id);
        router.refresh();
        onClose();
      } catch (error) {
        console.error("Failed to delete project", error);
      }
    });
  }

  return (
    <Dialog open={!!project} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Edit Project</DialogTitle>
          <DialogDescription>
            Update project details or archive this project.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Project Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Website Redesign" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description <span className="text-slate-400 font-normal">(optional)</span></FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Brief description of the project..."
                      className="resize-none"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {!showConfirm ? (
              <div className="flex gap-2 pt-1">
                <Button type="submit" className="flex-1" disabled={isPending}>
                  {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save Changes
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                  onClick={() => setShowConfirm(true)}
                  disabled={isPending}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </Button>
              </div>
            ) : (
              <div className="rounded-md border border-red-200 bg-red-50 p-3 space-y-3">
                <p className="text-sm text-red-700">
                  ⚠️ This will archive all tasks in this project. This cannot be undone.
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setShowConfirm(false)}
                    disabled={isPending}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    className="flex-1"
                    onClick={handleDelete}
                    disabled={isPending}
                  >
                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Confirm Delete
                  </Button>
                </div>
              </div>
            )}
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
