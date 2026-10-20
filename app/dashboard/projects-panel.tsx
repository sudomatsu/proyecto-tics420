"use client";

import {
  ChevronRight,
  FolderPlus,
  Loader2,
  Mail,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  FieldInput,
  Panel,
  PrimaryButton,
} from "@/app/components/ui/page-shell";
import { alertError, toastError, toastSuccess, withLoading } from "@/lib/swal";

type ProjectRow = {
  id: string;
  name: string;
  version: number;
  role: string | null;
  updatedAt: string;
};

type InvitationRow = {
  id: string;
  role: string;
  project: { id: string; name: string };
  invitedBy: { email: string };
};

export function ProjectsPanel() {
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      await withLoading(
        {
          title: "Cargando dashboard",
          text: "Obteniendo proyectos e invitaciones…",
        },
        async () => {
          const [projectsRes, invitationsRes] = await Promise.all([
            fetch("/api/projects"),
            fetch("/api/invitations"),
          ]);

          if (!projectsRes.ok) {
            const body = await projectsRes.json();
            throw new Error(
              body.error ?? "No se pudieron cargar los proyectos",
            );
          }
          if (!invitationsRes.ok) {
            const body = await invitationsRes.json();
            throw new Error(
              body.error ?? "No se pudieron cargar invitaciones",
            );
          }

          const projectsBody = await projectsRes.json();
          const invitationsBody = await invitationsRes.json();
          setProjects(projectsBody.projects);
          setInvitations(invitationsBody.invitations);
        },
      );
    } catch (err) {
      await alertError(
        "Error al cargar",
        err instanceof Error ? err.message : "Error desconocido",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    void load();
  }, [load]);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo crear el proyecto");
        return;
      }
      setName("");
      await toastSuccess(`Proyecto "${body.project.name}" creado`);
      await load();
    } finally {
      setCreating(false);
    }
  }

  async function acceptInvitation(id: string, projectName: string) {
    if (acceptingId) return;
    setAcceptingId(id);
    try {
      const res = await fetch(`/api/invitations/${id}/accept`, {
        method: "POST",
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo aceptar la invitación");
        return;
      }
      await toastSuccess(`Te uniste a "${projectName}"`);
      await load();
    } finally {
      setAcceptingId(null);
    }
  }

  if (loading) {
    return <div className="h-40 animate-pulse rounded-2xl bg-teal-50/80" />;
  }

  return (
    <div className="animate-fade-up flex flex-col gap-6">
      {invitations.length > 0 ? (
        <Panel
          title="Invitaciones pendientes"
          description="Acepta para unirte al proyecto con el rol asignado."
          icon={Mail}
        >
          <ul className="animate-stagger flex flex-col gap-2">
            {invitations.map((invitation) => {
              const busy = acceptingId === invitation.id;
              return (
                <li
                  key={invitation.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-100 bg-gradient-to-r from-amber-50/80 to-white px-4 py-3.5"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {invitation.project.name}
                    </p>
                    <p className="text-sm text-slate-600">
                      {invitation.invitedBy.email} · rol {invitation.role}
                    </p>
                  </div>
                  <PrimaryButton
                    type="button"
                    disabled={busy || acceptingId !== null}
                    onClick={() =>
                      void acceptInvitation(
                        invitation.id,
                        invitation.project.name,
                      )
                    }
                  >
                    {busy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Aceptando…
                      </>
                    ) : (
                      "Aceptar"
                    )}
                  </PrimaryButton>
                </li>
              );
            })}
          </ul>
        </Panel>
      ) : null}

      <Panel
        title="Tus proyectos"
        description="Cada proyecto tiene su propio pipeline de especificación."
        icon={FolderPlus}
      >
        <form
          onSubmit={onCreate}
          className="mb-5 flex flex-wrap gap-3 rounded-xl border border-dashed border-teal-200/80 bg-teal-50/30 p-3"
        >
          <FieldInput
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nombre del proyecto"
            disabled={creating}
            className="min-w-[220px] flex-1 border-teal-100 bg-white"
            required
          />
          <PrimaryButton type="submit" disabled={creating || !name.trim()}>
            {creating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creando…
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                Crear proyecto
              </>
            )}
          </PrimaryButton>
        </form>

        {projects.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500">
            Aún no tienes proyectos. Crea uno para empezar el pipeline.
          </p>
        ) : (
          <ul className="animate-stagger grid gap-2 sm:grid-cols-1">
            {projects.map((project) => (
              <li key={project.id}>
                <Link
                  href={`/dashboard/projects/${project.id}`}
                  className="ui-focus group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-gradient-to-r from-white to-teal-50/20 px-4 py-4 transition duration-200 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-[0_12px_28px_-16px_rgba(15,118,110,0.35)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-sm font-bold text-teal-800 transition group-hover:bg-teal-600 group-hover:text-white">
                      {project.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {project.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        Rol: {project.role ?? "—"} · v{project.version}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 transition group-hover:gap-2">
                    Abrir
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
