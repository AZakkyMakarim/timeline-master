"use client";

import { useState, useEffect, useRef, useTransition, useMemo } from "react";
import {
  format,
  addDays,
  subDays,
  isSameDay,
  differenceInDays,
  startOfDay,
  parseISO,
  getDay,
  startOfMonth,
  addMonths,
  subMonths,
  differenceInMonths,
} from "date-fns";
import { User, Layers, Plus, GripVertical, CalendarIcon, ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
import TaskModal from "./TaskModal";
import CreateProjectModal from "./CreateProjectModal";
import CreateTaskModal from "./CreateTaskModal";
import EditProjectModal from "./EditProjectModal";
import CreatePICModal from "./CreatePICModal";
import EditPICModal from "./EditPICModal";
import ManageRolesModal from "./ManageRolesModal";
import { updateTask } from "@/actions/timeline";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type DbUserBase = { id: string; name: string };
type DbUser = DbUserBase & {
  userRoles: { role: { id: string; name: string } }[];
};
type DbTask = {
  id: string;
  projectId: string;
  userId: string | null;
  roleId: string | null;
  title: string;
  status: string | null;
  startDate: string;
  endDate: string;
  notes: string | null;
};
type DbProject = {
  id: string;
  name: string;
  description: string | null;
  status: string | null;
};
type DbRole = { id: string; name: string };

type ProjectWithTasks = DbProject & {
  tasks: (DbTask & { user: DbUserBase | null })[];
};
type UserWithTasks = DbUser & { tasks: (DbTask & { project: DbProject })[] };
type UserRolesMap = Record<string, { id: string; name: string }[]>;

const isWeekend = (d: Date) => getDay(d) === 0 || getDay(d) === 6;

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function MonthPicker({ selected, onSelect }: { selected: Date; onSelect: (date: Date) => void }) {
  const [year, setYear] = useState(selected.getFullYear());
  return (
    <div className="p-3 space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setYear(y => y - 1)}
          className="p-1 rounded-md hover:bg-slate-100 transition-colors text-slate-600"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-semibold text-slate-700">{year}</span>
        <button
          type="button"
          onClick={() => setYear(y => y + 1)}
          className="p-1 rounded-md hover:bg-slate-100 transition-colors text-slate-600"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {MONTH_NAMES.map((name, i) => {
          const isSelected = selected.getFullYear() === year && selected.getMonth() === i;
          return (
            <button
              key={name}
              type="button"
              onClick={() => onSelect(startOfMonth(new Date(year, i, 1)))}
              className={`text-sm py-1.5 px-2 rounded-md font-medium transition-colors
                ${isSelected ? "bg-slate-900 text-white" : "hover:bg-slate-100 text-slate-700"}`}
            >
              {name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function TimelineBoard({
  projects,
  users,
  conflicts,
  pairedOverlapIds,
  roles,
}: {
  projects: ProjectWithTasks[];
  users: UserWithTasks[];
  conflicts: string[];
  pairedOverlapIds: string[];
  roles: DbRole[];
}) {
  const [viewBy, setViewBy] = useState<"project" | "pic">("project");
  const [timeMode, setTimeMode] = useState<"daily" | "monthly">("daily");
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [isCreatePICOpen, setIsCreatePICOpen] = useState(false);
  const [isManageRolesOpen, setIsManageRolesOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<DbProject | null>(null);
  const [editingPIC, setEditingPIC] = useState<DbUser | null>(null);
  const [projectOrder, setProjectOrder] = useState<string[]>(() => projects.map(p => p.id));
  const [picOrder, setPicOrder] = useState<string[]>(() => users.map(u => u.id));
  const [draggedRowId, setDraggedRowId] = useState<string | null>(null);
  const [dragOverRowId, setDragOverRowId] = useState<string | null>(null);

  const [dailyRange, setDailyRange] = useState<{ start: Date; end: Date }>({
    start: startOfDay(subDays(new Date(), 5)),
    end: startOfDay(addDays(new Date(), 24)),
  });

  const [monthlyRange, setMonthlyRange] = useState<{ startMonth: Date; endMonth: Date }>({
    startMonth: startOfMonth(subMonths(new Date(), 5)),
    endMonth: startOfMonth(addMonths(new Date(), 5)),
  });

  const userRolesMap: UserRolesMap = useMemo(
    () => Object.fromEntries(
      users.map(u => [u.id, u.userRoles.map(ur => ({ id: ur.role.id, name: ur.role.name }))])
    ),
    [users]
  );

  const dragTask = useRef<{ id: string; duration: number } | null>(null);
  const [, startTransition] = useTransition();

  // Daily mode derived values
  const startDate = dailyRange.start;
  const daysToRender = Math.min(365, differenceInDays(dailyRange.end, dailyRange.start) + 1);
  const days = useMemo(
    () => Array.from({ length: daysToRender }).map((_, i) => addDays(startDate, i)),
    [startDate, daysToRender],
  );

  // Monthly mode derived values
  const months = useMemo(() => {
    const count = Math.max(1, differenceInMonths(monthlyRange.endMonth, monthlyRange.startMonth) + 1);
    return Array.from({ length: count }).map((_, i) => addMonths(monthlyRange.startMonth, i));
  }, [monthlyRange]);

  const colCount = timeMode === "daily" ? daysToRender : months.length;

  useEffect(() => {
    setProjectOrder(prev => {
      const incoming = projects.map(p => p.id);
      const retained = prev.filter(id => incoming.includes(id));
      const added = incoming.filter(id => !retained.includes(id));
      return added.length || retained.length !== prev.length ? [...retained, ...added] : prev;
    });
  }, [projects]);

  useEffect(() => {
    setPicOrder(prev => {
      const incoming = users.map(u => u.id);
      const retained = prev.filter(id => incoming.includes(id));
      const added = incoming.filter(id => !retained.includes(id));
      return added.length || retained.length !== prev.length ? [...retained, ...added] : prev;
    });
  }, [users]);

  useEffect(() => {
    setDraggedRowId(null);
    setDragOverRowId(null);
  }, [viewBy]);

  const reorderRow = (
    setOrder: React.Dispatch<React.SetStateAction<string[]>>,
    draggedId: string,
    targetId: string,
  ) => {
    if (draggedId === targetId) return;
    setOrder(prev => {
      const next = [...prev];
      const from = next.indexOf(draggedId);
      const to = next.indexOf(targetId);
      if (from === -1 || to === -1) return prev;
      next.splice(from, 1);
      next.splice(to, 0, draggedId);
      return next;
    });
  };

  const handleTimeModeChange = (mode: "daily" | "monthly") => {
    dragTask.current = null;
    setTimeMode(mode);
    if (mode === "daily") {
      setDailyRange({
        start: startOfDay(subDays(new Date(), 5)),
        end: startOfDay(addDays(new Date(), 24)),
      });
    } else {
      setMonthlyRange({
        startMonth: startOfMonth(subMonths(new Date(), 5)),
        endMonth: startOfMonth(addMonths(new Date(), 5)),
      });
    }
  };

  const getTrackGridStyle = (startStr: string, endStr: string) => {
    const taskStart = startOfDay(parseISO(startStr));
    const taskEnd = startOfDay(parseISO(endStr));

    const offsetStart = differenceInDays(taskStart, startDate);
    const offsetEnd = differenceInDays(taskEnd, startDate);

    const gridStart = Math.max(0, offsetStart) + 1;
    const gridEnd = Math.min(daysToRender, offsetEnd + 1) + 1;

    if (gridStart > daysToRender + 1 || gridEnd < 2) {
      return { display: "none" };
    }

    return {
      gridColumnStart: gridStart,
      gridColumnEnd: gridEnd,
    };
  };

  const getMonthlyTrackGridStyle = (startStr: string, endStr: string) => {
    const taskStartMonth = startOfMonth(parseISO(startStr));
    const taskEndMonth = startOfMonth(parseISO(endStr));

    const startCol = differenceInMonths(taskStartMonth, monthlyRange.startMonth) + 1;
    const endCol = differenceInMonths(taskEndMonth, monthlyRange.startMonth) + 2;

    const gridStart = Math.max(1, startCol);
    const gridEnd = Math.min(months.length + 1, endCol);

    if (gridStart > months.length || gridEnd <= 1) {
      return { display: "none" as const };
    }

    return {
      gridColumnStart: gridStart,
      gridColumnEnd: gridEnd,
    };
  };

  const statusColors = {
    "To Do": "bg-slate-200 text-slate-700 border-slate-300",
    "In Progress": "bg-blue-100 text-blue-700 border-blue-300",
    Locked: "bg-red-100 text-red-700 border-red-300",
    Done: "bg-emerald-100 text-emerald-700 border-emerald-300",
  };

  // Group data for Project View
  const projectViewData = useMemo(() => projects.map((project) => {
    const userGroups: Record<string, { user: DbUserBase; tasks: DbTask[] }> = {};
    project.tasks.forEach((t) => {
      const key = t.userId ?? "__unassigned__";
      if (!userGroups[key])
        userGroups[key] = {
          user: t.user ?? { id: "__unassigned__", name: "Unassigned" },
          tasks: [],
        };
      userGroups[key].tasks.push(t);
    });
    return { ...project, groupedUsers: Object.values(userGroups) };
  }), [projects]);

  // Group data for PIC View
  const picViewData = useMemo(() => users.map((user) => {
    const projectGroups: Record<
      string,
      { project: DbProject; tasks: DbTask[] }
    > = {};
    user.tasks.forEach((t) => {
      if (!projectGroups[t.projectId])
        projectGroups[t.projectId] = { project: t.project, tasks: [] };
      projectGroups[t.projectId].tasks.push(t);
    });
    return { ...user, groupedProjects: Object.values(projectGroups) };
  }), [users]);

  const sortedProjectViewData = useMemo(
    () => [...projectViewData].sort((a, b) => projectOrder.indexOf(a.id) - projectOrder.indexOf(b.id)),
    [projectViewData, projectOrder],
  );

  const sortedPicViewData = useMemo(
    () => [...picViewData].sort((a, b) => picOrder.indexOf(a.id) - picOrder.indexOf(b.id)),
    [picViewData, picOrder],
  );

  const renderTrackContainer = (
    tasks: DbTask[],
    userName: string,
    projectName: string,
  ) => (
    <div
      className="relative group-hover:bg-slate-50 transition-colors border-b border-slate-100 py-1 min-h-[48px]"
      style={{
        gridColumn: `2 / span ${daysToRender}`,
        display: "grid",
        gridTemplateColumns: `repeat(${daysToRender}, minmax(40px, 1fr))`,
        gridAutoRows: "min-content",
      }}
    >
      <div className="absolute inset-0 pointer-events-none flex">
        {days.map((day, i) => (
          <div
            key={i}
            style={{ pointerEvents: "all" }}
            className={`flex-1 border-r border-slate-100 ${isSameDay(day, new Date()) ? "bg-blue-50/20" : isWeekend(day) ? "bg-slate-100/60" : ""}`}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes("application/x-task-id"))
                e.preventDefault();
            }}
            onDrop={() => {
              if (!dragTask.current) return;
              const d = dragTask.current;
              const newStart = format(days[i], "yyyy-MM-dd");
              const newEnd = format(addDays(days[i], d.duration), "yyyy-MM-dd");
              startTransition(async () => {
                await updateTask(d.id, {
                  startDate: newStart,
                  endDate: newEnd,
                });
              });
            }}
          />
        ))}
      </div>

      {tasks.map((task) => {
        const isConflict = conflicts.includes(task.id);
        const isPairedOverlap = pairedOverlapIds.includes(task.id);
        const colStyle = getTrackGridStyle(task.startDate, task.endDate);
        if ("display" in colStyle) return null;

        return (
          <div
            key={task.id}
            draggable={true}
            className="row-start-auto self-center h-8 my-1 mx-1 rounded border overflow-hidden cursor-grab active:cursor-grabbing hover:ring-2 hover:ring-offset-1 shadow-sm transition-all"
            style={{
              ...colStyle,
              zIndex: 10,
            }}
            title={`${task.title} - ${task.status}`}
            onDragStart={(e) => {
              e.dataTransfer.setData("application/x-task-id", task.id);
              dragTask.current = {
                id: task.id,
                duration: differenceInDays(
                  parseISO(task.endDate),
                  parseISO(task.startDate),
                ),
              };
            }}
            onDragEnd={() => {
              dragTask.current = null;
            }}
            onClick={() => {
              setSelectedTask({ ...task, userName, projectName });
              setIsModalOpen(true);
            }}
          >
            <div
              className={`w-full h-full flex items-center px-2 text-xs font-medium truncate
              ${statusColors[task.status as keyof typeof statusColors] || statusColors["To Do"]}`}
            >
              {isConflict && <span className="mr-1">⚠️</span>}
              {isPairedOverlap && <span className="mr-1 text-teal-600">🔗</span>}
              <span className="truncate">{task.title}</span>
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderMonthlyTrackContainer = (
    tasks: DbTask[],
    userName: string,
    projectName: string,
  ) => (
    <div
      className="relative group-hover:bg-slate-50 transition-colors border-b border-slate-100 py-1 min-h-[48px]"
      style={{
        gridColumn: `2 / span ${months.length}`,
        display: "grid",
        gridTemplateColumns: `repeat(${months.length}, minmax(80px, 1fr))`,
        gridAutoRows: "min-content",
      }}
    >
      <div className="absolute inset-0 pointer-events-none flex">
        {months.map((_, i) => (
          <div key={i} className="flex-1 border-r border-slate-100" />
        ))}
      </div>

      {tasks.map((task) => {
        const isConflict = conflicts.includes(task.id);
        const isPairedOverlap = pairedOverlapIds.includes(task.id);
        const colStyle = getMonthlyTrackGridStyle(task.startDate, task.endDate);
        if ("display" in colStyle) return null;

        return (
          <div
            key={task.id}
            className="row-start-auto self-center h-8 my-1 mx-1 rounded border overflow-hidden cursor-pointer hover:ring-2 hover:ring-offset-1 shadow-sm transition-all"
            style={{ ...colStyle, zIndex: 10 }}
            title={`${task.title} - ${task.status}`}
            onClick={() => {
              setSelectedTask({ ...task, userName, projectName });
              setIsModalOpen(true);
            }}
          >
            <div
              className={`w-full h-full flex items-center px-2 text-xs font-medium truncate
              ${statusColors[task.status as keyof typeof statusColors] || statusColors["To Do"]}`}
            >
              {isConflict && <span className="mr-1">⚠️</span>}
              {isPairedOverlap && <span className="mr-1 text-teal-600">🔗</span>}
              <span className="truncate">{task.title}</span>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="flex flex-col h-full w-full bg-white">
      {/* TOOLBAR */}
      <div className="flex items-center justify-between p-4 border-b border-slate-200">
        <div className="flex space-x-2 bg-slate-100 p-1 rounded-lg">
          <button
            onClick={() => setViewBy("project")}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-all flex items-center gap-2 ${
              viewBy === "project"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Layers className="w-4 h-4" /> By Project
          </button>
          <button
            onClick={() => setViewBy("pic")}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-all flex items-center gap-2 ${
              viewBy === "pic"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <User className="w-4 h-4" /> By PIC
          </button>
        </div>

        <div className="flex gap-2">
          {/* Date / View Popover */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="h-9 px-3 text-sm font-normal gap-2 text-slate-700">
                <CalendarIcon className="h-4 w-4 text-slate-400" />
                <span>
                  {timeMode === "daily"
                    ? `${format(dailyRange.start, "d MMM")} – ${format(dailyRange.end, "d MMM yyyy")}`
                    : `${format(monthlyRange.startMonth, "MMM yyyy")} – ${format(monthlyRange.endMonth, "MMM yyyy")}`}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-72 p-4 space-y-4" align="end">
              <div className="flex space-x-1 bg-slate-100 p-1 rounded-lg">
                <button
                  onClick={() => handleTimeModeChange("daily")}
                  className={`flex-1 px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
                    timeMode === "daily"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Daily
                </button>
                <button
                  onClick={() => handleTimeModeChange("monthly")}
                  className={`flex-1 px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
                    timeMode === "monthly"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Monthly
                </button>
              </div>

              <div className="space-y-3">
                {timeMode === "daily" ? (
                  <>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500">From</p>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full h-9 pl-3 pr-2 text-sm font-normal justify-between text-slate-700">
                            {format(dailyRange.start, "dd MMM yyyy")}
                            <CalendarIcon className="h-4 w-4 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={dailyRange.start}
                            onSelect={(date) => {
                              if (!date) return;
                              setDailyRange(prev => ({
                                start: date,
                                end: date >= prev.end ? addDays(date, 1) : prev.end,
                              }));
                            }}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500">To</p>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full h-9 pl-3 pr-2 text-sm font-normal justify-between text-slate-700">
                            {format(dailyRange.end, "dd MMM yyyy")}
                            <CalendarIcon className="h-4 w-4 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={dailyRange.end}
                            onSelect={(date) => {
                              if (!date) return;
                              setDailyRange(prev => ({
                                start: prev.start,
                                end: date <= prev.start ? addDays(prev.start, 1) : date,
                              }));
                            }}
                            disabled={(date) => date <= dailyRange.start}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <p className="text-xs text-slate-400">{daysToRender} days</p>
                  </>
                ) : (
                  <>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500">From</p>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full h-9 pl-3 pr-2 text-sm font-normal justify-between text-slate-700">
                            {format(monthlyRange.startMonth, "MMM yyyy")}
                            <CalendarIcon className="h-4 w-4 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <MonthPicker
                            selected={monthlyRange.startMonth}
                            onSelect={(date) => {
                              setMonthlyRange(prev => ({
                                startMonth: date,
                                endMonth: date > prev.endMonth ? date : prev.endMonth,
                              }));
                            }}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500">To</p>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full h-9 pl-3 pr-2 text-sm font-normal justify-between text-slate-700">
                            {format(monthlyRange.endMonth, "MMM yyyy")}
                            <CalendarIcon className="h-4 w-4 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <MonthPicker
                            selected={monthlyRange.endMonth}
                            onSelect={(date) => {
                              setMonthlyRange(prev => ({
                                startMonth: prev.startMonth,
                                endMonth: date < prev.startMonth ? prev.startMonth : date,
                              }));
                            }}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <p className="text-xs text-slate-400">{months.length} months</p>
                  </>
                )}
              </div>
            </PopoverContent>
          </Popover>

          {/* Actions Popover */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="h-9 px-3 text-sm font-normal gap-2 text-slate-700">
                <Plus className="h-4 w-4" />
                Actions
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-44 p-1" align="end">
              <button
                onClick={() => setIsCreateTaskOpen(true)}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 rounded-md transition-colors"
              >
                <Plus className="w-4 h-4" /> New Task
              </button>
              <button
                onClick={() => setIsCreatePICOpen(true)}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 rounded-md transition-colors"
              >
                <User className="w-4 h-4" /> New PIC
              </button>
              <button
                onClick={() => setIsManageRolesOpen(true)}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-500 hover:bg-slate-50 rounded-md transition-colors"
              >
                <Layers className="w-4 h-4" /> Roles
              </button>
              <div className="my-1 border-t border-slate-100" />
              <button
                onClick={() => setIsCreateProjectOpen(true)}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-md transition-colors"
              >
                <Plus className="w-4 h-4" /> New Project
              </button>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div
          className="min-w-fit"
          style={{
            display: "grid",
            gridTemplateColumns:
              timeMode === "daily"
                ? `250px repeat(${daysToRender}, minmax(40px, 1fr))`
                : `250px repeat(${months.length}, minmax(80px, 1fr))`,
          }}
        >
          {/* HEADER ROW — label cell */}
          <div className="border-b border-r border-slate-200 bg-slate-50 p-3 sticky left-0 z-20 shadow-[1px_0_0_0_#e2e8f0]">
            <span className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-2">
              {viewBy === "project" ? "Projects & PICs" : "PICs & Projects"}
            </span>
          </div>

          {/* HEADER ROW — column cells */}
          {timeMode === "daily"
            ? days.map((day, i) => (
                <div
                  key={i}
                  className={`border-b border-r border-slate-200 p-2 text-center flex flex-col items-center justify-center
                    ${isSameDay(day, new Date()) ? "bg-blue-50/50" : isWeekend(day) ? "bg-slate-100" : "bg-slate-50"}
                  `}
                >
                  <span className="text-[10px] text-slate-400 font-medium uppercase">
                    {format(day, "E")}
                  </span>
                  <span
                    className={`text-sm font-semibold ${isSameDay(day, new Date()) ? "text-blue-600" : "text-slate-700"}`}
                  >
                    {format(day, "d")}
                  </span>
                </div>
              ))
            : months.map((month, i) => (
                <div
                  key={i}
                  className="border-b border-r border-slate-200 p-2 text-center flex items-center justify-center bg-slate-50"
                >
                  <span className="text-xs font-semibold text-slate-600">
                    {format(month, "MMM yyyy")}
                  </span>
                </div>
              ))}

          {/* PROJECT VIEW */}
          {viewBy === "project" &&
            sortedProjectViewData.map((project) => (
              <div key={project.id} className="contents group">
                <div
                  className={`border-b border-r border-slate-200 bg-slate-100/80 p-3 sticky left-0 z-20 font-semibold text-slate-800 hover:bg-slate-200 transition-colors flex items-center gap-2 ${dragOverRowId === project.id && draggedRowId !== project.id ? "ring-2 ring-inset ring-blue-400 bg-blue-50" : ""}`}
                  style={{ gridColumn: 1 }}
                  onDragOver={(e) => {
                    if (e.dataTransfer.types.includes("application/x-row-id")) {
                      e.preventDefault();
                      setDragOverRowId(project.id);
                    }
                  }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOverRowId(null); }}
                  onDrop={(e) => {
                    const id = e.dataTransfer.getData("application/x-row-id");
                    if (id) reorderRow(setProjectOrder, id, project.id);
                    setDragOverRowId(null);
                  }}
                >
                  <span
                    className="cursor-grab active:cursor-grabbing shrink-0 text-slate-400 hover:text-slate-600"
                    draggable
                    onDragStart={(e) => {
                      e.stopPropagation();
                      e.dataTransfer.setData("application/x-row-id", project.id);
                      setDraggedRowId(project.id);
                    }}
                    onDragEnd={() => { setDraggedRowId(null); setDragOverRowId(null); }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <GripVertical className="w-4 h-4" />
                  </span>
                  <span
                    className="truncate cursor-pointer"
                    onClick={() => setEditingProject(project)}
                    title={project.name}
                  >
                    {project.name}
                  </span>
                </div>
                <div
                  className="border-b border-slate-200 bg-slate-50/50 relative"
                  style={{ gridColumn: `2 / span ${colCount}` }}
                >
                  <div className="absolute inset-0 pointer-events-none flex">
                    {timeMode === "daily"
                      ? days.map((day, i) => (
                          <div
                            key={i}
                            className={`flex-1 border-r border-slate-200/50 ${isSameDay(day, new Date()) ? "bg-blue-50/20" : ""} ${isWeekend(day) ? "bg-slate-100/60" : ""}`}
                          />
                        ))
                      : months.map((_, i) => (
                          <div key={i} className="flex-1 border-r border-slate-200/50" />
                        ))}
                  </div>
                </div>

                {project.groupedUsers.map(({ user, tasks: userTasks }) => {
                  const hasConflict = userTasks.some((t) => conflicts.includes(t.id));
                  const hasPairedOverlap = userTasks.some((t) => pairedOverlapIds.includes(t.id));
                  return (
                    <div key={user.id} className="contents">
                      <div
                        className="border-b border-r border-slate-100 bg-white p-3 sticky left-0 z-20 text-sm text-slate-600 pl-8 flex justify-between items-center group-hover:bg-slate-50 transition-colors"
                        style={{ gridColumn: 1 }}
                      >
                        <span>{user.name}</span>
                        <span className="flex items-center gap-1">
                          {hasConflict && (
                            <span className="text-amber-500" title="Scheduling Conflict!">⚠️</span>
                          )}
                          {hasPairedOverlap && (
                            <span className="text-teal-500" title="Intentional parallel task">🔗</span>
                          )}
                        </span>
                      </div>
                      {timeMode === "daily"
                        ? renderTrackContainer(userTasks, user.name, project.name)
                        : renderMonthlyTrackContainer(userTasks, user.name, project.name)}
                    </div>
                  );
                })}
              </div>
            ))}

          {/* PIC VIEW */}
          {viewBy === "pic" &&
            sortedPicViewData.map((user) => (
              <div key={user.id} className="contents group">
                <div
                  className={`border-b border-r border-slate-200 bg-slate-100/80 p-3 sticky left-0 z-20 hover:bg-slate-200 transition-colors flex items-center gap-2 ${dragOverRowId === user.id && draggedRowId !== user.id ? "ring-2 ring-inset ring-blue-400 bg-blue-50" : ""}`}
                  style={{ gridColumn: 1 }}
                  onDragOver={(e) => {
                    if (e.dataTransfer.types.includes("application/x-row-id")) {
                      e.preventDefault();
                      setDragOverRowId(user.id);
                    }
                  }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOverRowId(null); }}
                  onDrop={(e) => {
                    const id = e.dataTransfer.getData("application/x-row-id");
                    if (id) reorderRow(setPicOrder, id, user.id);
                    setDragOverRowId(null);
                  }}
                >
                  <span
                    className="cursor-grab active:cursor-grabbing shrink-0 text-slate-400 hover:text-slate-600"
                    draggable
                    onDragStart={(e) => {
                      e.stopPropagation();
                      e.dataTransfer.setData("application/x-row-id", user.id);
                      setDraggedRowId(user.id);
                    }}
                    onDragEnd={() => { setDraggedRowId(null); setDragOverRowId(null); }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <GripVertical className="w-4 h-4" />
                  </span>
                  <div
                    className="min-w-0 cursor-pointer"
                    onClick={() => setEditingPIC(user)}
                    title="Click to edit PIC"
                  >
                    <div className="font-semibold text-slate-800 truncate">{user.name}</div>
                    {user.userRoles.length > 0 && (
                      <div className="text-xs text-slate-500 truncate">
                        {user.userRoles.map(ur => ur.role.name).join(", ")}
                      </div>
                    )}
                  </div>
                </div>
                <div
                  className="border-b border-slate-200 bg-slate-50/50 relative"
                  style={{ gridColumn: `2 / span ${colCount}` }}
                >
                  <div className="absolute inset-0 pointer-events-none flex">
                    {timeMode === "daily"
                      ? days.map((day, i) => (
                          <div
                            key={i}
                            className={`flex-1 border-r border-slate-200/50 ${isSameDay(day, new Date()) ? "bg-blue-50/20" : ""} ${isWeekend(day) ? "bg-slate-100/60" : ""}`}
                          />
                        ))
                      : months.map((_, i) => (
                          <div key={i} className="flex-1 border-r border-slate-200/50" />
                        ))}
                  </div>
                </div>

                {user.groupedProjects.map(({ project, tasks: projTasks }) => {
                  const hasConflict = projTasks.some((t) => conflicts.includes(t.id));
                  const hasPairedOverlap = projTasks.some((t) => pairedOverlapIds.includes(t.id));
                  return (
                    <div key={project.id} className="contents">
                      <div
                        className="border-b border-r border-slate-100 bg-white p-3 sticky left-0 z-20 text-sm text-slate-600 pl-8 flex justify-between items-center group-hover:bg-slate-50 transition-colors"
                        style={{ gridColumn: 1 }}
                      >
                        <span className="truncate">{project.name}</span>
                        <span className="flex items-center gap-1 shrink-0">
                          {hasConflict && (
                            <span className="text-amber-500" title="Scheduling Conflict!">⚠️</span>
                          )}
                          {hasPairedOverlap && (
                            <span className="text-teal-500" title="Intentional parallel task">🔗</span>
                          )}
                        </span>
                      </div>
                      {timeMode === "daily"
                        ? renderTrackContainer(projTasks, user.name, project.name)
                        : renderMonthlyTrackContainer(projTasks, user.name, project.name)}
                    </div>
                  );
                })}
              </div>
            ))}
        </div>
      </div>

      <TaskModal
        task={selectedTask}
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        userRolesMap={userRolesMap}
        users={users.map(u => ({ id: u.id, name: u.name }))}
      />

      <CreateProjectModal
        open={isCreateProjectOpen}
        onOpenChange={setIsCreateProjectOpen}
      />

      <EditProjectModal
        project={editingProject}
        onClose={() => setEditingProject(null)}
      />

      <CreatePICModal
        open={isCreatePICOpen}
        onOpenChange={setIsCreatePICOpen}
        roles={roles}
      />

      <ManageRolesModal
        open={isManageRolesOpen}
        onOpenChange={setIsManageRolesOpen}
        roles={roles}
      />

      <CreateTaskModal
        open={isCreateTaskOpen}
        onOpenChange={setIsCreateTaskOpen}
        projects={projects}
        users={users}
        userRolesMap={userRolesMap}
      />

      <EditPICModal
        pic={editingPIC}
        onClose={() => setEditingPIC(null)}
        allRoles={roles}
      />
    </div>
  );
}
