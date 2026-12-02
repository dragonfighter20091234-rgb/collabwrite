"use client";

import dynamic from "next/dynamic";

const Workspace = dynamic(() => import("@/components/workspace").then((module) => module.Workspace), {
  ssr: false,
  loading: () => <main className="loading-shell"><div className="brand-mark">c</div><span>Opening your shared space…</span></main>,
});

export function WorkspaceShell() {
  return <Workspace />;
}
