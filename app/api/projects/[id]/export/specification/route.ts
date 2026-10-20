import { getExportMarkdown } from "@/lib/export";
import { jsonError } from "@/lib/projects/http";
import { ensureUser } from "@/lib/projects/users";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const { filename, markdown } = await getExportMarkdown(
      user,
      id,
      "specification",
    );
    return new Response(markdown, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
