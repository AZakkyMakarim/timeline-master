import { getProjectsWithTasks } from "@/actions/timeline";
import ProjectsTable from "@/components/projects/ProjectsTable";

export default async function ProjectsPage() {
  const projects = await getProjectsWithTasks();

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage all projects and their details.
        </p>
      </div>
      <ProjectsTable projects={projects} />
    </div>
  );
}
