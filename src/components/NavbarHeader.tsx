"use client";

import React, { useEffect, useState } from "react";
import {
  Download,
  Upload,
  Wifi,
  WifiOff,
  UserPlus,
  Smartphone,
  GraduationCap,
  Pencil,
  X,
} from "lucide-react";
import { CareerCurriculum } from "@/domain/types";
import { StoredStudentWorkspace } from "@/db/local-db";

interface NavbarHeaderProps {
  activeWorkspace: StoredStudentWorkspace;
  allWorkspaces: StoredStudentWorkspace[];
  curricula: CareerCurriculum[];
  onSwitchWorkspace: (studentId: string) => void;
  onCreateWorkspace: (name: string, careerId: string, cycle: number) => void;
  onRenameActiveProfile?: (newName: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function NavbarHeader({
  activeWorkspace,
  allWorkspaces,
  curricula,
  onSwitchWorkspace,
  onCreateWorkspace,
  onRenameActiveProfile,
  onExportBackup,
  onImportBackup,
}: NavbarHeaderProps) {
  const [isOnline, setIsOnline] = useState(true);
  const [installEvent, setInstallEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameText, setRenameText] = useState("");
  const [newName, setNewName] = useState("");
  const [newCareerId, setNewCareerId] = useState("ingenieria-industrial");
  const [newCycle, setNewCycle] = useState(4);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  const currentCareer = curricula.find(
    (c) => c.id === activeWorkspace.profile.careerId
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateWorkspace(newName.trim(), newCareerId, newCycle);
    setNewName("");
    setShowProfileModal(false);
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b-4 border-[#C8102E] bg-[#002856] text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          {/* Identidad Institucional Universidad de Cuenca */}
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-[#002856] shadow-sm">
              <GraduationCap className="h-6 w-6 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-lg font-extrabold tracking-tight text-white">
                  KÓRTEX <span className="font-normal text-sky-200">| UCuenca</span>
                </h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    isOnline
                      ? "bg-white/15 text-white"
                      : "bg-amber-400 text-[#002856]"
                  }`}
                >
                  {isOnline ? (
                    <>
                      <Wifi className="h-3 w-3" /> Guardado Local Activo
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3 w-3" /> Sin Internet (Modo Seguro)
                    </>
                  )}
                </span>
              </div>
              <p className="text-xs text-slate-200">
                {currentCareer?.name ?? "Ingeniería Industrial"} ·{" "}
                {currentCareer?.faculty ?? "Facultad de Ciencias Químicas"}
              </p>
            </div>
          </div>

          {/* Controles de Estudiante y Respaldo */}
          <div className="flex flex-wrap items-center gap-2">
            {installEvent && (
              <button
                onClick={async () => {
                  await installEvent.prompt();
                  setInstallEvent(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-[#002856] transition hover:bg-amber-300"
              >
                <Smartphone className="h-3.5 w-3.5" />
                Instalar App
              </button>
            )}

            <div className="flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-slate-900 shadow-sm">
              <select
                aria-label="Cambiar estudiante"
                value={activeWorkspace.studentId}
                onChange={(e) => onSwitchWorkspace(e.target.value)}
                className="max-w-[200px] bg-white text-xs font-bold text-[#002856] focus:outline-none"
              >
                {allWorkspaces.map((ws) => (
                  <option
                    key={ws.studentId}
                    value={ws.studentId}
                    className="bg-white text-slate-900"
                  >
                    {ws.profile.fullName}
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  setRenameText(activeWorkspace.profile.fullName);
                  setShowRenameModal(true);
                }}
                title="Editar tu nombre"
                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-[#002856]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setShowProfileModal(true)}
                title="Crear tu perfil de estudiante"
                className="inline-flex items-center gap-1 rounded-md bg-[#002856] px-2.5 py-1 text-xs font-bold text-white transition hover:bg-[#003b7a]"
              >
                <UserPlus className="h-3.5 w-3.5" /> Nuevo Perfil
              </button>
            </div>

            <button
              onClick={onExportBackup}
              title="Descargar copia de tus notas"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <Download className="h-3.5 w-3.5" />
              Respaldar
            </button>

            <label
              title="Cargar copia de respaldo"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <Upload className="h-3.5 w-3.5" />
              Importar
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportBackup(f);
                  e.currentTarget.value = "";
                }}
              />
            </label>
          </div>
        </div>
      </header>

      {/* Modal Crear Perfil FUERA del header para visibilidad total en blanco y azul marino */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#002856]">
                  Crear Perfil de Estudiante
                </h2>
                <p className="text-xs text-slate-500">
                  Se cargarán automáticamente las materias oficiales de tu ciclo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-[#002856]">
                  Tu Nombre y Apellido
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Escribe tu nombre aquí..."
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 py-2.5 text-base font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-[#002856] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-[#002856]">
                  Carrera (Universidad de Cuenca)
                </label>
                <select
                  value={newCareerId}
                  onChange={(e) => setNewCareerId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#002856] focus:outline-none"
                >
                  {curricula.map((c) => (
                    <option
                      key={c.id}
                      value={c.id}
                      className="bg-white text-slate-900"
                    >
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-[#002856]">
                  Ciclo actual que estás cursando (1 a 10)
                </label>
                <select
                  value={newCycle}
                  onChange={(e) => setNewCycle(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#002856] focus:outline-none"
                >
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((cy) => (
                    <option
                      key={cy}
                      value={cy}
                      className="bg-white text-slate-900"
                    >
                      Ciclo / Nivel {cy}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#002856] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#003b7a]"
                >
                  Crear Perfil
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showRenameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
            <h2 className="text-base font-extrabold text-[#002856]">
              Corregir Nombre del Perfil
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (renameText.trim() && onRenameActiveProfile) {
                  onRenameActiveProfile(renameText.trim());
                }
                setShowRenameModal(false);
              }}
              className="mt-3 space-y-3"
            >
              <input
                type="text"
                required
                autoFocus
                value={renameText}
                onChange={(e) => setRenameText(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 py-2 text-base font-semibold text-slate-900 focus:border-[#002856] focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRenameModal(false)}
                  className="rounded-xl border border-slate-300 px-3.5 py-1.5 text-xs font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#002856] px-4 py-1.5 text-xs font-bold text-white"
                >
                  Guardar Nombre
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
