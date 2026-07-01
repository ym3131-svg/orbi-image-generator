"use client";

import { useEffect, useId, useRef, useState } from "react";

function workspaceInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  return trimmed.charAt(0).toUpperCase();
}

function ChevronDownIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
      className={`shrink-0 transition-transform duration-200 ${
        open ? "rotate-180" : ""
      }`}
    >
      <path
        d="M4 6l4 4 4-4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WorkspaceSwitcher({
  workspaceId,
  workspaces,
  mounted,
  formatDomain,
  onWorkspaceChange,
  onCreate,
}: {
  workspaceId: string;
  workspaces: Array<{ id: string; name: string; websiteUrl?: string }>;
  mounted: boolean;
  formatDomain: (url: string) => string;
  onWorkspaceChange: (workspaceId: string) => void;
  onCreate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  if (workspaces.length <= 1 && !onCreate) return null;

  return (
    <div ref={containerRef} className="relative mt-3">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-white/45 transition-colors hover:text-white/70"
      >
        {workspaces.length > 1 ? "Change workspace" : "Workspaces"}
        <ChevronDownIcon open={open} />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute left-0 top-full z-50 mt-2 min-w-[220px] overflow-hidden rounded-xl border border-border bg-dropdown py-1 shadow-elevated"
        >
          {workspaces.map((workspace) => {
            const selected = workspace.id === workspaceId;
            const description =
              mounted && workspace.websiteUrl?.trim()
                ? formatDomain(workspace.websiteUrl)
                : undefined;

            return (
              <li key={workspace.id} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    onWorkspaceChange(workspace.id);
                    setOpen(false);
                  }}
                  className={`flex w-full flex-col px-3.5 py-2.5 text-left transition-colors hover:bg-hover ${
                    selected ? "bg-hover/60" : ""
                  }`}
                >
                  <span
                    className={`text-[14px] tracking-[-0.01em] ${
                      selected
                        ? "font-semibold text-foreground"
                        : "font-medium text-secondary"
                    }`}
                  >
                    {workspace.name}
                  </span>
                  {description && (
                    <span className="mt-0.5 text-[12px] text-muted">
                      {description}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
          {onCreate && (
            <li role="presentation" className="border-t border-border/80">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onCreate();
                }}
                className="flex w-full px-3.5 py-2.5 text-left text-[14px] font-semibold text-accent transition-colors hover:bg-hover"
              >
                + New workspace
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

export function ActiveWorkspaceBar({
  workspaceId,
  workspaceName,
  workspaceDomain,
  workspaces,
  mounted = true,
  onWorkspaceChange,
  onCreate,
  onEdit,
  formatDomain,
}: {
  workspaceId: string;
  workspaceName: string;
  workspaceDomain?: string;
  workspaces: Array<{ id: string; name: string; websiteUrl?: string }>;
  mounted?: boolean;
  onWorkspaceChange: (workspaceId: string) => void;
  onCreate?: () => void;
  onEdit?: () => void;
  formatDomain: (url: string) => string;
}) {
  const domain =
    mounted && workspaceDomain?.trim()
      ? formatDomain(workspaceDomain)
      : null;

  return (
    <div className="border-b border-divider px-8 py-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-[17px] font-bold leading-none tracking-[-0.02em] text-foreground"
            aria-hidden
          >
            {workspaceInitial(workspaceName)}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65">
              Workspace
            </p>
            <h2 className="mt-2 text-[26px] font-bold leading-none tracking-[-0.02em] text-foreground">
              {workspaceName.trim() || "Untitled workspace"}
            </h2>
            {domain ? (
              <p className="mt-1 text-[14px] leading-none text-white/65">
                {domain}
              </p>
            ) : (
              <p className="mt-1 text-[14px] leading-none text-white/40">
                No website added
              </p>
            )}
            <WorkspaceSwitcher
              workspaceId={workspaceId}
              workspaces={workspaces}
              mounted={mounted}
              formatDomain={formatDomain}
              onWorkspaceChange={onWorkspaceChange}
              onCreate={onCreate}
            />
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1">
          {onCreate && (
            <button
              type="button"
              onClick={onCreate}
              className="inline-flex items-center rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-accent transition-colors hover:bg-accent/10"
            >
              Create workspace
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground"
            >
              Edit workspace
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
