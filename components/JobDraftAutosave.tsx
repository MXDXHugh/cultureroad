"use client";

import { useEffect, useRef, useState } from "react";

type SaveState = "idle" | "restored" | "saving" | "saved" | "error";

export function JobDraftAutosave({
  formId,
  locale,
}: {
  formId: string;
  locale: "zh-CN" | "en";
}) {
  const [state, setState] = useState<SaveState>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submittingRef = useRef(false);
  const en = locale === "en";

  useEffect(() => {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    const controller = new AbortController();

    const restore = async () => {
      try {
        const response = await fetch("/api/jobs/autosave", {
          credentials: "same-origin",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const result = (await response.json()) as {
          payload?: Record<string, string>;
        };
        if (!result.payload || form.dataset.touched === "1") return;
        for (const [name, value] of Object.entries(result.payload)) {
          const field = form.elements.namedItem(name);
          if (field instanceof HTMLInputElement) {
            if (field.type === "checkbox") field.checked = value === "on";
            else if (!["submit", "button"].includes(field.type)) field.value = value;
          } else if (field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) {
            field.value = value;
          }
        }
        setState("restored");
      } catch {
        if (!controller.signal.aborted) setState("error");
      }
    };

    const save = async () => {
      if (submittingRef.current) return;
      const data = new FormData(form);
      const organizationId = String(data.get("organizationId") ?? "");
      if (!organizationId) return;
      const payload: Record<string, string> = {};
      for (const [key, value] of data.entries()) {
        if (typeof value === "string" && key !== "saveAction") payload[key] = value;
      }
      setState("saving");
      try {
        const response = await fetch("/api/jobs/autosave", {
          method: "PUT",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ organizationId, payload }),
        });
        setState(response.ok ? "saved" : "error");
      } catch {
        setState("error");
      }
    };

    const scheduleSave = () => {
      form.dataset.touched = "1";
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(save, 900);
    };
    const stopAutosave = () => {
      submittingRef.current = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };

    void restore();
    form.addEventListener("input", scheduleSave);
    form.addEventListener("change", scheduleSave);
    form.addEventListener("submit", stopAutosave);
    return () => {
      controller.abort();
      if (timerRef.current) clearTimeout(timerRef.current);
      form.removeEventListener("input", scheduleSave);
      form.removeEventListener("change", scheduleSave);
      form.removeEventListener("submit", stopAutosave);
    };
  }, [formId]);

  const message = {
    idle: en ? "Draft changes are saved securely as you work." : "填写过程中会安全自动保存草稿。",
    restored: en ? "Your latest server draft was restored." : "已恢复最近一次服务器草稿。",
    saving: en ? "Saving draft…" : "正在保存草稿…",
    saved: en ? "Draft saved." : "草稿已自动保存。",
    error: en ? "Autosave paused. Use “Save draft” before leaving." : "自动保存暂时中断，离开前请使用“保存草稿”。",
  }[state];

  return (
    <p className={`autosave-status autosave-status-${state}`} role="status" aria-live="polite">
      <span aria-hidden="true">{state === "error" ? "!" : "●"}</span> {message}
    </p>
  );
}
