"use client";

import { AlertTriangle } from "lucide-react";

type ConflictDetail = {
  userId: string;
  userName: string;
  task1: { id: string; title: string; projectName: string; status: string | null };
  task2: { id: string; title: string; projectName: string; status: string | null };
};

export default function ConflictDashboard({
  conflicts,
}: {
  conflicts: any[]; // Using any to simplify MVP typing from the server action
}) {
  if (!conflicts || conflicts.length === 0) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center shadow-sm">
        <div className="h-8 w-8 rounded-full bg-emerald-100 flex items-center justify-center mr-3">
          <span className="text-emerald-600 font-bold">✓</span>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-emerald-800">All clear!</h3>
          <p className="text-xs text-emerald-600">No scheduling conflicts detected across all PICs.</p>
        </div>
      </div>
    );
  }

  // Group conflicts by User (PIC) to show Overloaded PICs
  const overloadedPics = conflicts.reduce((acc: Record<string, any[]>, conflict) => {
    if (!acc[conflict.userName]) acc[conflict.userName] = [];
    acc[conflict.userName].push(conflict);
    return acc;
  }, {});

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 shadow-sm">
      <div className="flex items-start mb-4">
        <div className="h-10 w-10 rounded-full bg-amber-100 flex items-center justify-center mr-3 mt-1 shrink-0">
          <AlertTriangle className="h-5 w-5 text-amber-600" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-amber-900">
            {conflicts.length} Conflict{conflicts.length > 1 ? "s" : ""} Detected
          </h2>
          <p className="text-sm text-amber-700 mt-1">
            The following PICs have overlapping tasks that are not marked as "Done". Please adjust their timelines.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
        {Object.entries(overloadedPics).map(([picName, picConflicts]) => (
          <div key={picName} className="bg-white rounded-lg border border-amber-200 p-4 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-3 flex items-center justify-between">
              {picName}
              <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-amber-100 text-amber-700 text-xs font-bold">
                {picConflicts.length}
              </span>
            </h3>
            
            <div className="space-y-3">
              {picConflicts.map((c, idx) => (
                <div key={idx} className="text-sm bg-slate-50 border border-slate-100 p-2 rounded relative">
                  <div className="absolute -left-px top-2 bottom-2 w-[3px] bg-red-400 rounded-r" />
                  <p className="font-semibold text-slate-700 truncate pl-2">{c.task1.title}</p>
                  <p className="text-xs text-slate-500 mb-1 pl-2">{c.task1.project?.name || "Project"}</p>
                  
                  <div className="text-slate-400 text-xs text-center my-1 font-medium italic">overlaps with</div>
                  
                  <p className="font-semibold text-slate-700 truncate pl-2">{c.task2.title}</p>
                  <p className="text-xs text-slate-500 pl-2">{c.task2.project?.name || "Project"}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
