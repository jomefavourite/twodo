import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

/** Sends the reminders that are due before timed to-dos (reminders.ts). */
crons.interval("to-do reminders", { minutes: 1 }, internal.reminders.tick, {});

export default crons;
