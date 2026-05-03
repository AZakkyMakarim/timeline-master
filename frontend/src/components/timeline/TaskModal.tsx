"use client";

import { useTransition, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { format } from "date-fns";
import { CalendarIcon, Loader2, X, Trash2 } from "lucide-react";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  updateTask,
  deleteTask,
  getTaskPairsForTask,
  getAllTasksForPairing,
  addTaskPair,
  removeTaskPair,
} from "@/actions/timeline";

const formSchema = z
  .object({
    title: z.string().min(2, "Title must be at least 2 characters."),
    status: z.string({ message: "Please select a status." }),
    userId: z.string().optional(),
    roleId: z.string().optional(),
    startDate: z.date({ message: "A start date is required." }),
    endDate: z.date({ message: "An end date is required." }),
    notes: z.string().optional(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date cannot be before start date.",
    path: ["endDate"],
  });

type TaskParams = {
  id: string;
  title: string;
  status: string | null;
  startDate: string;
  endDate: string;
  notes: string | null;
  userId: string | null;
  roleId: string | null;
  userName: string;
  projectName: string;
};

export default function TaskModal({
  task,
  open,
  onOpenChange,
  userRolesMap,
  users,
}: {
  task: TaskParams | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userRolesMap: Record<string, { id: string; name: string }[]>;
  users: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pairedTasks, setPairedTasks] = useState<
    { id: string; title: string; projectName: string }[]
  >([]);
  const [allTasks, setAllTasks] = useState<
    { id: string; title: string; projectName: string }[]
  >([]);
  const [selectedPairId, setSelectedPairId] = useState("");
  const [isPairingPending, setIsPairingPending] = useState(false);
  const [pairingError, setPairingError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeletePending, startDeleteTransition] = useTransition();

  useEffect(() => {
    if (!task) return;
    Promise.all([getTaskPairsForTask(task.id), getAllTasksForPairing()]).then(
      ([pairs, all]) => {
        setPairedTasks(pairs);
        setAllTasks(all);
        setSelectedPairId("");
      },
    );
  }, [task?.id]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    values: {
      title: task?.title || "",
      status: task?.status || "To Do",
      userId: task?.userId ?? "__none__",
      roleId: task?.roleId ?? "__none__",
      startDate: task ? new Date(task.startDate) : new Date(),
      endDate: task ? new Date(task.endDate) : new Date(),
      notes: task?.notes || "",
    },
  });

  const watchedUserId = useWatch({ control: form.control, name: "userId" });
  const picRoles =
    watchedUserId && watchedUserId !== "__none__"
      ? (userRolesMap[watchedUserId] ?? [])
      : [];

  const prevUserIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (
      prevUserIdRef.current !== undefined &&
      prevUserIdRef.current !== watchedUserId
    ) {
      form.setValue("roleId", "__none__");
    }
    prevUserIdRef.current = watchedUserId;
  }, [watchedUserId]);

  if (!task) return null;

  function onSubmit(values: z.infer<typeof formSchema>) {
    startTransition(async () => {
      try {
        await updateTask(task!.id, {
          title: values.title,
          status: values.status,
          userId:
            values.userId && values.userId !== "__none__"
              ? values.userId
              : null,
          startDate: format(values.startDate, "yyyy-MM-dd"),
          endDate: format(values.endDate, "yyyy-MM-dd"),
          notes: values.notes,
          roleId:
            values.roleId && values.roleId !== "__none__"
              ? values.roleId
              : null,
        });
        router.refresh();
        onOpenChange(false);
      } catch (error) {
        console.error("Failed to update task", error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Edit Task</DialogTitle>
          <DialogDescription>{task.projectName}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="Task title" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="To Do">To Do</SelectItem>
                        <SelectItem value="In Progress">In Progress</SelectItem>
                        <SelectItem value="Locked">Locked</SelectItem>
                        <SelectItem value="Done">Done</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="userId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>PIC</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value || "__none__"}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select PIC" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">No PIC</SelectItem>
                        {users.map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            {u.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {picRoles.length > 0 && (
              <FormField
                control={form.control}
                name="roleId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Role in this task{" "}
                      <span className="text-slate-400 font-normal">
                        (optional)
                      </span>
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value || "__none__"}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">No role</SelectItem>
                        {picRoles.map((r) => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Start Date</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={`w-full pl-3 text-left font-normal ${!field.value && "text-muted-foreground"}`}
                          >
                            {field.value ? (
                              format(field.value, "d MMM yyyy")
                            ) : (
                              <span>Pick a date</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="endDate"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>End Date</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={`w-full pl-3 text-left font-normal ${!field.value && "text-muted-foreground"}`}
                          >
                            {field.value ? (
                              format(field.value, "d MMM yyyy")
                            ) : (
                              <span>Pick a date</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          disabled={(date) => date < form.getValues().startDate}
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Add any extra information..."
                      className="resize-none"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <label className="text-sm font-medium leading-none">
                Parallel Tasks
              </label>
              <div className="flex flex-wrap gap-1 min-h-[28px]">
                {pairedTasks.length === 0 && (
                  <span className="text-xs text-slate-400">
                    No parallel tasks set.
                  </span>
                )}
                {pairedTasks.map((pt) => (
                  <span
                    key={pt.id}
                    className="inline-flex items-center justify-between w-full gap-2 text-xs bg-teal-50 text-teal-700 border border-teal-200 rounded px-2 py-1"
                  >
                    <span className="flex items-center gap-1 min-w-0">
                      <span>🔗</span>
                      <span className="font-medium truncate">{pt.title}</span>
                      <span className="text-teal-400 shrink-0">
                        ({pt.projectName})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        setIsPairingPending(true);
                        setPairingError(null);
                        try {
                          await removeTaskPair(task!.id, pt.id);
                          const updated = await getTaskPairsForTask(task!.id);
                          setPairedTasks(updated);
                        } catch (err) {
                          setPairingError(
                            err instanceof Error
                              ? err.message
                              : "Failed to remove pair",
                          );
                        } finally {
                          setIsPairingPending(false);
                        }
                      }}
                      className="shrink-0 text-teal-400 hover:text-red-500 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2 w-full items-center">
                <div className="flex-1 min-w-0">
                  <Select
                    value={selectedPairId}
                    onValueChange={setSelectedPairId}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select a task to pair…" />
                    </SelectTrigger>
                    <SelectContent>
                      {allTasks
                        .filter(
                          (t) =>
                            t.id !== task?.id &&
                            !pairedTasks.some((p) => p.id === t.id),
                        )
                        .map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.title} ({t.projectName})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!selectedPairId || isPairingPending}
                  onClick={async () => {
                    setIsPairingPending(true);
                    setPairingError(null);
                    try {
                      await addTaskPair(task!.id, selectedPairId);
                      const updated = await getTaskPairsForTask(task!.id);
                      setPairedTasks(updated);
                      setSelectedPairId("");
                    } catch (err) {
                      setPairingError(
                        err instanceof Error
                          ? err.message
                          : "Failed to add pair",
                      );
                    } finally {
                      setIsPairingPending(false);
                    }
                  }}
                >
                  {isPairingPending ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    "Add"
                  )}
                </Button>
              </div>
              {pairingError && (
                <p className="text-xs text-red-500">{pairingError}</p>
              )}
            </div>

            {!confirmDelete ? (
              <div className="flex gap-2">
                <Button type="submit" className="flex-1" disabled={isPending}>
                  {isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Changes
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                  onClick={() => setConfirmDelete(true)}
                  disabled={isPending}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </Button>
              </div>
            ) : (
              <div className="rounded-md border border-red-200 bg-red-50 p-3 space-y-3">
                <p className="text-sm text-red-700">
                  ⚠️ This will permanently delete this task. This cannot be
                  undone.
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setConfirmDelete(false)}
                    disabled={isDeletePending}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    className="flex-1"
                    disabled={isDeletePending}
                    onClick={() => {
                      startDeleteTransition(async () => {
                        await deleteTask(task!.id);
                        router.refresh();
                        onOpenChange(false);
                      });
                    }}
                  >
                    {isDeletePending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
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
