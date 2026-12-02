# Architecture

## Services

| Service | Responsibility | Local address |
| --- | --- | --- |
| Next.js app | Workspace shell, document navigation, rich text editor, sharing and revision UI | `http://127.0.0.1:3000` |
| Hocuspocus | WebSocket protocol, Yjs document synchronization, awareness/presence, debounced document persistence | `ws://127.0.0.1:1234` |
| Revision API | Validated revision creation and retrieval, health status | `http://127.0.0.1:1235` |
| PostgreSQL (optional) | Yjs binary document state and JSON revision snapshots | Configured by `DATABASE_URL` |

## Editing flow

1. The URL's `doc` parameter selects a room identifier. The server restricts identifiers to URL-safe letters, digits, underscore, and hyphen.
2. The editor creates a Yjs document and joins that room through Hocuspocus.
3. Tiptap maps editor transactions to Yjs updates. Hocuspocus broadcasts updates and awareness states to connected clients.
4. The Hocuspocus store hook writes the encoded Yjs update to PostgreSQL when configured. Yjs updates remain binary so CRDT merge information is preserved.
5. A user can save a revision from the current Tiptap JSON. The revision API validates and stores its id, label, timestamp, and content. Restoring a revision writes that content through the live editor, producing a new collaborative update.

## Persistence

`collab_documents` stores one current Yjs update per document. `collab_revisions` stores up to 50 revision entries per document in the application API. The revision API creates these tables on startup. PostgreSQL uses a foreign key with cascading delete; in-memory mode is intended for local exploration and test runs only.

## Trust boundaries

- Both backend services bind to `127.0.0.1` by default.
- The revision API accepts browser requests only from `APP_ORIGIN` and caps request bodies at 1 MB.
- WebSocket rooms are public to anyone who knows the room ID. Do not put private documents on an internet-facing instance until authentication and authorization are added.
- Revision JSON is validated before storage. Database credentials are read from the environment and are never part of the client bundle.

## Production topology

Deploy Next.js separately from the stateful WebSocket service. Use TLS at the host or reverse proxy, configure the `wss://` endpoint in `NEXT_PUBLIC_COLLAB_URL`, use a production PostgreSQL instance, and set the allowed frontend origin. Horizontal Hocuspocus scaling requires shared document coordination/persistence (for example, a Redis extension) and is not configured by this repository.
