"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { addDays, iso, mondayOf } from "@/lib/twodo/dates";
import { isFor, type Task, type Who } from "@/lib/twodo/data";
import type { TwoDo } from "@/lib/twodo/useTwoDo";
import { CameraIcon, FlameIcon, KeyIcon, LockIcon, PencilIcon, StarIcon, TrashIcon, TrophyIcon } from "../icons";
import { Face } from "../Face";
import { MoreMenu } from "../MoreMenu";
import { SkyLabel, SkyPage, useSky } from "../sky/Sky";
import { RoutinesManager } from "../week/Routines";
import { NotificationSettings } from "./NotificationSettings";
import { CalendarSync } from "./CalendarSync";

/** The day a to-do was ticked, from the moment it was done (or its planned day for older ones). */
// A logged unplanned to-do counts on the day it was done, which may be before it was logged.
const doneDay = (t: Task) => (t.unplanned && t.day ? t.day : t.seq ? iso(new Date(t.seq)) : t.day);

/**
 * Your profile: who you are on the board and who you share it with, a few numbers on how it's going,
 * and every repeating to-do in one place to change or stop.
 */
export function ProfileView({ app }: { app: TwoDo }) {
  const { people, s, actions, archive } = app;
  const sky = useSky();
  const monday = mondayOf(app.today);
  const sunday = addDays(monday, 6);
  const doneBy = (w: Who) => archive.filter((t) => isFor(t, w));
  const thisWeek = (w: Who) => doneBy(w).filter((t) => {
    const d = doneDay(t);
    return !!d && d >= monday && d <= sunday;
  }).length;
  const joined = s.holders >= 2;

  return (
    <SkyPage
      sky={sky}
      labelledBy="profile-h"
      sheetClassName="flex flex-col gap-7"
      band={
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <PhotoPicker app={app} />
            <div className="min-w-0">
              <SkyLabel>your profile</SkyLabel>
              <NameEditor app={app} />
              <p className="mt-0.5 mb-0 font-bold text-(--sky-muted)">
                {joined ? `Sharing a board with ${people.pa.name}` : `Waiting on ${people.pa.name} to join your board`}
              </p>
            </div>
          </div>
          {/* The key screen does both: share yours, or join your partner's while you're on your own. */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button
              type="button"
              onClick={actions.showKey}
              className="flex items-center gap-2 rounded-full border-2 border-ink bg-white px-4 py-2 text-[14px] font-bold text-ink hover:bg-butter"
            >
              <KeyIcon size={18} /> {joined ? "Board key" : "Share or join a key"}
            </button>
            <button
              type="button"
              onClick={actions.signOut}
              className="flex items-center gap-1.5 text-[14px] font-bold text-(--sky-muted) underline-offset-4 hover:text-(--sky-fg) hover:underline"
            >
              <LockIcon size={16} /> Sign out
            </button>
          </div>
        </div>
      }
    >
      <section aria-labelledby="profile-stats" className="flex flex-col gap-3">
        <h2 id="profile-stats" className="sr-only">How it’s going</h2>
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <Stat tone="bg-butter" icon={<StarIcon size={18} />} value={thisWeek("me")} label="done this week" />
          <Stat tone="bg-mint-soft" icon={<TrophyIcon size={18} />} value={doneBy("me").length} label="done in all" />
          <Stat tone="bg-blush" icon={<FlameIcon size={18} strokeWidth={2.2} />} value={app.streakShown} label={app.streakShown === 1 ? "day streak" : "days streak"} />
        </div>
        {joined && (
          <p className="m-0 text-[14px] font-bold text-muted">
            {people.pa.name}: {thisWeek("pa")} done this week · {s.partnerStreak}-day streak
          </p>
        )}
      </section>

      {joined && <NotificationSettings app={app} />}

      <CalendarSync app={app} />

      <RoutinesManager app={app} />
    </SkyPage>
  );
}

function Stat({ tone, icon, value, label }: { tone: string; icon: ReactNode; value: number; label: string }) {
  return (
    <div className={`flex flex-col gap-1 rounded-[20px] p-3.5 sm:p-4 ${tone}`}>
      <span className="flex items-center gap-1.5 text-muted">{icon}</span>
      <span className="font-display text-[28px] leading-none font-bold sm:text-[34px]">{value}</span>
      <span className="text-[13px] leading-tight font-bold text-muted">{label}</span>
    </div>
  );
}

/** The most characters a name can have; the server keeps the same limit. */
const NAME_MAX = 40;

/**
 * Your name as the page's title, with Edit beside it. Editing opens a field with Save and Cancel
 * (Enter saves, Escape cancels); once you've chosen a name you can go back to your Google one.
 */
function NameEditor({ app }: { app: TwoDo }) {
  const { people, s, actions } = app;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const editBtn = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);

  useEffect(() => {
    if (!opened.current) return;
    if (editing) field.current?.select();
    else editBtn.current?.focus();
  }, [editing]);

  const open = () => {
    opened.current = true;
    setDraft(people.me.name);
    setEditing(true);
  };
  const close = () => {
    opened.current = true;
    setEditing(false);
  };
  const save = () => {
    const next = draft.trim().replace(/\s+/g, " ");
    if (!next) return actions.say("Write a name first");
    if (next !== people.me.name) actions.setName(next);
    close();
  };

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 id="profile-h" className="m-0 text-[32px] leading-tight font-bold break-words sm:text-[44px]">{people.me.name}</h1>
        <button
          ref={editBtn}
          type="button"
          onClick={open}
          aria-label="Edit your name"
          className="flex items-center gap-1.5 rounded-full border-2 border-ink bg-white px-3 py-1 text-[13px] font-bold text-ink hover:bg-butter"
        >
          <PencilIcon size={15} /> Edit
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 py-1">
      <h1 id="profile-h" className="sr-only">{people.me.name}</h1>
      <label htmlFor="profile-name" className="text-[14px] font-bold text-(--sky-muted)">
        Your name, as {people.pa.name} sees it
      </label>
      <input
        ref={field}
        id="profile-name"
        className="field max-w-[360px] text-[20px] font-bold text-ink"
        value={draft}
        maxLength={NAME_MAX}
        autoComplete="nickname"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            // Stop the key here, or it lands on the Edit button that gets focus and reopens this.
            e.preventDefault();
            save();
          }
          if (e.key === "Escape") close();
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={save} className="rounded-full border-2 border-ink bg-sun px-4 py-1.5 text-[14px] font-bold text-ink hover:bg-butter">
          Save name
        </button>
        <button type="button" onClick={close} className="rounded-full border-2 border-ink bg-white px-4 py-1.5 text-[14px] font-bold text-ink hover:bg-butter">
          Cancel
        </button>
        {s.nameChosen && s.googleName && (
          <button
            type="button"
            onClick={() => {
              actions.setName("");
              close();
            }}
            className="px-1 text-[14px] font-bold text-(--sky-fg) underline decoration-2 underline-offset-2 hover:no-underline"
          >
            Use my Google name ({s.googleName})
          </button>
        )}
      </div>
    </div>
  );
}

