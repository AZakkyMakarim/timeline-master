import "dotenv/config";
import { db } from "../index";
import { users, projects, tasks } from "../schema";

async function main() {
  console.log("Seeding database...");

  // Clear existing data (optional, useful for reset)
  await db.delete(tasks);
  await db.delete(projects);
  await db.delete(users);

  // 1. Seed Users
  const insertedUsers = await db
    .insert(users)
    .values([
      { name: "Budi Santoso" },
      { name: "Siti Aminah" },
      { name: "Anton Wijaya" },
    ])
    .returning({ id: users.id });

  // 2. Seed Projects
  const insertedProjects = await db
    .insert(projects)
    .values([
      { name: "Web Portal Alpha", description: "Internal company portal", status: "Active" },
      { name: "Mobile App Beta", description: "Customer facing app", status: "Active" },
      { name: "Dashboard Gamma", description: "Admin analytics", status: "Active" },
    ])
    .returning({ id: projects.id });

  // 3. Seed Tasks (with deliberate overlap for Budi)
  // Date format: YYYY-MM-DD
  const today = new Date();
  
  const formatDate = (date: Date) => date.toISOString().split("T")[0];
  
  const datePlusDays = (days: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    return formatDate(d);
  };

  await db.insert(tasks).values([
    // Anton: Design phase
    {
      projectId: insertedProjects[0].id,
      userId: insertedUsers[2].id, // Anton
      title: "Design Homepage",
      status: "Done",
      startDate: datePlusDays(-5),
      endDate: datePlusDays(-1),
      notes: "Approved by client",
    },
    
    // Budi: Web Portal Alpha (Normal)
    {
      projectId: insertedProjects[0].id,
      userId: insertedUsers[0].id, // Budi
      title: "Slicing Homepage",
      status: "In Progress",
      startDate: datePlusDays(0), // Starts today
      endDate: datePlusDays(5),
    },

    // Budi: Mobile App Beta (OVERLAP WITH ABOVE)
    {
      projectId: insertedProjects[1].id,
      userId: insertedUsers[0].id, // Budi
      title: "Fix Login Screen",
      status: "To Do",
      startDate: datePlusDays(3), // Overlaps on day 3, 4, 5
      endDate: datePlusDays(8),
      notes: "Urgent fix requested",
    },

    // Siti: Web Portal Alpha
    {
      projectId: insertedProjects[0].id,
      userId: insertedUsers[1].id, // Siti
      title: "Setup API Routes",
      status: "In Progress",
      startDate: datePlusDays(1),
      endDate: datePlusDays(7),
    },
    
    // Siti: Dashboard Gamma (Slight overlap, but manageable)
    {
      projectId: insertedProjects[2].id,
      userId: insertedUsers[1].id, // Siti
      title: "Database Migration",
      status: "To Do",
      startDate: datePlusDays(6),
      endDate: datePlusDays(10),
    }
  ]);

  console.log("Seeding complete!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => {
    process.exit(0);
  });
