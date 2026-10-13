import { ensureUser } from "@/lib/projects/users";
import { createProject, listProjectsForUser } from "@/lib/projects/service";
import { jsonError, jsonOk } from "@/lib/projects/http";

export const instant = false;

export async function GET() {
  try {
    const user = await ensureUser();
    const projects = await listProjectsForUser(user);
    return jsonOk({
      projects: projects.map((project) => ({
        id: project.id,
        name: project.name,
        version: project.version,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        role: project.members[0]?.role ?? null,
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await ensureUser();
    const body = (await request.json()) as { name?: string };
    const project = await createProject(user, body.name ?? "");
    return jsonOk(
      {
        project: {
          id: project.id,
          name: project.name,
          version: project.version,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
        },
      },
      201,
    );
  } catch (error) {
    return jsonError(error);
  }
}
