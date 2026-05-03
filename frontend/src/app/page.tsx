import { getProjectsWithTasks, getUsersWithTasks, getOverlappingTasks, getRoles } from "@/actions/timeline";
import TimelineBoard from "@/components/timeline/TimelineBoard";
import ConflictDashboard from "@/components/timeline/ConflictDashboard";

export default async function Home() {
  const projects = await getProjectsWithTasks();
  const users = await getUsersWithTasks();
  const conflicts = await getOverlappingTasks();
  const roles = await getRoles();

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 p-4 sm:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Project Timeline</h1>
          <p className="text-slate-500 mt-2">Visualize PIC assignments and detect scheduling overlaps.</p>
          <p className="block md:hidden text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-3 py-2 mt-2">
            Timeline view is optimized for desktop.
          </p>
        </div>

        <ConflictDashboard conflicts={conflicts.conflictDetails} />
        
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <TimelineBoard
            projects={projects}
            users={users}
            conflicts={conflicts.conflictingTaskIds}
            pairedOverlapIds={conflicts.pairedOverlapTaskIds}
            roles={roles}
          />
        </div>
      </div>
    </main>
  );
}
