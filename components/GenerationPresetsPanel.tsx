"use client";

import type { GenerationPreset, Workspace } from "@/lib/workspaceModel";
import { EditIcon, GhostButton, PlusIcon, TrashIcon } from "@/components/ui";

function PresetChip({
  preset,
  active,
  onSelect,
  onEdit,
  onDelete,
}: {
  preset: GenerationPreset;
  active: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="group relative shrink-0">
      <button
        type="button"
        onClick={onSelect}
        className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium tracking-[-0.01em] transition-all ${
          active
            ? "bg-hover text-foreground ring-1 ring-border"
            : "border border-border bg-input text-secondary hover:bg-hover hover:text-foreground"
        }`}
      >
        {preset.name}
      </button>
      <div className="absolute -right-1 -top-1 flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onEdit();
          }}
          className="rounded-full bg-surface p-1 text-secondary shadow-soft transition-colors hover:text-foreground"
          aria-label={`Edit ${preset.name}`}
        >
          <EditIcon />
        </button>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onDelete();
          }}
          className="rounded-full bg-surface p-1 text-secondary shadow-soft transition-colors hover:text-red-600"
          aria-label={`Delete ${preset.name}`}
        >
          <TrashIcon />
        </button>
      </div>
    </div>
  );
}

export function GenerationPresetsPanel({
  workspace,
  activePresetId,
  onApply,
  onSaveCurrent,
  onEdit,
  onDelete,
}: {
  workspace: Workspace;
  activePresetId: string | null;
  onApply: (preset: GenerationPreset) => void;
  onSaveCurrent: () => void;
  onEdit: (presetId: string) => void;
  onDelete: (presetId: string) => void;
}) {
  return (
    <div className="mb-12">
      <div className="mb-3 flex items-center justify-between gap-4">
        <p className="text-[12px] font-medium text-muted">Presets</p>
        <GhostButton onClick={onSaveCurrent}>
          <PlusIcon />
          Save
        </GhostButton>
      </div>

      {workspace.presets.length === 0 ? (
        <p className="text-[12px] text-secondary">
          No presets yet — configure settings and save for quick reuse.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {workspace.presets.map((preset) => (
            <PresetChip
              key={preset.id}
              preset={preset}
              active={activePresetId === preset.id}
              onSelect={() => onApply(preset)}
              onEdit={() => onEdit(preset.id)}
              onDelete={() => onDelete(preset.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
