"use client";

import { useState, type ReactNode } from "react";
import type { Task } from "@/lib/twodo/data";
import type { TwoDo } from "@/lib/twodo/useTwoDo";

/**
 * A text field plus a submit button, with its own draft text.
 * The caller supplies the classes and the button.
 */
export function AddField({
  id,
  label,
  placeholder,
  onAdd,
  className,
  inputClassName,
  button,
}: {
  id: string;
  label: string;
  placeholder: string;
  /** Returns true when the item was added, so the field can clear. */
  onAdd: (text: string) => boolean;
  className: string;
  inputClassName: string;
  button: (submit: () => void) => ReactNode;
}) {
  const [value, setValue] = useState("");
  const submit = () => {
    if (onAdd(value)) setValue("");
  };
  return (
    <div className={className}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <input
        id={id}
        className={inputClassName}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        placeholder={placeholder}
      />
      {button(submit)}
    </div>
  );
}

/** The field for adding a note to a task. Only one task's notes are open at a time. */
export function NoteField({
  app,
  task,
  className,
  inputClassName,
  placeholder,
  button,
}: {
  app: TwoDo;
  task: Task;
  className: string;
  inputClassName: string;
  placeholder: string;
  button: (submit: () => void) => ReactNode;
}) {
  const id = `note-${task.id}`;
  const submit = () => app.actions.addNote(task.id);
  return (
    <div className={className}>
      <label htmlFor={id} className="sr-only">Add a note to {task.title}</label>
      <input
        id={id}
        className={inputClassName}
        value={app.s.noteInput}
        onChange={(e) => app.patch({ noteInput: e.target.value })}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        placeholder={placeholder}
      />
      {button(submit)}
    </div>
  );
}

/** Label text for a task's notes button. */
export function noteLabel(app: TwoDo, task: Task) {
  const count = task.notes?.length ?? 0;
  const open = app.s.openNote === task.id;
  return `${open ? "Hide notes for " : "Notes for "}${task.title}${count ? ` (${count})` : ""}`;
}

/** Google's four-colour "G", for the sign-in button. */
export const GoogleG = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

/** "Signed in as Ada · Sign out", under the key field once someone is signed in. */
export function SignedInAs({ app, className }: { app: TwoDo; className?: string }) {
  return (
    <p className={`m-0 text-sm ${className ?? ""}`}>
      Signed in as <strong>{app.people.me.name}</strong> ·{" "}
      <button type="button" className="cursor-pointer font-bold underline underline-offset-2" onClick={app.actions.signOut}>
        Sign out
      </button>
    </p>
  );
}
