import { pgTable, uuid, varchar, text, date, timestamp, unique } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// 0. Roles
export const roles = pgTable("roles", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const rolesRelations = relations(roles, ({ many }) => ({
  userRoles: many(userRoles),
  tasks: many(tasks),
}));

// 1. Users (PICs)
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const usersRelations = relations(users, ({ many }) => ({
  tasks: many(tasks),
  userRoles: many(userRoles),
}));

// 1a. User Roles (junction: users ↔ roles)
export const userRoles = pgTable("user_roles", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  roleId: uuid("role_id").references(() => roles.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  unique("user_roles_unique").on(t.userId, t.roleId),
]);

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  user: one(users, { fields: [userRoles.userId], references: [users.id] }),
  role: one(roles, { fields: [userRoles.roleId], references: [roles.id] }),
}));

// 2. Projects
export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  status: varchar("status", { length: 50 }).default("Active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const projectsRelations = relations(projects, ({ many }) => ({
  tasks: many(tasks),
}));

// 3. Tasks (Timeline Assignments)
export const tasks = pgTable("tasks", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").references(() => projects.id).notNull(),
  userId: uuid("user_id").references(() => users.id),
  roleId: uuid("role_id").references(() => roles.id),
  title: varchar("title", { length: 255 }).notNull(),
  status: varchar("status", { length: 50 }).default("To Do"),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  project: one(projects, {
    fields: [tasks.projectId],
    references: [projects.id],
  }),
  user: one(users, {
    fields: [tasks.userId],
    references: [users.id],
  }),
  role: one(roles, {
    fields: [tasks.roleId],
    references: [roles.id],
  }),
  pairedAs: many(taskPairs, { relationName: "taskA" }),
  pairedWith: many(taskPairs, { relationName: "taskB" }),
}));

// 4. Task Pairs (intentional parallel task relationships)
export const taskPairs = pgTable("task_pairs", {
  id: uuid("id").defaultRandom().primaryKey(),
  taskAId: uuid("task_a_id").references(() => tasks.id).notNull(),
  taskBId: uuid("task_b_id").references(() => tasks.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [
  unique("task_pairs_unique").on(t.taskAId, t.taskBId),
]);

export const taskPairsRelations = relations(taskPairs, ({ one }) => ({
  taskA: one(tasks, {
    fields: [taskPairs.taskAId],
    references: [tasks.id],
    relationName: "taskA",
  }),
  taskB: one(tasks, {
    fields: [taskPairs.taskBId],
    references: [tasks.id],
    relationName: "taskB",
  }),
}));
