import {
  getFrontendSpec,
  updateFrontendSpec,
  type FrontendSpecDocument,
} from "@/lib/frontend";
import { jsonError, jsonOk } from "@/lib/projects/http";
import { ensureUser } from "@/lib/projects/users";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const payload = await getFrontendSpec(user, id);
    return jsonOk(payload);
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const body = (await request.json()) as Partial<FrontendSpecDocument> & {
      version?: number;
    };
    const payload = await updateFrontendSpec(
      user,
      id,
      {
        explanation: body.explanation,
        screens: body.screens,
        navigations: body.navigations,
        mockups: body.mockups,
        actionMatrix: body.actionMatrix,
      },
      body.version ?? 0,
    );
    return jsonOk(payload);
  } catch (error) {
    return jsonError(error);
  }
}
