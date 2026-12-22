import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { WebSocketServer } from "ws";
import { buildSync } from "esbuild";

const js = buildSync({
  entryPoints: ["app.jsx"],
  bundle: true,
  write: false,
  minify: true,
}).outputFiles[0].contents;
const files = new Map([
  ["/", ["text/html", readFileSync("index.html")]],
  ["/app.js", ["text/javascript", js]],
  ["/style.css", ["text/css", readFileSync("style.css")]],
]);
const server = createServer((req, res) => {
  const file = files.get(req.url);
  if (!file) return res.writeHead(404).end();
  res
    .writeHead(200, { "Content-Type": file[0] + "; charset=utf-8" })
    .end(file[1]);
});
const db = new DatabaseSync(process.env.CHAT_DB || "relay.db");
db.exec(`CREATE TABLE IF NOT EXISTS messages(
 id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT, author TEXT,
 name TEXT, body TEXT, sent INTEGER, edited INTEGER DEFAULT 0)`);
const rooms = ["general", "design", "development"];
const sockets = new WebSocketServer({ server, maxPayload: 8192 });
function send(s, data) {
  if (s.readyState === 1) s.send(JSON.stringify(data));
}
function broadcast(room, data) {
  for (const s of sockets.clients) if (s.room === room) send(s, data);
}
function presence(room) {
  if (room)
    broadcast(room, {
      type: "people",
      people: [...sockets.clients]
        .filter((s) => s.room === room && s.readyState === 1)
        .map((s) => s.name),
    });
}
sockets.on("connection", (s, req) => {
  if (req.headers.origin !== "http://" + req.headers.host)
    return s.close(1008);
  s.on("close", () => presence(s.room));
  s.on("message", (raw) => {
    const error = (message) => send(s, { type: "error", message });
    let p;
    try {
      p = JSON.parse(raw);
    } catch {
      return error("Invalid JSON");
    }
    if (p?.type === "join") {
      if (!rooms.includes(p.room)) return error("Unknown channel");
      if (!s.author) {
        const name = typeof p.name === "string" ? p.name.trim() : "";
        if (!name || name.length > 24)
          return error("Enter a name up to 24 characters.");
        s.name = name;
        s.author = randomUUID();
      }
      const previous = s.room;
      s.room = p.room;
      const rows = db
        .prepare(
          "SELECT * FROM messages WHERE room=? ORDER BY id DESC LIMIT 100",
        )
        .all(s.room)
        .reverse();
      send(s, { type: "history", room: s.room, me: s.author, rows });
      presence(previous);
      return presence(s.room);
    }
    if (!s.room || p?.room !== s.room)
      return error("Join the channel first.");
    const body = typeof p.body === "string" ? p.body.trim() : "";
    if (!body || body.length > 1000)
      return error("Use 1 to 1000 characters.");
    let id;
    if (p.type === "send") {
      id = db
        .prepare(
          "INSERT INTO messages(room,author,name,body,sent) VALUES(?,?,?,?,?)",
        )
        .run(s.room, s.author, s.name, body, Date.now()).lastInsertRowid;
    } else if (p.type === "edit" && Number.isSafeInteger(p.id)) {
      id = p.id;
      const result = db
        .prepare(
          "UPDATE messages SET body=?,edited=1 WHERE id=? AND author=? AND room=?",
        )
        .run(body, id, s.author, s.room);
      if (!result.changes)
        return error("Only the original session can edit this message.");
    } else return error("Invalid action");
    const row = db.prepare("SELECT * FROM messages WHERE id=?").get(id);
    broadcast(s.room, { type: p.type, row });
  });
});
server.listen(Number(process.env.PORT || 3000), "127.0.0.1", () =>
  console.log("http://127.0.0.1:" + server.address().port),
);
