import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { Server as Hocuspocus } from "@hocuspocus/server";
import { Pool } from "pg";
import * as Y from "yjs";
import { isDocumentId, parseRevision } from "../src/lib/validation";

const host = process.env.HOST ?? "127.0.0.1";
const wsPort = Number(process.env.COLLAB_PORT ?? 1234);
const apiPort = Number(process.env.HISTORY_PORT ?? 1235);
const appOrigin = process.env.APP_ORIGIN ?? "http://localhost:3000";
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, max: 8 }) : null;
type Revision = { id: string; label: string; savedAt: string; content: unknown };
const memoryHistory = new Map<string, Revision[]>();

function send(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  response.end(JSON.stringify(body));
}
async function readBody(request: IncomingMessage): Promise<unknown> {
  let raw = "";
  for await (const chunk of request) {
    raw += chunk.toString();
    if (raw.length > 1_000_000) throw new Error("Request body is too large");
  }
  return JSON.parse(raw || "{}");
}

async function initializeDatabase() {
  if (!pool) return;
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_documents (
    id text PRIMARY KEY, state bytea NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_revisions (
    id text PRIMARY KEY, document_id text NOT NULL REFERENCES collab_documents(id) ON DELETE CASCADE,
    label text NOT NULL, content jsonb NOT NULL, saved_at timestamptz NOT NULL
  )`);
}

const api = createServer(async (request, response) => {
  const origin = request.headers.origin;
  if (origin === appOrigin) {
    response.setHeader("access-control-allow-origin", origin);
    response.setHeader("vary", "Origin");
    response.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
    response.setHeader("access-control-allow-headers", "Content-Type");
  }
  if (request.method === "OPTIONS") { response.writeHead(204); response.end(); return; }
  const path = new URL(request.url ?? "/", `http://${host}:${apiPort}`).pathname;
  if (path === "/health" && request.method === "GET") { send(response, 200, { status: "ok", persistence: pool ? "postgres" : "memory" }); return; }
  const match = path.match(/^\/api\/history\/([^/]+)$/);
  if (!match || !isDocumentId(decodeURIComponent(match[1]))) { send(response, 404, { error: "Route not found" }); return; }
  let documentId: string;
  try { documentId = decodeURIComponent(match[1]); }
  catch { send(response, 400, { error: "Malformed document identifier" }); return; }
  try {
    if (request.method === "GET") {
      if (pool) {
        const result = await pool.query("SELECT id, label, saved_at AS \"savedAt\", content FROM collab_revisions WHERE document_id = $1 ORDER BY saved_at DESC LIMIT 50", [documentId]);
        send(response, 200, result.rows); return;
      }
      send(response, 200, memoryHistory.get(documentId) ?? []); return;
    }
    if (request.method === "POST") {
      const candidate = parseRevision(await readBody(request));
      if (!candidate) {
        send(response, 400, { error: "Revision requires an id, label, timestamp, and editor document." }); return;
      }
      const revision: Revision = candidate;
      if (pool) {
        await pool.query("INSERT INTO collab_documents (id, state) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING", [documentId, Buffer.from(Y.encodeStateAsUpdate(new Y.Doc()))]);
        await pool.query("INSERT INTO collab_revisions (id, document_id, label, content, saved_at) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING", [revision.id, documentId, revision.label, JSON.stringify(revision.content), revision.savedAt]);
        await pool.query("DELETE FROM collab_revisions WHERE document_id = $1 AND id NOT IN (SELECT id FROM collab_revisions WHERE document_id = $1 ORDER BY saved_at DESC LIMIT 50)", [documentId]);
      } else {
        const list = memoryHistory.get(documentId) ?? [];
        memoryHistory.set(documentId, [revision, ...list].slice(0, 50));
      }
      send(response, 201, { saved: true }); return;
    }
    send(response, 405, { error: "Method not allowed" });
  } catch (error) {
    send(response, 400, { error: error instanceof Error ? error.message : "Invalid request" });
  }
});

const collaboration = new Hocuspocus({
  name: "CollabWrite",
  address: host,
  port: wsPort,
  quiet: true,
  async onLoadDocument({ documentName }) {
    if (!isDocumentId(documentName)) throw new Error("Invalid document identifier");
    if (!pool) return;
    const result = await pool.query("SELECT state FROM collab_documents WHERE id = $1", [documentName]);
    const state = result.rows[0]?.state as Buffer | undefined;
    if (!state) return;
    const document = new Y.Doc();
    Y.applyUpdate(document, new Uint8Array(state));
    return document;
  },
  async onStoreDocument({ document, documentName }) {
    if (pool && isDocumentId(documentName)) {
      await pool.query("INSERT INTO collab_documents (id, state, updated_at) VALUES ($1, $2, now()) ON CONFLICT (id) DO UPDATE SET state = EXCLUDED.state, updated_at = now()", [documentName, Buffer.from(Y.encodeStateAsUpdate(document))]);
    }
  },
});

async function main() {
  await initializeDatabase();
  await Promise.all([collaboration.listen(), new Promise<void>((resolve) => api.listen(apiPort, host, resolve))]);
  console.log(`CollabWrite WebSocket listening on ws://${host}:${wsPort}`);
  console.log(`CollabWrite history API listening on http://${host}:${apiPort} (${pool ? "PostgreSQL" : "in-memory"})`);
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => { void Promise.all([collaboration.destroy(), new Promise<void>((resolve) => api.close(() => resolve())), pool?.end()]).finally(() => process.exit(0)); });
}

main().catch((error: unknown) => { console.error("CollabWrite server failed to start", error); process.exitCode = 1; });
