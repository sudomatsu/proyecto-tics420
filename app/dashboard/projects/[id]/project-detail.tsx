"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Member = {
  id: string;
  role: string;
  user: { email: string };
};

type AuditEvent = {
  id: string;
  action: string;
  summary: string;
  createdAt: string;
  actor: { email: string };
};

type Project = {
  id: string;
  name: string;
  version: number;
  members: Member[];
};

export function ProjectDetail({ projectId }: { projectId: string }) {
  const [project, setProject] = useState<Project | null>(null);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [name, setName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"EDITOR" | "VIEWER">("EDITOR");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [projectRes, auditRes] = await Promise.all([
        fetch(`/api/projects/${projectId}`),
        fetch(`/api/projects/${projectId}/audit`),
      ]);

      const projectBody = await projectRes.json();
      if (!projectRes.ok) {
        throw new Error(projectBody.error ?? "No se pudo cargar el proyecto");
      }

      const auditBody = await auditRes.json();
      if (!auditRes.ok) {
        throw new Error(auditBody.error ?? "No se pudo cargar la auditoría");
      }

      setProject(projectBody.project);
      setName(projectBody.project.name);
      setAudit(auditBody.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    // Montaje: carga inicial del proyecto y auditoría.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    void load();
  }, [load]);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!project) return;
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, version: project.version }),
    });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error ?? "No se pudo actualizar");
      if (res.status === 409) {
        await load();
      }
      return;
    }
    setMessage("Proyecto actualizado");
    await load();
  }

  async function onInvite(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/projects/${projectId}/invitations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
    });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error ?? "No se pudo invitar");
      return;
    }
    setInviteEmail("");
    setMessage(`Invitación enviada a ${body.invitation.email}`);
    await load();
  }

  if (loading) {
    return (
      <div className="h-48 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
    );
  }

  if (!project) {
    return (
      <p className="text-sm text-red-600">
        {error ?? "Proyecto no disponible"}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link
          href="/dashboard"
          className="text-sm font-medium text-teal-700 hover:underline dark:text-teal-400"
        >
          ← Volver al dashboard
        </Link>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          {project.name}
        </h1>
        <p className="mt-1 text-sm text-zinc-500">Versión {project.version}</p>
      </div>

      {error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-200">
          {message}
        </p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Editar nombre</h2>
        <form onSubmit={onSave} className="flex flex-wrap gap-3">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="min-w-[220px] flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            required
          />
          <button
            type="submit"
            className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600"
          >
            Guardar
          </button>
        </form>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Invitar participante</h2>
        <form onSubmit={onInvite} className="flex flex-wrap gap-3">
          <input
            type="email"
            value={inviteEmail}
            onChange={(event) => setInviteEmail(event.target.value)}
            placeholder="correo@ejemplo.com"
            className="min-w-[220px] flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            required
          />
          <select
            value={inviteRole}
            onChange={(event) =>
              setInviteRole(event.target.value as "EDITOR" | "VIEWER")
            }
            className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          >
            <option value="EDITOR">EDITOR</option>
            <option value="VIEWER">VIEWER</option>
          </select>
          <button
            type="submit"
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            Invitar
          </button>
        </form>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Miembros</h2>
        <ul className="flex flex-col gap-2">
          {project.members.map((member) => (
            <li
              key={member.id}
              className="flex justify-between border-b border-zinc-200 py-2 text-sm dark:border-zinc-800"
            >
              <span>{member.user.email}</span>
              <span className="text-zinc-500">{member.role}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Auditoría</h2>
        <ul className="flex flex-col gap-2">
          {audit.map((event) => (
            <li
              key={event.id}
              className="border-b border-zinc-200 py-2 text-sm dark:border-zinc-800"
            >
              <p className="font-medium text-zinc-900 dark:text-zinc-50">
                {event.summary}
              </p>
              <p className="text-xs text-zinc-500">
                {event.actor.email} · {event.action} ·{" "}
                {new Date(event.createdAt).toLocaleString()}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
