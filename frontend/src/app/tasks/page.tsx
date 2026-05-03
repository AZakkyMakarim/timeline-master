import { getAllTasksFlat, getProjects, getUsersWithTasks } from "@/actions/timeline";
import TasksTable from "@/components/tasks/TasksTable";

export default async function TasksPage() {
  const [tasks, projects, users] = await Promise.all([
    getAllTasksFlat(),
    getProjects(),
    getUsersWithTasks(),
  ]);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        <p className="text-muted-foreground text-sm mt-1">
          View and manage all task assignments across projects.
        </p>
      </div>
      <TasksTable tasks={tasks} projects={projects} users={users} />
    </div>
  );
}
