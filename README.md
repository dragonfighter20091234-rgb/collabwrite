# CollabWrite

CollabWrite is a shared writing room for teams that think in drafts. It pairs a calm, document-first workspace with a live rich-text editor, visible collaborators, shareable rooms, and restorable revision snapshots.

## Features

- Rich text editing for headings, emphasis, links, lists, quotes, and inline code.
- Live multi-user editing powered by Yjs and Hocuspocus, with names and cursor presence.
- Share a document by URL and choose the name teammates see in the room.
- Create, list, and restore named document revisions.
- Responsive workspace navigation, accessible dialog labels, keyboard-friendly controls, and a light/dark appearance toggle.
- Local in-memory history for a quick start; PostgreSQL persistence for shared deployments.
- Local-only server binding by default; configure deployment origins explicitly.

## Technology

Next.js, React, TypeScript, Tailwind CSS 4, Tiptap, Yjs, Hocuspocus, Node.js, and PostgreSQL (`pg`).

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the service boundaries, data flow, and persistence model. The Next.js application provides the workspace and editor. A separate Hocuspocus WebSocket service synchronizes Yjs updates. A small HTTP service stores revision snapshots. When `DATABASE_URL` is configured, document updates and revisions are stored in PostgreSQL; otherwise, collaborative rooms and revisions remain in process memory and reset when the service stops.

## Run locally

Requirements: Node.js 20 or newer and npm. PostgreSQL is optional for the local demo.

```bash
git clone https://github.com/dragonfighter20091234-rgb/collabwrite.git
cd collabwrite
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The editor connects to the local collaboration server on port 1234 and revision API on port 1235. If running on Windows PowerShell, copy the example with `Copy-Item .env.example .env.local`.

## Configuration

| Variable | Purpose | Default |
| --- | --- | --- |
| `HOST` | Interface for the collaboration and revision services | `127.0.0.1` |
| `APP_ORIGIN` | Browser origin allowed to call the revision API | `http://localhost:3000` |
| `COLLAB_PORT` | Hocuspocus WebSocket port | `1234` |
| `HISTORY_PORT` | Revision API port | `1235` |
| `NEXT_PUBLIC_COLLAB_URL` | WebSocket endpoint used by the editor | `ws://127.0.0.1:1234` |
| `NEXT_PUBLIC_HISTORY_URL` | Revision API endpoint used by the editor | `http://127.0.0.1:1235` |
| `DATABASE_URL` | PostgreSQL connection string; omit for in-memory mode | unset |

Do not commit `.env.local` or database credentials.

## Usage

Open the same document link in two browser windows to edit together. Use **Share** to copy the room link, **Version history** to save a named point and restore it later, and the document list to switch rooms. The link grants edit access to anyone who has it; access control and invite authentication are not included in this portfolio build.

## Screenshots

![CollabWrite shared editor](docs/screenshots/collabwrite-editor.png)

## Testing

```bash
npm run test
npm run lint
npm run typecheck
npm run build
npm audit --audit-level=moderate
```

The automated suite covers document ID validation and revision payload validation. The browser smoke check verifies the editor loads, a shared WebSocket room connects, and revision history can be saved/restored. See [CONTRIBUTING.md](CONTRIBUTING.md) for the change workflow.

## Deployment

The frontend can be deployed to Vercel. The WebSocket and history service must run on a Node host that supports long-lived WebSocket connections, such as Render or Railway. Attach PostgreSQL and set `DATABASE_URL`. Configure `HOST=0.0.0.0`, `APP_ORIGIN` to the exact frontend origin, `NEXT_PUBLIC_COLLAB_URL` to the secure `wss://` endpoint, and `NEXT_PUBLIC_HISTORY_URL` to the history service's HTTPS origin. The sample configuration intentionally binds local services to loopback and must not be reused unchanged in production.

The public Netlify preview uses a browser-only mode: editor content, document titles, and saved revisions stay in that visitor's local storage. Its share dialog explains that real-time collaboration and share links are unavailable there; deploy the WebSocket and history services using the configuration above for multi-user collaboration.

## Known limitations

- The shared room URL is an unguessable-by-default document ID, but there is no sign-in, role model, or access revocation. Anyone with the link can edit.
- Without PostgreSQL, document state is held in memory by the collaboration service and is lost when that service restarts. Revision snapshots also stay in memory.
- The demo presence indicator shows active peers, not verified account identities. The displayed name is user supplied.
- Rich text schema is intentionally small; comments, attachments, offline queueing, and fine-grained permissions are future improvements.

## Future improvements

- Add authenticated workspaces, per-document roles, invite revocation, and audit events.
- Add collaborative comments, document search, offline-first reconnection, and schema-aware migrations.
- Add broader browser integration tests and operational metrics for collaboration sessions.

## License

MIT. See [LICENSE](LICENSE).
