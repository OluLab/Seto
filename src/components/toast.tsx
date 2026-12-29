"use client";

import { X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type Toast = {
  message: string;
  actions?: { label: string; run: () => void }[];
  /** Waits for an answer instead of fading. */
  sticky?: boolean;
};
type Show = (toast: Toast | null) => void;
const Context = createContext<Show>(() => {});
/** Shows a message at the bottom of the screen. Pass null to clear passing ones. */
export const useToast = () => useContext(Context);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<(Toast & { key: number })[]>([]);
  const nextKey = useRef(0);
  // A new message replaces the last one, but questions stay until answered.
  const show = useCallback<Show>((toast) => {
    const key = nextKey.current++;
    setToasts((all) => [...all.filter((t) => t.sticky), ...(toast ? [{ ...toast, key }] : [])]);
  }, []);
  const dismiss = (key: number) => setToasts((all) => all.filter((t) => t.key !== key));

  const passing = toasts.find((t) => !t.sticky)?.key;
  useEffect(() => {
    if (passing === undefined) return;
    const timer = setTimeout(() => dismiss(passing), 7000);
    return () => clearTimeout(timer);
  }, [passing]);

  return (
    <Context value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-20 flex flex-col items-center gap-2 md:bottom-6">
        {toasts.map((toast) => (
          <div key={toast.key} className="pointer-events-auto flex max-w-lg flex-wrap items-center gap-x-1 rounded-2xl bg-[#1d1b4f] py-1.5 pr-1.5 pl-4 text-white shadow-lg ring-1 ring-white/15">
            <p className="mr-2 min-w-0 py-2 break-words">{toast.message}</p>
            {toast.actions?.map(({ label, run }) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  dismiss(toast.key);
                  run();
                }}
                className="min-h-11 rounded-xl px-3 font-semibold text-[#ffae1a] hover:bg-white/10"
              >
                {label}
              </button>
            ))}
            <button type="button" aria-label="Dismiss" onClick={() => dismiss(toast.key)} className="grid size-11 place-items-center rounded-xl text-[#c3c8ff] hover:bg-white/10">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </Context>
  );
}
