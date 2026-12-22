import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import WebSocket from "ws";
test(
  "room history, delivery, validation and edit permissions",
  { timeout: 15000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "relay-"));
    let child, url;
    const clients = [];
    t.after(async () => {
      for (const c of clients) c.terminate();
      if (child.exitCode === null && child.kill()) await once(child, "exit");
      rmSync(dir, { recursive: true, force: true });
    });
    async function start() {
      child = spawn(process.execPath, ["server.js"], {
        env: { ...process.env, PORT: "0", CHAT_DB: join(dir, "test.db") },
      });
      url = String((await once(child.stdout, "data"))[0]).trim();
    }
    async function connect(room = "general") {
      const c = new WebSocket(url.replace("http", "ws"), { origin: url });
      clients.push(c);
      c.next = (type) =>
        new Promise((resolve) => {
          function handle(raw) {
            const p = JSON.parse(raw);
            if (p.type === type) {
              c.off("message", handle);
              resolve(p);
            }
          }
          c.on("message", handle);
        });
      c.post = (p) => c.send(JSON.stringify({ ...p, room }));
      await once(c, "open");
      const history = c.next("history");
      c.post({ type: "join", name: "Sam" });
      c.rows = (await history).rows;
      return c;
    }
    await start();
    const a = await connect(),
      b = await connect();
    const incoming = b.next("send");
    a.post({ type: "send", body: "hello" });
    const { row } = await incoming;
    assert.equal(row.body, "hello");
    for (const p of [
      { type: "edit", id: row.id, body: "fake" },
      { type: "send", body: "  " },
      { type: "send", body: "x".repeat(1001) },
    ]) {
      const error = b.next("error");
      b.post(p);
      assert.ok((await error).message);
    }
    const changed = b.next("edit");
    a.post({ type: "edit", id: row.id, body: "updated" });
    assert.equal((await changed).row.body, "updated");
    assert.deepEqual((await connect("design")).rows, []);
    child.kill();
    await once(child, "exit");
    await start();
    const c = await connect();
    assert.equal(c.rows.length, 1);
    assert.equal(c.rows[0].body, "updated");
    assert.equal(c.rows[0].edited, 1);
  },
);
