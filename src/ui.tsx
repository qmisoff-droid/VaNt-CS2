import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { use as useStore, t } from "./store";
export function Select({
  items,
  value,
  on,
}: {
  items: string[];
  value: number;
  on: (v: number) => void;
}) {
  const [open, set] = useState(false);
  return (
    <div
      className="select"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") set(false);
        if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          on(
            (value + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
              items.length,
          );
        }
      }}
    >
      <button aria-expanded={open} onClick={() => set(!open)}>
        {items[value] || "—"} <ChevronDown />
      </button>
      {open && (
        <div className="menu">
          {items.map((s, i) => (
            <button
              key={i}
              onClick={() => {
                on(i);
                set(false);
              }}
            >
              {s}
              {value === i && <Check />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function Toggle({
  label,
  v,
  on,
}: {
  label: string;
  v: boolean;
  on: (v: boolean) => void;
}) {
  return (
    <button
      className="toggle"
      role="switch"
      aria-checked={v}
      onClick={() => on(!v)}
    >
      {label}
      <i />
    </button>
  );
}
export function Modal({
  title,
  children,
  exit,
}: {
  title: string;
  children: ReactNode;
  exit: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    msg = useStore((s) => s.msg);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={exit}>
      <div className="row spread">
        <h2>{title}</h2>
        <button aria-label={t("Закрыть", "Close")} onClick={exit}>
          <X />
        </button>
      </div>
      {children}
      {msg && (
        <div className="entry" role="status">
          {msg}
        </div>
      )}
    </dialog>
  );
}
export function ask(label: string, fn: (v: string) => void, initial = "") {
  const modal = document.createElement("dialog"),
    form = document.createElement("form"),
    field = document.createElement("input"),
    ok = document.createElement("button"),
    cancel = document.createElement("button");
  form.className = "stack";
  form.method = "dialog";
  form.append(label, field, ok, cancel);
  field.value = initial;
  field.required = true;
  field.maxLength = 80;
  ok.textContent = save();
  ok.className = "primary";
  cancel.type = "button";
  cancel.textContent = t("Отмена", "Cancel");
  cancel.onclick = () => modal.close();
  form.onsubmit = () => {
    if (field.value.trim()) fn(field.value.trim());
  };
  modal.append(form);
  document.body.append(modal);
  modal.onclose = () => modal.remove();
  modal.showModal();
  field.select();
}
export const title = () => t("Название", "Name");
export const save = () => t("Сохранить", "Save");
export const remove = () => t("Удалить", "Delete");
export const img = "image/png,image/jpeg,image/webp";
