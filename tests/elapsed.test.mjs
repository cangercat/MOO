import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const result = await build({
  entryPoints: [fileURLToPath(new URL("../src/ui/pane.ts", import.meta.url))],
  bundle: true, write: false, format: "esm",
});
const { durationTag, jobRow, paintDurations } = await import("data:text/javascript," +
  encodeURIComponent(result.outputFiles[0].text));
const base = Date.parse("2025-01-01T00:00:00Z");
const iso = ms => new Date(base + ms).toISOString();
const job = { status: "running", jobId: "one", agentName: "Worker", title: "Review", startedAt: iso(0) };
function clock(start) {
  let content = "";
  return {
    dataset: { runningSince: String(base + start) },
    writes: 0,
    get textContent() { return content; },
    set textContent(value) { content = value; this.writes++; },
  };
}

test("time is paired with status, away from the task tags", () => {
  const row = jobRow(job, "<span>Tier Fast</span>");
  assert.match(row, /task-meta badges"><span>Tier Fast<\/span><\/span>/);
  assert.match(row, /task-progress"><span class="task-state running"[^>]*>运行中<\/span>\s*<time role="timer"/);
  assert.doesNotMatch(row, /<time[^>]*badge/);
});

test("polling at 1.5 seconds never shifts the next second; no redundant text writes", () => {
  const list = clock(150), detail = clock(150), other = clock(750);
  const all = [list, detail, other];
  assert.equal(paintDurations(all, base + 1_149), base + 1_150);
  assert.equal(list.textContent, "00:00");
  assert.equal(paintDurations(all, base + 1_150), base + 1_750);
  assert.equal(list.textContent, "00:01");
  assert.equal(list.textContent, detail.textContent);
  assert.equal(other.textContent, "00:00");
  assert.equal(paintDurations(all, base + 1_500), base + 1_750);
  assert.deepEqual(all.map(x => x.writes), [2, 2, 1]);
  assert.equal(paintDurations(all, base + 1_750), base + 2_150);
  assert.equal(other.textContent, "00:01");
  assert.equal(paintDurations([], base), Infinity);
});

test("late frames and a suspended panel resume from the actual start time", () => {
  const row = clock(0);
  for (const [at, expected] of [[0,"00:00"],[59_999,"00:59"],[60_000,"01:00"],[3_609_052,"1:00:09"]]) {
    assert.equal(paintDurations([row], base + at), base + (Math.floor(at / 1000) + 1) * 1000);
    assert.equal(row.textContent, expected);
  }
});

test("stopped tasks freeze at finish time or their last update, and bad dates stay inert", () => {
  for (const status of ["aborted", "completed", "failed"]) {
    const done = { ...job, status, finishedAt: iso(65_000), updatedAt: iso(72_000) };
    const tag = durationTag(done);
    assert.match(tag, />01:05<\/time>/);
    assert.doesNotMatch(tag, /data-running-since/);
    assert.match(durationTag({ ...done, finishedAt: undefined }), />01:12<\/time>/);
  }
  assert.match(durationTag({ ...job, startedAt: "bad" }), />—<\/time>/);
});
