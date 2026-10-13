import { NextResponse } from "next/server";
import { evaluateDefinition, markDefinitionReady } from "@/lib/definition";
import { AppError } from "@/lib/projects/errors";
import { jsonError, jsonOk } from "@/lib/projects/http";
import { ensureUser } from "@/lib/projects/users";
import { prisma } from "@/lib/db";

export const instant = false;

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const user = await ensureUser();
    const payload = await markDefinitionReady(user, id);
    return jsonOk(payload);
  } catch (error) {
    if (error instanceof AppError && error.code === "UNPROCESSABLE") {
      const { id } = await context.params;
      const definition = await prisma.productDefinition.findUnique({
        where: { projectId: id },
      });
      const sections =
        definition && typeof definition.sections === "object"
          ? definition.sections
          : {};
      const evaluation = evaluateDefinition(
        sections as Parameters<typeof evaluateDefinition>[0],
      );
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
          blockers: evaluation.blockers.filter((b) => b.severity === "BLOCKING"),
        },
        { status: 422 },
      );
    }
    return jsonError(error);
  }
}
