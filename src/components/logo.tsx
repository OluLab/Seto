/** The paths are the supplied artwork. Only the lower half's colour changes, in dark mode. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 340 252" className={className} aria-hidden="true">
      <path d="M100 120 A120 120 0 0 1 340 120 Z" fill="#FFAE1A" />
      <path d="M0 132 A120 120 0 0 0 240 132 Z" fill="var(--logo-base)" />
    </svg>
  );
}

export function Logo({ large = false }: { large?: boolean }) {
  return (
    <span className={`inline-flex items-center ${large ? "gap-3" : "gap-2"}`}>
      <LogoMark className={large ? "h-11 w-auto" : "h-6 w-auto"} />
      <span
        className={`font-display font-semibold leading-none tracking-[-0.015em] ${
          large ? "pb-1.5 text-5xl" : "pb-1 text-[1.75rem]"
        }`}
      >
        seto
      </span>
    </span>
  );
}
