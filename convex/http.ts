import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

const http = httpRouter();

/**
 * A person's calendar feed: GET /calendar/<secret>.ics (see calendar.ts). Calendar apps fetch it
 * now and then to pick up changes. An unknown or switched-off secret gets a 404.
 */
http.route({
  pathPrefix: "/calendar/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const last = new URL(request.url).pathname.split("/").pop() ?? "";
    const token = last.replace(/\.ics$/, "");
    const body = await ctx.runQuery(internal.calendar.feed, { token });
    if (body === null) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="twodo.ics"',
        "Cache-Control": "private, max-age=300",
      },
    });
  }),
});

export default http;
