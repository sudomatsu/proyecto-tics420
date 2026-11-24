"use client";

import {
  History,
  Loader2,
  Save,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  FieldInput,
  Panel,
  PrimaryButton,
  SecondaryButton,
} from "@/app/components/ui/page-shell";
import { PipelineProgress } from "@/app/components/ui/pipeline-progress";
import { alertError, toastError, toastSuccess, withLoading } from "@/lib/swal";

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
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      await withLoading(
        {
          title: "Cargando proyecto",
          text: "Obteniendo detalle, miembros y auditoría…",
        },
        async () => {
          const [projectRes, auditRes] = await Promise.all([
            fetch(`/api/projects/${projectId}`),
            fetch(`/api/projects/${projectId}/audit`),
          ]);

          const projectBody = await projectRes.json();
          if (!projectRes.ok) {
            throw new Error(
              projectBody.error ?? "No se pudo cargar el proyecto",
            );
          }

          const auditBody = await auditRes.json();
          if (!auditRes.ok) {
            throw new Error(
              auditBody.error ?? "No se pudo cargar la auditoría",
            );
          }

          setProject(projectBody.project);
          setName(projectBody.project.name);
          setAudit(auditBody.events);
        },
      );
      setLoadError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Error desconocido";
      setLoadError(message);
      await alertError("Error al cargar el proyecto", message);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    void load();
  }, [load]);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!project || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, version: project.version }),
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo actualizar");
        if (res.status === 409) {
          await load();
        }
        return;
      }
      await toastSuccess("Proyecto actualizado");
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function onInvite(event: FormEvent) {
    event.preventDefault();
    if (inviting) return;
    setInviting(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo invitar");
        return;
      }
      setInviteEmail("");
      await toastSuccess(`Invitación enviada a ${body.invitation.email}`);
      await load();
    } finally {
      setInviting(false);
    }
  }

  if (loading) {
    return (
      <div className="h-48 animate-pulse rounded-2xl bg-teal-50" />
    );
  }

  if (!project) {
    return (
      <p className="text-sm text-red-700">
        {loadError ?? "Proyecto no disponible"}
      </p>
    );
  }

  return (
    <div className="animate-fade-up flex flex-col gap-6">
      <header className="overflow-hidden rounded-2xl border border-teal-100/80 bg-gradient-to-br from-white via-white to-teal-50/50 px-5 py-6 shadow-[0_8px_28px_-18px_rgba(15,118,110,0.2)] sm:px-6">
        <Link
          href="/dashboard"
          className="ui-focus text-sm font-medium text-teal-700 transition hover:text-teal-800"
        >
          ← Volver al dashboard
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              {project.name}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Versión {project.version} · Avanza las etapas en orden hasta el
              export
            </p>
          </div>
          <span className="rounded-xl bg-teal-100 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-teal-800">
            v{project.version}
          </span>
        </div>
      </header>

      <PipelineProgress projectId={projectId} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Editar nombre" icon={Save}>
          <form onSubmit={onSave} className="flex flex-wrap gap-3">
            <FieldInput
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={saving}
              className="min-w-[180px] flex-1"
              required
            />
            <PrimaryButton
              type="submit"
              disabled={saving || !name.trim()}
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Guardando…
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Guardar
                </>
              )}
            </PrimaryButton>
          </form>
        </Panel>

        <Panel
          title="Invitar participante"
          description="OWNER y EDITOR pueden invitar (VIEWER solo lectura)."
          icon={UserPlus}
        >
          <form onSubmit={onInvite} className="flex flex-wrap gap-3">
            <FieldInput
              type="email"
              value={inviteEmail}
              onChange={(event) => setInviteEmail(event.target.value)}
              placeholder="correo@ejemplo.com"
              disabled={inviting}
              className="min-w-[180px] flex-1"
              required
            />
            <select
              value={inviteRole}
              disabled={inviting}
              onChange={(event) =>
                setInviteRole(event.target.value as "EDITOR" | "VIEWER")
              }
              className="ui-focus rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 disabled:opacity-60"
            >
              <option value="EDITOR">EDITOR</option>
              <option value="VIEWER">VIEWER</option>
            </select>
            <SecondaryButton
              type="submit"
              disabled={inviting || !inviteEmail.trim()}
            >
              {inviting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Invitando…
                </>
              ) : (
                "Invitar"
              )}
            </SecondaryButton>
          </form>
        </Panel>
      </div>

      <Panel title="Miembros" icon={Users}>
        <ul className="divide-y divide-slate-200">
          {project.members.map((member) => (
            <li
              key={member.id}
              className="flex justify-between gap-3 py-2.5 text-sm"
            >
              <span className="text-slate-900">{member.user.email}</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                {member.role}
              </span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Auditoría" description="Trazabilidad reciente." icon={History}>
        {audit.length === 0 ? (
          <p className="text-sm text-slate-500">Sin eventos aún.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {audit.map((event) => (
              <li
                key={event.id}
                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              >
                <p className="font-medium text-slate-900">{event.summary}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {event.actor.email} · {event.action} ·{" "}
                  {new Date(event.createdAt).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
