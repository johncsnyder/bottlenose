/**
 * Dev server: builds into dist/, serves it, and rebuilds when src/ or
 * public/ change. Reload the page to pick up changes.
 *
 *   deno task dev          # http://localhost:8000 (override with PORT)
 *   deno task dev:mobile   # same, plus a public HTTPS ngrok tunnel
 *
 * With --tunnel, the tunnel URL is printed as a QR code in the terminal, and
 * pages opened locally get an "Open on phone" link to /__dev/qr. Neither is
 * part of the built app.
 */
import { serveDir } from "@std/http/file-server";
import { join } from "@std/path";
import QRCode from "qrcode";
import { build, DIST, PUBLIC, SRC } from "./build.ts";

const port = Number(Deno.env.get("PORT") ?? 8000);
const tunnel = Deno.args.includes("--tunnel");
let tunnelUrl: string | undefined;

await build({ dev: true });

Deno.serve({ port, hostname: "0.0.0.0" }, (req) => {
  const { pathname } = new URL(req.url);
  if (tunnel && pathname === "/__dev/qr") return qrPage();
  if (
    tunnel && isLocal(req) && (pathname === "/" || pathname === "/index.html")
  ) {
    return indexWithPhoneLink();
  }
  return noCache(serveDir(req, { fsRoot: DIST, quiet: true }));
});

/**
 * Makes the browser revalidate every file, so a reload always gets the latest
 * build. Without it, Chrome guesses cache lifetimes from Last-Modified and can
 * keep running a stale main.js.
 */
async function noCache(res: Promise<Response>): Promise<Response> {
  const r = await res;
  const headers = new Headers(r.headers);
  headers.set("cache-control", "no-cache");
  return new Response(r.body, {
    status: r.status,
    statusText: r.statusText,
    headers,
  });
}

if (tunnel) startTunnel(port);

let timer: ReturnType<typeof setTimeout> | undefined;
for await (const _event of Deno.watchFs([SRC, PUBLIC])) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    build({ dev: true }).catch((err) => console.error(err.message));
  }, 100);
}

/** True for requests made directly to this machine (not via the tunnel). */
function isLocal(req: Request): boolean {
  const host = req.headers.get("host") ?? "";
  return !tunnelUrl || host !== new URL(tunnelUrl).host;
}

async function indexWithPhoneLink(): Promise<Response> {
  const html = await Deno.readTextFile(join(DIST, "index.html"));
  const link = `<a href="/__dev/qr" style="position:fixed;right:16px;
    bottom:calc(16px + env(safe-area-inset-bottom));padding:10px 14px;
    border-radius:999px;background:#1b6b5a;color:#fff;font:600 14px system-ui,
    sans-serif;text-decoration:none;box-shadow:0 2px 8px rgb(0 0 0/.25)">
    Open on phone</a>`;
  return new Response(html.replace("</body>", `${link}\n</body>`), {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

async function qrPage(): Promise<Response> {
  const body = tunnelUrl
    ? `${await QRCode.toString(tunnelUrl, { type: "svg", margin: 2 })}
       <p><a href="${tunnelUrl}">${tunnelUrl}</a></p>
       <p class="hint">Scan with your phone's camera.</p>`
    : `<p>Waiting for the ngrok tunnel to start…</p>
       <p class="hint">If this doesn't change, check the terminal.</p>
       <script>setTimeout(() => location.reload(), 1500)</script>`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Open on phone</title>
<style>
  :root { color-scheme: light dark; font-family: system-ui, sans-serif; }
  body { margin: 0; min-height: 100vh; display: grid; place-content: center;
    text-align: center; padding: 16px; gap: 8px; }
  svg { width: min(320px, 80vw); height: auto; border-radius: 12px; }
  a { word-break: break-all; }
  .hint { opacity: .7; margin: 0; }
  .back { margin-top: 16px; }
</style></head>
<body>${body}<p class="back"><a href="/">← Back to app</a></p></body></html>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

/** Start `ngrok http <port>` and print its public HTTPS URL. */
function startTunnel(port: number): void {
  let child: Deno.ChildProcess;
  try {
    child = new Deno.Command("ngrok", {
      args: ["http", String(port), "--log", "stdout", "--log-format", "json"],
      stdout: "piped",
      stderr: "null",
    }).spawn();
  } catch {
    console.error("ngrok not found. Run `mise install` (and use mise's PATH).");
    return;
  }

  // Stop ngrok when the dev server exits.
  const stop = () => {
    try {
      child.kill();
    } catch { /* already exited */ }
    Deno.exit();
  };
  Deno.addSignalListener("SIGINT", stop);
  Deno.addSignalListener("SIGTERM", stop);

  // ngrok logs one JSON object per line; watch for the tunnel URL or errors.
  (async () => {
    let buf = "";
    const seen = new Set<string>();
    for await (
      const chunk of child.stdout.pipeThrough(new TextDecoderStream())
    ) {
      buf += chunk;
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        let log: Record<string, string>;
        try {
          log = JSON.parse(line);
        } catch {
          continue;
        }
        if (log.msg === "started tunnel" && log.url) {
          tunnelUrl = log.url;
          const qr = await QRCode.toString(log.url, {
            type: "terminal",
            small: true,
          });
          console.log(`\n${qr}\nTunnel: ${log.url}`);
          console.log(
            `Scan the QR code, or open http://localhost:${port}/__dev/qr`,
          );
        } else if (log.lvl === "eror" || log.lvl === "crit") {
          const msg = log.err ?? log.msg;
          if (!seen.has(msg)) console.error(`ngrok: ${msg}`);
          seen.add(msg);
        }
      }
    }
  })();

  child.status.then(({ code }) => {
    if (code !== 0) {
      console.error(
        `ngrok exited (${code}). If you haven't yet, run:\n` +
          "  ngrok config add-authtoken <token>   # https://dashboard.ngrok.com/get-started/your-authtoken",
      );
    }
  });
}
