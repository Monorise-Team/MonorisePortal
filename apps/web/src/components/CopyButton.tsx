"use client";

import { Button } from "@monorise-team/ui";
import { Check, Copy } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

const subscribeNoop = () => () => {};

/** Kopiuje wartość do schowka. Bez JavaScriptu przycisku nie widać, bo nic by nie zrobił. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const hydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={copy} className={hydrated ? undefined : "invisible"}>
        {state === "copied" ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
        {state === "copied" ? "Skopiowano" : "Kopiuj"}
        <span className="sr-only">: {label}</span>
      </Button>
      <span role="status" className="sr-only">
        {state === "copied" && `Skopiowano: ${label}`}
        {state === "failed" && "Nie udało się skopiować. Zaznacz tekst i skopiuj go ręcznie."}
      </span>
    </>
  );
}