/** The one file field the avatar and the "Add a photo" button both open. */
const PHOTO_INPUT = "profile-photo";

/** Opens the photo picker, uploads what's chosen, and tells the avatar while it's busy. */
function usePhotoUpload(app: TwoDo) {
  const [busy, setBusy] = useState(false);
  const pick = () => document.getElementById(PHOTO_INPUT)?.click();
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    await app.actions.uploadPhoto(file);
    setBusy(false);
  };
  return { busy, pick, onFile };
}

/**
 * Your avatar, big, with a camera badge. Without a photo, tapping it picks one; with a photo, it
 * opens a small menu to change or remove it. While a photo uploads it dims and says so. The hidden
 * file field lives here; on phones it also offers the camera.
 */
function PhotoPicker({ app }: { app: TwoDo }) {
  const { people, actions } = app;
  const { busy, pick, onFile } = usePhotoUpload(app);
  const face = (
    <>
      <Face
        person={people.me}
        className="grid size-[84px] -rotate-3 place-items-center rounded-full border-3 border-ink bg-sun font-display text-[36px] font-bold text-ink"
      />
      <span className="absolute -right-1 -bottom-1 grid size-8 place-items-center rounded-full border-2 border-ink bg-white text-ink group-hover:bg-butter" aria-hidden="true">
        <CameraIcon size={16} />
      </span>
      {busy && (
        <span className="absolute inset-0 grid place-items-center rounded-full bg-ink/55 text-[12px] font-bold text-white" aria-live="polite">
          Uploading…
        </span>
      )}
    </>
  );
  return (
    <div className="relative flex-none">
      {people.me.photo ? (
        <MoreMenu
          label="Your photo"
          menuLabel="Your photo"
          align="left"
          triggerClassName="group relative block rounded-full"
          items={[
            { label: "Change photo", icon: <CameraIcon size={18} />, run: pick },
            { label: "Remove photo", icon: <TrashIcon size={18} />, run: actions.removePhoto, danger: true },
          ]}
        >
          {face}
        </MoreMenu>
      ) : (
        <button type="button" onClick={pick} disabled={busy} aria-label="Add a photo" className="group relative block rounded-full">
          {face}
        </button>
      )}
      <input
        id={PHOTO_INPUT}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
