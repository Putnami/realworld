// The Conduit service: the RealWorld JSON API under /api and the
// server-rendered frontend, served by one Bun server that Encore runs.
import { listenAddr, start } from "@encore.dev/sdk";
import log from "@encore.dev/sdk/log";
import { onShutdown } from "@encore.dev/sdk/shutdown";
import { instrument } from "@encore.dev/sdk/tracing/bun";
import { apiRoutes } from "./api";
import { notFoundPage, pageRoutes } from "./pages";

const publicDir = new URL("./public/", import.meta.url);

function asset(name: string, type: string) {
  const file = Bun.file(new URL(name, publicDir));
  return () => new Response(file, { headers: { "Content-Type": type, "Cache-Control": "public, max-age=3600" } });
}

const addr = listenAddr();
const at = addr.lastIndexOf(":");
const server = Bun.serve(
  instrument({
    hostname: addr.slice(0, at),
    port: Number(addr.slice(at + 1)),
    routes: {
      ...apiRoutes,
      ...pageRoutes,
      "/styles.css": { GET: asset("styles.css", "text/css; charset=utf-8") },
      "/default-avatar.svg": { GET: asset("default-avatar.svg", "image/svg+xml") },
      "/healthz": { GET: () => new Response("ok") },
    },
    fetch(req) {
      if (new URL(req.url).pathname.startsWith("/api/")) {
        return Response.json({ errors: { path: ["not found"] } }, { status: 404 });
      }
      return notFoundPage(req as never);
    },
    error(err) {
      log.error(err, "handling a request");
      return Response.json({ errors: { server: ["internal error"] } }, { status: 500 });
    },
  }),
);

// Starts Encore's runtime and registers its OpenTelemetry globals.
await start();

log.info("listening", { service: "conduit", addr: `${server.hostname}:${server.port}` });

// On shutdown, finish the requests in flight before Encore closes the database.
onShutdown(() => server.stop());
