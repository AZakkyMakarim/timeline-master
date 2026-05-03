"use server";

import { db } from "@/db";
import { projects, tasks, users, roles, userRoles, taskPairs } from "@/db/schema";
import { eq, ne, and, or, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";

// ----------------------------------------------------------------------
// DATA FETCHING ACTIONS
// ----------------------------------------------------------------------

export async function getProjectsWithTasks() {
  const allProjects = await db.query.projects.findMany({
    where: isNull(projects.deletedAt),
    with: {
      tasks: {
        where: isNull(tasks.deletedAt),
        with: { user: true },
        orderBy: (tasks, { asc }) => [asc(tasks.startDate), asc(tasks.title)],
      },
    },
    orderBy: (projects, { asc }) => [asc(projects.name)],
  });
  return allProjects;
}

export async function getProjects() {
  return db.query.projects.findMany({
    where: isNull(projects.deletedAt),
    orderBy: (projects, { asc }) => [asc(projects.name)],
  });
}

export async function getAllTasksFlat() {
  return db.query.tasks.findMany({
    where: isNull(tasks.deletedAt),
    with: {
      project: true,
      user: true,
      role: true,
    },
    orderBy: (tasks, { asc }) => [asc(tasks.startDate), asc(tasks.title)],
  });
}

export async function getUsersWithTasks() {
  const allUsers = await db.query.users.findMany({
    where: isNull(users.deletedAt),
    with: {
      tasks: {
        where: isNull(tasks.deletedAt),
        with: { project: true },
        orderBy: (tasks, { asc }) => [asc(tasks.startDate), asc(tasks.title)],
      },
      userRoles: {
        with: { role: true },
      },
    },
    orderBy: (users, { asc }) => [asc(users.name)],
  });
  return allUsers;
}

export async function getOverlappingTasks() {
  const [activeTasks, allPairs] = await Promise.all([
    db.query.tasks.findMany({
      where: and(ne(tasks.status, 'Done'), isNull(tasks.deletedAt)),
      with: { user: true, project: true },
    }),
    db.select({ taskAId: taskPairs.taskAId, taskBId: taskPairs.taskBId }).from(taskPairs),
  ]);

  const pairedSet = new Set(allPairs.map(p => `${p.taskAId}-${p.taskBId}`));

  const conflictDetails: Array<{
    userId: string;
    userName: string;
    task1: typeof activeTasks[0];
    task2: typeof activeTasks[0];
  }> = [];

  const conflictingTaskIds = new Set<string>();
  const pairedOverlapTaskIds = new Set<string>();

  for (let i = 0; i < activeTasks.length; i++) {
    for (let j = i + 1; j < activeTasks.length; j++) {
      const t1 = activeTasks[i];
      const t2 = activeTasks[j];

      if (t1.userId && t1.userId === t2.userId) {
        const t1Start = new Date(t1.startDate).getTime();
        const t1End = new Date(t1.endDate).getTime();
        const t2Start = new Date(t2.startDate).getTime();
        const t2End = new Date(t2.endDate).getTime();

        if (t1Start <= t2End && t1End >= t2Start) {
          const key = [t1.id, t2.id].sort().join('-');
          if (pairedSet.has(key)) {
            pairedOverlapTaskIds.add(t1.id);
            pairedOverlapTaskIds.add(t2.id);
          } else {
            conflictDetails.push({
              userId: t1.userId,
              userName: t1.user?.name ?? 'Unassigned',
              task1: t1,
              task2: t2,
            });
            conflictingTaskIds.add(t1.id);
            conflictingTaskIds.add(t2.id);
          }
        }
      }
    }
  }

  return {
    conflictingTaskIds: Array.from(conflictingTaskIds),
    pairedOverlapTaskIds: Array.from(pairedOverlapTaskIds),
    conflictDetails,
  };
}

export async function getTaskPairsForTask(taskId: string) {
  const [asTaskA, asTaskB] = await Promise.all([
    db.select({ id: taskPairs.taskBId, title: tasks.title, projectName: projects.name })
      .from(taskPairs)
      .innerJoin(tasks, eq(taskPairs.taskBId, tasks.id))
      .leftJoin(projects, eq(tasks.projectId, projects.id))
      .where(eq(taskPairs.taskAId, taskId)),

    db.select({ id: taskPairs.taskAId, title: tasks.title, projectName: projects.name })
      .from(taskPairs)
      .innerJoin(tasks, eq(taskPairs.taskAId, tasks.id))
      .leftJoin(projects, eq(tasks.projectId, projects.id))
      .where(eq(taskPairs.taskBId, taskId)),
  ]);

  return [...asTaskA, ...asTaskB].map(r => ({
    id: r.id,
    title: r.title,
    projectName: r.projectName ?? '',
  }));
}

export async function getAllTasksForPairing() {
  const allTasks = await db.query.tasks.findMany({
    where: isNull(tasks.deletedAt),
    with: { project: true },
    orderBy: (tasks, { asc }) => [asc(tasks.title)],
  });
  return allTasks.map(t => ({
    id: t.id,
    title: t.title,
    projectName: t.project?.name ?? '',
  }));
}

export async function addTaskPair(taskAId: string, taskBId: string) {
  const [a, b] = [taskAId, taskBId].sort();
  await db.insert(taskPairs).values({ taskAId: a, taskBId: b }).onConflictDoNothing();
  revalidatePath("/", "layout");
  return { success: true };
}

export async function removeTaskPair(taskAId: string, taskBId: string) {
  const [a, b] = [taskAId, taskBId].sort();
  await db.delete(taskPairs).where(
    and(eq(taskPairs.taskAId, a), eq(taskPairs.taskBId, b))
  );
  revalidatePath("/", "layout");
  return { success: true };
}

// ----------------------------------------------------------------------
// DATA MUTATION ACTIONS
// ----------------------------------------------------------------------

export async function deleteTask(taskId: string) {
  await db.update(tasks)
    .set({ deletedAt: new Date() })
    .where(and(eq(tasks.id, taskId), isNull(tasks.deletedAt)));
  revalidatePath("/", "layout");
  return { success: true };
}

export async function updateTask(taskId: string, data: {
  title?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  notes?: string;
  roleId?: string | null;
  userId?: string | null;
}) {
  await db.update(tasks)
    .set({
      ...data,
      roleId: data.roleId || null,
      userId: data.userId || null,
      updatedAt: new Date(),
    })
    .where(and(eq(tasks.id, taskId), isNull(tasks.deletedAt)));

  revalidatePath("/", "layout");
  return { success: true };
}

export async function createTask(data: {
  projectId: string;
  userId?: string;
  roleId?: string;
  title: string;
  status: string;
  startDate: string;
  endDate: string;
  notes?: string;
}) {
  await db.insert(tasks).values({ ...data, userId: data.userId ?? null, roleId: data.roleId ?? null });
  revalidatePath("/", "layout");
  return { success: true };
}

export async function createProject(data: {
  name: string;
  description?: string;
}) {
  await db.insert(projects).values({ name: data.name, description: data.description });
  revalidatePath("/", "layout");
  return { success: true };
}

export async function getRoles() {
  const allRoles = await db.query.roles.findMany({
    where: isNull(roles.deletedAt),
    orderBy: (roles, { asc }) => [asc(roles.name)],
  });
  return allRoles;
}

export async function createRole(name: string) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Role name is required");
  await db.insert(roles).values({ name: trimmed });
  revalidatePath("/", "layout");
  return { success: true };
}

