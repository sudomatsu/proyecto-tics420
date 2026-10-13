"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { alertError, toastError, toastSuccess } from "@/lib/swal";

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
      const [projectsRes, invitationsRes] = await Promise.all([
        fetch("/api/projects"),
        fetch("/api/invitations"),
      ]);

      if (!projectsRes.ok) {
        const body = await projectsRes.json();
        throw new Error(body.error ?? "No se pudieron cargar los proyectos");
      }
      if (!invitationsRes.ok) {
        const body = await invitationsRes.json();
        throw new Error(body.error ?? "No se pudieron cargar invitaciones");
      }

      const projectsBody = await projectsRes.json();
      const invitationsBody = await invitationsRes.json();
      setProjects(projectsBody.projects);
      setInvitations(invitationsBody.invitations);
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
    return (
      <div className="h-40 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {invitations.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            Invitaciones pendientes
          </h2>
          <ul className="flex flex-col gap-2">
            {invitations.map((invitation) => {
              const busy = acceptingId === invitation.id;
              return (
                <li
                  key={invitation.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 py-3 dark:border-zinc-800"
                >
                  <div>
                    <p className="font-medium text-zinc-900 dark:text-zinc-50">
                      {invitation.project.name}
                    </p>
                    <p className="text-sm text-zinc-500">
                      {invitation.invitedBy.email} te invita como{" "}
                      {invitation.role}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy || acceptingId !== null}
                    onClick={() =>
                      void acceptInvitation(
                        invitation.id,
                        invitation.project.name,
                      )
                    }
                    className="rounded-lg bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busy ? "Aceptando…" : "Aceptar"}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
          Tus proyectos
        </h2>
        <form onSubmit={onCreate} className="flex flex-wrap gap-3">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nombre del proyecto"
            disabled={creating}
            className="min-w-[220px] flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950"
            required
          />
          <button
            type="submit"
            disabled={creating || !name.trim()}
            className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creating ? "Creando…" : "Crear proyecto"}
          </button>
        </form>

        {projects.length === 0 ? (
          <p className="text-sm text-zinc-500">
            Aún no tienes proyectos. Crea uno para empezar.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {projects.map((project) => (
              <li key={project.id}>
                <Link
                  href={`/dashboard/projects/${project.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 px-4 py-3 transition hover:border-teal-600 dark:border-zinc-800"
                >
                  <div>
                    <p className="font-medium text-zinc-900 dark:text-zinc-50">
                      {project.name}
                    </p>
                    <p className="text-xs text-zinc-500">
                      Rol: {project.role ?? "—"} · v{project.version}
                    </p>
                  </div>
                  <span className="text-sm text-teal-700 dark:text-teal-400">
                    Abrir
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
