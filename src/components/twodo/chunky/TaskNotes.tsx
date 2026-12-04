import type { Task } from "@/lib/twodo/data";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { NoteIcon } from "../icons";
import { Face } from "../Face";

/** The speech-bubble button that opens a task's notes. */
export function NoteButton({ app, task, size = 44 }: { app: TwoDo; task: Task; size?: number }) {
  const count = task.notes?.length ?? 0;
  const open = app.s.openNote === task.id;
  return (
    <button
      className={`icon-btn ${count ? "has" : ""}`}
      style={{ width: size, height: size }}
      onClick={() => app.actions.toggleNote(task.id)}
      aria-expanded={open}
      aria-label={`${open ? "Hide notes for " : "Notes for "}${task.title}${count ? ` (${count})` : ""}`}
      title="Notes"
    >
      <NoteIcon size={size < 44 ? 18 : 20} />
      {count > 0 && <span className="badge">{count}</span>}
    </button>
  );
}

/** The open notes thread plus the field to add one. */
export function NotesPanel({
  app,
  task,
  className = "",
  emptyText,
  placeholder,
  addLabel,
  compact = false,
}: {
  app: TwoDo;
  task: Task;
  className?: string;
  emptyText: string;
  placeholder: string;
  addLabel: string;
  compact?: boolean;
}) {
  const { s, patch, people, actions } = app;
  const notes = task.notes ?? [];
  const fieldId = `note-${task.id}`;
  const h = compact ? "min-h-[44px]" : "min-h-[46px]";

  return (
    <div className={`notes animate-bounce-in ${className}`}>
      {notes.map((n, i) => {
        const who = people[n.by];
        return (
          <div key={i} className="flex items-start gap-2.5">
            <Face person={who} className={`av ${n.by === "pa" ? "pa" : ""}`} title={who.name} />
            <p className="bubble">
              <strong>{who.name}:</strong> {n.text}
            </p>
          </div>
        );
      })}
      {notes.length === 0 && <p className="m-0 text-sm leading-[1.45] font-semibold text-muted">{emptyText}</p>}
      <div className="flex gap-2">
        <label htmlFor={fieldId} className="sr-only">Add a note to {task.title}</label>
        <input
          id={fieldId}
          className={`field ${h} text-[15px]`}
          value={s.noteInput}
          onChange={(e) => patch({ noteInput: e.target.value })}
          onKeyDown={(e) => e.key === "Enter" && actions.addNote(task.id)}
          placeholder={placeholder}
        />
        <button className={`btn flex-none ${h} text-[15px] ${compact ? "px-3.5" : "px-4"}`} onClick={() => actions.addNote(task.id)}>
          {addLabel}
        </button>
      </div>
    </div>
  );
}