export async function deleteRole(id: string) {
  const now = new Date();
  await db.update(roles)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(roles.id, id), isNull(roles.deletedAt)));
  revalidatePath("/", "layout");
  return { success: true };
}

export async function createUserWithRoles(data: {
  name: string;
  roleIds: string[];
}) {
  const [user] = await db.insert(users).values({ name: data.name.trim() }).returning({ id: users.id });
  if (data.roleIds.length > 0)
    await db.insert(userRoles).values(data.roleIds.map(roleId => ({ userId: user.id, roleId })));
  revalidatePath("/", "layout");
  return { id: user.id };
}

export async function setUserRoles(userId: string, roleIds: string[]) {
  await db.delete(userRoles).where(eq(userRoles.userId, userId));
  if (roleIds.length > 0)
    await db.insert(userRoles).values(roleIds.map(roleId => ({ userId, roleId })));
  revalidatePath("/", "layout");
}

export async function deleteUser(id: string) {
  const now = new Date();
  await db.update(users)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(users.id, id), isNull(users.deletedAt)));
  revalidatePath("/", "layout");
  return { success: true };
}

export async function updateUser(id: string, data: {
  name?: string;
}) {
  await db.update(users)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(users.id, id), isNull(users.deletedAt)));
  revalidatePath("/", "layout");
  return { success: true };
}

export async function updateProject(id: string, data: {
  name?: string;
  description?: string | null;
}) {
  await db.update(projects)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(projects.id, id), isNull(projects.deletedAt)));
  revalidatePath("/", "layout");
  return { success: true };
}

export async function deleteProject(id: string) {
  const now = new Date();
  await db.update(tasks)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(tasks.projectId, id), isNull(tasks.deletedAt)));
  await db.update(projects)
    .set({ deletedAt: now, updatedAt: now })
    .where(eq(projects.id, id));
  revalidatePath("/", "layout");
  return { success: true };
}
