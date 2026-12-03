"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import Link from "@tiptap/extension-link";
import UnderlineExtension from "@tiptap/extension-underline";
import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";
import { ArrowDown, Bold, Check, ChevronDown, ChevronRight, CircleHelp, Clock3, Cloud, Code2, Command, FilePlus2, FileText, Heading1, Heading2, Italic, Link2, List, ListOrdered, MessageSquare, PanelLeftClose, PanelLeftOpen, Plus, Quote, Share2, Sparkles, Underline, Users, X } from "lucide-react";

type Revision = { id: string; label: string; savedAt: string; content: object };
type Doc = { id: string; title: string; group: string; updated: string };
const documentListKey = "collabwrite:browser-demo:documents";
const savedContentKey = (id: string) => `collabwrite:browser-demo:content:${id}`;
const savedHistoryKey = (id: string) => `collabwrite:browser-demo:history:${id}`;
const seedDocs: Doc[] = [
  { id: "welcome", title: "Welcome to CollabWrite", group: "START HERE", updated: "Just now" },
  { id: "product-brief", title: "Product brief", group: "PRODUCT", updated: "18 min ago" },
  { id: "launch-notes", title: "Launch notes", group: "PRODUCT", updated: "Yesterday" },
  { id: "team-handbook", title: "Team handbook", group: "COMPANY", updated: "Mon" },
];
const initialContent = {
  type: "doc",
  content: [
    { type: "paragraph", attrs: { textAlign: "left" }, content: [{ type: "text", text: "A calmer place to" }] },
    { type: "heading", attrs: { level: 1, textAlign: "left" }, content: [{ type: "text", text: "think together." }] },
    { type: "paragraph", attrs: { textAlign: "left" }, content: [{ type: "text", text: "CollabWrite brings your team’s ideas into one shared space. Start with the thought in front of you. The best work gets better when everyone can shape it." }] },
    { type: "heading", attrs: { level: 2, textAlign: "left" }, content: [{ type: "text", text: "A living document" }] },
    { type: "paragraph", attrs: { textAlign: "left" }, content: [{ type: "text", text: "This page is connected to a live collaboration room. Open the share link in another browser window to see edits and cursors arrive in real time." }] },
    { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: "Good ideas aren’t written once. They’re built together." }] }] },
    { type: "heading", attrs: { level: 2, textAlign: "left" }, content: [{ type: "text", text: "What you can do" }] },
    { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Edit with your team and see live cursors." }] }] }, { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Share a document with one simple link." }] }] }, { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Revisit an earlier version whenever you need." }] }] }] },
    { type: "paragraph", content: [{ type: "text", text: "Make this space yours." }] },
  ],
};

function loadSavedContent(id: string): object {
  if (typeof window === "undefined") return initialContent;
  try {
    const saved = localStorage.getItem(savedContentKey(id));
    return saved ? JSON.parse(saved) as object : initialContent;
  } catch { return initialContent; }
}

function Avatar({ label, color, small = false }: { label: string; color: string; small?: boolean }) {
  return <span className={`avatar ${small ? "avatar-small" : ""}`} style={{ background: color }} aria-label={label} title={label}>{label.slice(0, 1).toUpperCase()}</span>;
}

