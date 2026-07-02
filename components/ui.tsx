export function OrbiMark({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex h-8 w-8 items-center justify-center rounded-lg bg-accent shadow-soft ${className}`}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden
      >
        <circle cx="8" cy="8" r="5.5" stroke="white" strokeWidth="1.5" />
        <circle cx="8" cy="8" r="2" fill="white" />
      </svg>
    </div>
  );
}

export function SectionTitle({
  step,
  title,
  description,
}: {
  step?: string;
  title: string;
  description?: string;
}) {
  const displayTitle = step ? `${step} — ${title.toUpperCase()}` : title;

  return (
    <div className="mb-4">
      <h2 className="text-[clamp(1.5rem,2.5vw,1.75rem)] font-bold tracking-[-0.02em] text-foreground">
        {displayTitle}
      </h2>
      {description && (
        <p className="mt-2 text-[15px] leading-relaxed text-secondary/80">
          {description}
        </p>
      )}
    </div>
  );
}

export function FieldLabel({
  children,
  hint,
  variant = "default",
}: {
  children: React.ReactNode;
  hint?: string;
  variant?: "default" | "hero";
}) {
  if (variant === "hero") {
    return (
      <div className="mb-2">
        <label className="text-[11px] font-medium uppercase tracking-[0.1em] text-secondary/60">
          {children}
        </label>
        {hint && (
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted/80">
            {hint}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mb-3">
      <label className="text-[13px] font-medium tracking-[-0.01em] text-secondary">
        {children}
      </label>
      {hint && (
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{hint}</p>
      )}
    </div>
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-xl border border-border bg-input px-4 py-3 text-[15px] tracking-[-0.01em] text-foreground outline-none transition-all placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30"
    />
  );
}

export function TextArea({
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className="w-full resize-none rounded-xl border border-border bg-input px-4 py-3 text-[15px] leading-relaxed tracking-[-0.01em] text-foreground outline-none transition-all placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30"
    />
  );
}

export function GhostButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export function Modal({
  title,
  subtitle,
  onClose,
  wide,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal
        className={`relative max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-elevated ${
          wide ? "max-w-xl" : "max-w-md"
        }`}
      >
        <div className="mb-6">
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1.5 text-[14px] text-secondary">{subtitle}</p>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

export function FormSection({
  step,
  title,
  description,
  children,
}: {
  step?: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-divider px-8 py-12 last:border-b-0">
      <SectionTitle step={step} title={title} description={description} />
      <div className="space-y-7">{children}</div>
    </section>
  );
}

export function ChevronToggle({ open }: { open: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
      className={`shrink-0 text-secondary transition-transform duration-200 ${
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

export function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 2.5v9M2.5 7h9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function EditIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M8.5 2.5l3 3L5 12H2v-3L8.5 2.5z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M2.5 4h9M5.5 4V3h3v1M5 4v7.5h4V4"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 12s-4.5-3-4.5-6a2.5 2.5 0 014.5-1.5A2.5 2.5 0 0111.5 6C11.5 9 7 12 7 12z"
        stroke="currentColor"
        fill={filled ? "currentColor" : "none"}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DownloadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 2.5v6M4.5 7.5L7 10l2.5-2.5M3 11.5h8"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden
    >
      <circle
        cx="9"
        cy="9"
        r="7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeOpacity="0.25"
      />
      <path
        d="M16 9a7 7 0 00-7-7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
