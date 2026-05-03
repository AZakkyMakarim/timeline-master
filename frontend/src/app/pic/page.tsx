import { getUsersWithTasks, getRoles } from "@/actions/timeline";
import PICTable from "@/components/pic/PICTable";

export default async function PICPage() {
  const [users, roles] = await Promise.all([
    getUsersWithTasks(),
    getRoles(),
  ]);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">PIC</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage persons in charge and their role assignments.
        </p>
      </div>
      <PICTable users={users} roles={roles} />
    </div>
  );
}