export function Workspace() {
  const [docs, setDocs] = useState(seedDocs);
  const [docId, setDocId] = useState(() => typeof window === "undefined" ? "welcome" : new URLSearchParams(window.location.search).get("doc") || "welcome");
  const [title, setTitle] = useState(() => {
    if (typeof window === "undefined") return "Welcome to CollabWrite";
    const sharedDoc = new URLSearchParams(window.location.search).get("doc");
    return !sharedDoc || sharedDoc === "welcome" ? "Welcome to CollabWrite" : "Shared document";
  });
  const [connected, setConnected] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [provider, setProvider] = useState<HocuspocusProvider | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [copied, setCopied] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [inviteName, setInviteName] = useState("Maya Chen");
  const [presence, setPresence] = useState<{ name: string; color: string }[]>([]);
  const [dark, setDark] = useState(false);
  const [navView, setNavView] = useState<"all" | "recent" | "shared">("all");
  const ydoc = useMemo(() => new Y.Doc({ guid: docId }), [docId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const offline = !["localhost", "127.0.0.1"].includes(window.location.hostname);
      setOfflineMode(offline);
      if (!offline) return;
      try {
        const saved = localStorage.getItem(documentListKey);
        const list = saved ? JSON.parse(saved) as Doc[] : seedDocs;
        if (!saved) localStorage.setItem(documentListKey, JSON.stringify(list));
        setDocs(list);
        const requested = new URLSearchParams(window.location.search).get("doc");
        const current = list.find((item) => item.id === requested) ?? list[0];
        if (current) { setDocId(current.id); setTitle(current.title); }
      } catch { setDocs(seedDocs); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (offlineMode) return () => { ydoc.destroy(); };
    const nextProvider = new HocuspocusProvider({
      url: process.env.NEXT_PUBLIC_COLLAB_URL ?? "ws://127.0.0.1:1234",
      name: docId,
      document: ydoc,
      onStatus: ({ status }) => setConnected(status === "connected"),
      onAwarenessUpdate: ({ states }) => {
        setPresence(states.map((s) => s.user as { name: string; color: string }).filter((u): u is { name: string; color: string } => Boolean(u?.name)));
      },
    });
    const setup = window.setTimeout(() => setProvider(nextProvider), 0);
    return () => { window.clearTimeout(setup); nextProvider.destroy(); ydoc.destroy(); };
  }, [docId, ydoc, offlineMode]);

  useEffect(() => { provider?.awareness?.setLocalStateField("user", { name: inviteName || "Guest", color: "#c67754" }); }, [inviteName, provider]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ ...(offlineMode ? {} : { undoRedo: false }), link: false, underline: false }),
      Link.configure({ openOnClick: false, autolink: true }),
      UnderlineExtension,
      ...(!offlineMode ? [Collaboration.configure({ document: ydoc })] : []),
      ...(!offlineMode && provider ? [CollaborationCaret.configure({ provider, user: { name: inviteName || "Guest", color: "#c67754" } })] : []),
    ],
    content: offlineMode ? loadSavedContent(docId) : initialContent,
    editorProps: { attributes: { class: "editor-canvas", "aria-label": "Shared document editor" } },
    onUpdate: ({ editor: currentEditor }) => {
      if (offlineMode) localStorage.setItem(savedContentKey(docId), JSON.stringify(currentEditor.getJSON()));
    },
  }, [docId, provider, offlineMode]);

  useEffect(() => {
    if (!editor || !provider || offlineMode) return;
    const seedIfEmpty = ({ state }: { state: boolean }) => {
      if (state && editor.isEmpty) editor.commands.setContent(initialContent, { emitUpdate: true });
    };
    provider.on("synced", seedIfEmpty);
    if (provider.synced) seedIfEmpty({ state: true });
    return () => { provider.off("synced", seedIfEmpty); };
  }, [editor, provider, offlineMode]);

  useEffect(() => {
    if (!provider || offlineMode) return;
    const metadata = ydoc.getMap<string>("metadata");
    const syncTitle = () => {
      const sharedTitle = metadata.get("title");
      if (sharedTitle) setTitle(sharedTitle);
      else metadata.set("title", title);
    };
    provider.on("synced", syncTitle);
    if (provider.synced) syncTitle();
    const onTitleChange = () => {
      const sharedTitle = metadata.get("title");
      if (sharedTitle) setTitle(sharedTitle);
    };
    metadata.observe(onTitleChange);
    return () => { provider.off("synced", syncTitle); metadata.unobserve(onTitleChange); };
  }, [docId, provider, title, ydoc, offlineMode]);

  const refreshHistory = useCallback(async () => {
    if (offlineMode) {
      try { setRevisions(JSON.parse(localStorage.getItem(savedHistoryKey(docId)) ?? "[]") as Revision[]); }
      catch { setRevisions([]); }
      return;
    }
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_HISTORY_URL ?? "http://127.0.0.1:1235"}/api/history/${encodeURIComponent(docId)}`);
      if (response.ok) setRevisions(await response.json());
    } catch { setRevisions([]); }
  }, [docId, offlineMode]);

  useEffect(() => {
    if (!historyOpen) return;
    const timer = window.setTimeout(() => { void refreshHistory(); }, 0);
    return () => window.clearTimeout(timer);
  }, [historyOpen, refreshHistory]);

  const saveRevision = useCallback(async () => {
    if (!editor) return;
    const revision = { id: crypto.randomUUID(), label: "Manual version", savedAt: new Date().toISOString(), content: editor.getJSON() };
    if (offlineMode) {
      const next = [revision, ...revisions];
      localStorage.setItem(savedHistoryKey(docId), JSON.stringify(next)); setRevisions(next); return;
    }
    try {
      await fetch(`${process.env.NEXT_PUBLIC_HISTORY_URL ?? "http://127.0.0.1:1235"}/api/history/${encodeURIComponent(docId)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(revision) });
      await refreshHistory();
    } catch { /* The collaboration server shows its connection state; local edits remain available. */ }
  }, [docId, editor, refreshHistory, offlineMode, revisions]);

  const restoreRevision = (revision: Revision) => {
    editor?.commands.setContent(revision.content);
    setHistoryOpen(false);
  };

  const changeDocument = (doc: Doc) => {
    setDocId(doc.id);
    setTitle(doc.title);
    window.history.replaceState({}, "", `/?doc=${encodeURIComponent(doc.id)}`);
  };

  const createDocument = () => {
    const id = `doc-${crypto.randomUUID().slice(0, 8)}`;
    const doc = { id, title: "Untitled document", group: "MY DOCUMENTS", updated: "Just now" };
    setDocs((current) => [doc, ...current]);
    if (offlineMode) localStorage.setItem(documentListKey, JSON.stringify([doc, ...docs]));
    changeDocument(doc);
  };

  const updateTitle = (value: string) => {
    setTitle(value);
    if (!offlineMode) ydoc.getMap<string>("metadata").set("title", value);
    const next = docs.map((d) => d.id === docId ? { ...d, title: value, updated: "Just now" } : d);
    setDocs(next);
    if (offlineMode) localStorage.setItem(documentListKey, JSON.stringify(next));
  };

  const visibleDocs = navView === "recent" ? docs.slice(0, 2) : navView === "shared" ? docs.filter((doc) => doc.group === "PRODUCT") : docs;

  const shareLink = `${typeof window !== "undefined" ? window.location.origin : ""}/?doc=${encodeURIComponent(docId)}`;
  const copyShareLink = async () => {
    await navigator.clipboard.writeText(shareLink);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const format = (kind: string) => {
    if (!editor) return;
    const chain = editor.chain().focus();
    if (kind === "bold") chain.toggleBold().run();
    if (kind === "italic") chain.toggleItalic().run();
    if (kind === "h1") chain.toggleHeading({ level: 1 }).run();
    if (kind === "h2") chain.toggleHeading({ level: 2 }).run();
    if (kind === "bullet") chain.toggleBulletList().run();
    if (kind === "number") chain.toggleOrderedList().run();
    if (kind === "quote") chain.toggleBlockquote().run();
  };

  return (
    <div className={`app-shell ${dark ? "theme-dark" : ""}`}>
      {sidebarOpen && <aside className="sidebar">
        <div className="brand-row"><div className="brand-mark">c</div><div className="brand-name">collab<span>write</span></div><button className="icon-button sidebar-toggle" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)}><PanelLeftClose size={17} /></button></div>
        <div className="workspace-switch"><span className="workspace-avatar">S</span><span className="workspace-copy"><b>Studio team</b><small>Free workspace</small></span><ChevronDown size={15} /></div>
        <div className="side-section"><div className="section-head"><span>YOUR SPACE</span><button className="icon-button" aria-label="Create a document" onClick={createDocument}><Plus size={16}/></button></div><button className={`nav-item ${navView === "all" ? "active" : ""}`} onClick={() => setNavView("all")}><FileText size={16}/> All documents <span className="nav-count">{docs.length}</span></button><button className={`nav-item ${navView === "recent" ? "active" : ""}`} onClick={() => setNavView("recent")}><Clock3 size={16}/> Recent</button><button className={`nav-item ${navView === "shared" ? "active" : ""}`} onClick={() => setNavView("shared")}><Users size={16}/> Shared with me</button></div>
        <div className="doc-list"><div className="section-head"><span>DOCUMENTS</span></div>
          {Array.from(new Set(visibleDocs.map((d) => d.group))).map((group) => <div className="doc-group" key={group}><div className="group-label">{group}</div>{visibleDocs.filter((d) => d.group === group).map((doc) => <button key={doc.id} className={`doc-item ${docId === doc.id ? "selected" : ""}`} onClick={() => changeDocument(doc)}><FileText size={15}/><span>{doc.title}</span>{docId === doc.id && <span className="doc-presence"><i/><i/></span>}</button>)}</div>)}
          <button className="new-doc" onClick={createDocument}><FilePlus2 size={15}/> New document <span>⌘ N</span></button>
        </div>
        <div className="sidebar-bottom"><div className="upgrade-card"><div className="upgrade-icon"><Sparkles size={16}/></div><b>Make room for more</b><p>Invite your team to keep great ideas moving.</p><button onClick={() => setShareOpen(true)}>Invite teammates <ArrowDown size={14}/></button></div><div className="profile-row"><Avatar label="Taylor Morgan" color="#bf7855"/><span><b>Taylor Morgan</b><small>taylor@studio.co</small></span><span className="profile-owner" style={{ fontSize: 9, color: "#979890" }}>Owner</span></div></div>
      </aside>}
      <main className="main-area">
        <header className="topbar"><div className="breadcrumbs"><button className="icon-button mobile-menu" aria-label="Open sidebar" onClick={() => setSidebarOpen(true)}><PanelLeftOpen size={18}/></button><span>Studio team</span><ChevronRight size={15}/><span className="crumb-muted">Product</span><ChevronRight size={15}/><b>{title}</b></div><div className="top-actions">{offlineMode ? <span className="crumb-muted">Browser-only demo</span> : <div className="presence-stack" aria-label="People in this document"><Avatar label="Taylor Morgan" color="#bf7855" small/>{presence.filter((p) => p.name !== inviteName).slice(0, 3).map((p, i) => <Avatar key={`${p.name}-${i}`} label={p.name} color={p.color} small/>)}<span className="presence-plus">+{Math.max(0, presence.length - 1)}</span></div>}<span className={`connection-pill ${connected ? "online" : "offline"}`}><i/>{offlineMode ? "Local demo" : connected ? "Live" : "Connecting"}</span><button className="share-button" onClick={() => setShareOpen(true)}><Share2 size={15}/> Share</button></div></header>
        <div className="doc-toolbar"><div className="doc-title-area"><span className="doc-icon"><FileText size={17}/></span><input aria-label="Document title" value={title} onChange={(e) => updateTitle(e.target.value)} /><span className="save-indicator"><Cloud size={14}/> {offlineMode ? "Saved in browser" : "Saved"}</span></div><div className="toolbar-right"><button className="toolbar-meta" onClick={() => setHistoryOpen(true)}><Clock3 size={14}/> <span>Version history</span></button><span className="toolbar-divider"/><button className="toolbar-meta" onClick={() => setDark(!dark)}><span className="theme-dot"/> {dark ? "Dark" : "Light"}</button><button className="icon-button"><CircleHelp size={17}/></button></div></div>
        <div className="editor-scroll"><div className="page-meta"><div className="eyebrow">STUDIO NOTES <span>·</span> 4 MIN READ</div><div className="page-heading"><span className="emoji">✳</span><span>{title}</span></div><div className="page-subtitle">A shared space for the ideas that move us forward.</div><div className="author-line"><Avatar label="Taylor Morgan" color="#bf7855" small/><span>Edited by <b>Taylor Morgan</b> and <b>{Math.max(0, presence.length - 1)} others</b></span><span className="author-dot"/>Updated just now</div></div>
          <div className="floating-toolbar" role="toolbar" aria-label="Text formatting"><button aria-label="Heading 1" onClick={() => format("h1")}><Heading1 size={17}/></button><button aria-label="Heading 2" onClick={() => format("h2")}><Heading2 size={17}/></button><span/><button aria-label="Bold" onClick={() => format("bold")}><Bold size={16}/></button><button aria-label="Italic" onClick={() => format("italic")}><Italic size={16}/></button><button aria-label="Insert link" onClick={() => { const href = window.prompt("Paste a link"); if (href) editor?.chain().focus().setLink({ href }).run(); }}><Link2 size={16}/></button><span/><button aria-label="Bulleted list" onClick={() => format("bullet")}><List size={17}/></button><button aria-label="Numbered list" onClick={() => format("number")}><ListOrdered size={17}/></button><button aria-label="Quote" onClick={() => format("quote")}><Quote size={16}/></button><span/><button aria-label="Inline code" onClick={() => editor?.chain().focus().toggleCode().run()}><Code2 size={16}/></button><button aria-label="Underline" onClick={() => editor?.chain().focus().toggleUnderline().run()}><Underline size={16}/></button></div>
          <div className="editor-wrap"><EditorContent editor={editor}/><button className="add-block" aria-label="Add a new paragraph" onClick={() => editor?.chain().focus("end").insertContent({ type: "paragraph" }).run()}><Plus size={16}/></button></div>
          <div className="editor-footer"><div><MessageSquare size={15}/> Leave a thought <span>⌘ + Enter</span></div><div><Command size={13}/> for shortcuts <span>·</span> All changes saved</div></div>
        </div>
        <footer className="statusbar"><span><i className={connected ? "status-live" : ""}/>{connected ? "All changes synced" : "Reconnecting to shared workspace…"}</span><span>English (US)</span><span>Shared document · {docId}</span></footer>
      </main>
      {shareOpen && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setShareOpen(false); }}><section className="share-modal" role="dialog" aria-modal="true" aria-labelledby="share-heading"><div className="modal-head"><div><span className="modal-kicker">WORKING TOGETHER</span><h2 id="share-heading">Share this document</h2></div><button className="icon-button" aria-label="Close dialog" onClick={() => setShareOpen(false)}><X size={19}/></button></div><p className="modal-desc">{offlineMode ? "This public preview keeps documents in this browser. Live sharing needs the collaboration service." : "Anyone with the link can join the conversation and edit alongside you."}</p><label className="field-label" htmlFor="invite-name">Your name in this room</label><input id="invite-name" className="invite-input" value={inviteName} onChange={(e) => setInviteName(e.target.value)} placeholder="Your name"/>{offlineMode ? <div className="share-note"><Users size={16}/><span>Shared links, live presence, and cursors are disabled in this browser-only preview.</span></div> : <><div className="link-label">DOCUMENT LINK</div><div className="link-field"><span>{shareLink}</span><button onClick={() => void copyShareLink()}>{copied ? <><Check size={14}/> Copied</> : <><Link2 size={14}/> Copy</>}</button></div><div className="share-note"><Users size={16}/><span>Live presence and cursors appear when teammates open this link.</span></div></>}<button className="modal-done" onClick={() => setShareOpen(false)}>Done</button></section></div>}
      {historyOpen && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setHistoryOpen(false); }}><section className="history-modal" role="dialog" aria-modal="true" aria-labelledby="history-heading"><div className="modal-head"><div><span className="modal-kicker">DOCUMENT TIMELINE</span><h2 id="history-heading">Version history</h2></div><button className="icon-button" aria-label="Close history" onClick={() => setHistoryOpen(false)}><X size={19}/></button></div><p className="modal-desc">Return to a saved point in this document. Restoring creates a new live edit.</p><button className="save-version" onClick={() => void saveRevision()}><Clock3 size={15}/> Save current version</button><div className="revision-list">{revisions.length === 0 ? <div className="empty-history"><div><Clock3 size={20}/></div><b>Your timeline starts here</b><span>Save a version to keep a point you can return to later.</span></div> : revisions.map((r) => <div className="revision-row" key={r.id}><span className="timeline-marker"/><div><b>{r.label}</b><small>{new Date(r.savedAt).toLocaleString()}</small></div><button onClick={() => restoreRevision(r)}>Restore</button></div>)}</div><button className="modal-done" onClick={() => setHistoryOpen(false)}>Close history</button></section></div>}
    </div>
  );
}

