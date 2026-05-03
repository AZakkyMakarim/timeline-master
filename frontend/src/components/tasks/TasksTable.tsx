"use client";

import { useState, useMemo, useEffect } from "react";
import { format, parseISO } from "date-fns";
import { PlusCircle, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TablePagination } from "@/components/ui/table-pagination";
import CreateTaskModal from "@/components/timeline/CreateTaskModal";
import TaskModal from "@/components/timeline/TaskModal";

type Task = {
  id: string;
  title: string;
  status: string | null;
  startDate: string;
  endDate: string;
  notes: string | null;
  userId: string | null;
  roleId: string | null;
  project: { id: string; name: string } | null;
  user: { id: string; name: string } | null;
  role: { id: string; name: string } | null;
};

type Project = { id: string; name: string };
type User = { id: string; name: string; userRoles: { role: { id: string; name: string } }[] };

const STATUSES = ["To Do", "In Progress", "Locked", "Done"];

const statusColors: Record<string, string> = {
  "To Do": "bg-slate-100 text-slate-700",
  "In Progress": "bg-blue-100 text-blue-700",
  Locked: "bg-red-100 text-red-700",
  Done: "bg-emerald-100 text-emerald-700",
};

export default function TasksTable({
  tasks,
  projects,
  users,
}: {
  tasks: Task[];
  projects: Project[];
  users: User[];
}) {
  const [filterProject, setFilterProject] = useState("__all__");
  const [filterPIC, setFilterPIC] = useState("__all__");
  const [filterStatus, setFilterStatus] = useState("__all__");
  const [createOpen, setCreateOpen] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const userRolesMap = useMemo<Record<string, { id: string; name: string }[]>>(
    () =>
      Object.fromEntries(
        users.map((u) => [u.id, u.userRoles.map((ur) => ur.role)])
      ),
    [users]
  );

  const simpleUsers = useMemo(
    () => users.map((u) => ({ id: u.id, name: u.name })),
    [users]
  );

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (filterProject !== "__all__" && t.project?.id !== filterProject) return false;
      if (filterPIC !== "__all__" && t.userId !== filterPIC) return false;
      if (filterStatus !== "__all__" && t.status !== filterStatus) return false;
      return true;
    });
  }, [tasks, filterProject, filterPIC, filterStatus]);

  // Reset to page 1 whenever filters change
  useEffect(() => { setPage(1); }, [filterProject, filterPIC, filterStatus]);

  const paginated = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize]
  );

  const taskForModal = editTask
    ? {
        id: editTask.id,
        title: editTask.title,
        status: editTask.status,
        startDate: editTask.startDate,
        endDate: editTask.endDate,
        notes: editTask.notes,
        userId: editTask.userId,
        roleId: editTask.roleId,
        userName: editTask.user?.name ?? "Unassigned",
        projectName: editTask.project?.name ?? "",
      }
    : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={filterProject} onValueChange={setFilterProject}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All Projects</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filterPIC} onValueChange={setFilterPIC}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All PICs" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All PICs</SelectItem>
            {simpleUsers.map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All Statuses</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="ml-auto flex items-center gap-2">
          <p className="text-sm text-muted-foreground">
            {filtered.length} task{filtered.length !== 1 ? "s" : ""}
          </p>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <PlusCircle className="mr-2 h-4 w-4" />
            New Task
          </Button>
        </div>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>PIC</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Start</TableHead>
              <TableHead>End</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center py-10 text-muted-foreground"
                >
                  No tasks found.
                </TableCell>
              </TableRow>
            ) : (
              paginated.map((task) => (
                <TableRow key={task.id}>
                  <TableCell className="font-medium">{task.title}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {task.project?.name ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {task.user?.name ?? "Unassigned"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {task.role?.name ?? "—"}
                  </TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                        statusColors[task.status ?? "To Do"] ?? statusColors["To Do"]
                      }`}
                    >
                      {task.status ?? "To Do"}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {format(parseISO(task.startDate), "dd MMM yyyy")}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {format(parseISO(task.endDate), "dd MMM yyyy")}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditTask(task)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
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
        total={filtered.length}
        onPageChange={setPage}
        onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
      />

      <CreateTaskModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        projects={projects}
        users={simpleUsers}
        userRolesMap={userRolesMap}
      />
      <TaskModal
        task={taskForModal}
        open={!!editTask}
        onOpenChange={(open) => { if (!open) setEditTask(null); }}
        userRolesMap={userRolesMap}
        users={simpleUsers}
      />
    </div>
  );
}
