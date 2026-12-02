import test from "node:test";
import assert from "node:assert/strict";
import { isDocumentId, parseRevision } from "../src/lib/validation";

test("document ids allow short URL-safe names", () => {
  assert.equal(isDocumentId("welcome-2"), true);
  assert.equal(isDocumentId("../secrets"), false);
  assert.equal(isDocumentId("a".repeat(81)), false);
});

test("revision parser normalizes valid timestamps and labels", () => {
  const parsed = parseRevision({ id: "r1", label: "  Before launch  ", savedAt: "2026-12-01T12:00:00Z", content: { type: "doc" } });
  assert.deepEqual(parsed, { id: "r1", label: "Before launch", savedAt: "2026-12-01T12:00:00.000Z", content: { type: "doc" } });
});

test("revision parser rejects malformed input", () => {
  assert.equal(parseRevision(null), null);
  assert.equal(parseRevision({ id: "x", label: "ok", savedAt: "not-a-date", content: {} }), null);
  assert.equal(parseRevision({ id: "x", label: "", savedAt: new Date().toISOString(), content: {} }), null);
});
