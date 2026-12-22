import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  AudioLines,
  Hash,
  Search,
  ArrowUp,
  Pencil,
  LogOut,
  Users,
  X,
} from "lucide-react";
const topics = {
  general: "Team updates and everyday conversations",
  design: "Sketches, prototypes and feedback",
  development: "Code, builds and debugging",
};
const logo = (
  <strong>
    <AudioLines /> Relay
  </strong>
);
function Avatar({ name }) {
  return (
    <i
      style={{
        background: ["#d7d4ff", "#ffe1ad", "#bfeadb", "#ffcfc5"][
          name.charCodeAt(0) % 4
        ],
      }}
    >
      {name[0].toUpperCase()}
    </i>
  );
}
function App() {
  const [name, login] = useState("");
  if (!name)
    return (
      <section>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            login(e.target.handle.value.trim());
          }}
        >
          {logo}
          <h1>Join your team</h1>
          <p>Choose a display name to start chatting.</p>
          <label>
            Display name
            <input
              name="handle"
              placeholder="Your name"
              required
              maxLength={24}
              autoFocus
            />
          </label>
          <button>Join chat →</button>
        </form>
      </section>
    );
  return <Chat name={name} leave={() => login("")} />;
}
function Chat({ name, leave }) {
  const socket = useRef(null),
    end = useRef(null),
    input = useRef(null);
  const [room, switchTo] = useState("general"),
    [me, identify] = useState("");
  const [rows, update] = useState([]),
    [people, list] = useState([]);
  const [draft, write] = useState(""),
    [edit, select] = useState(null);
  const [query, search] = useState(""),
    [error, warn] = useState("");
  function reset() {
    write("");
    select(null);
    warn("");
  }
  useEffect(() => {
    let active = true,
      timer;
    function connect() {
      const ws = new WebSocket("ws://" + location.host);
      socket.current = ws;
      ws.onopen = () => ws.send(JSON.stringify({ type: "join", room, name }));
      ws.onmessage = (e) => {
        if (!active) return;
        const p = JSON.parse(e.data);
        if (p.type === "history") {
          identify(p.me);
          update(p.rows);
        }
        if (p.type === "people") list(p.people);
        if (p.type === "send") update((old) => [...old, p.row].slice(-100));
        if (p.type === "edit")
          update((old) => old.map((m) => (m.id === p.row.id ? p.row : m)));
        if (p.type === "error") warn(p.message);
      };
      ws.onclose = () => {
        if (active) {
          identify("");
          list([]);
          select(null);
          write("");
          timer = setTimeout(connect, 1500);
        }
      };
    }
    connect();
    return () => {
      active = false;
      clearTimeout(timer);
      socket.current.close();
    };
  }, [room, name]);
  useEffect(() => {
    end.current?.scrollIntoView();
  }, [rows, query]);
  function submit(e) {
    e.preventDefault();
    if (!draft.trim() || socket.current.readyState !== 1 || !me) return;
    socket.current.send(
      JSON.stringify({
        type: edit ? "edit" : "send",
        room,
        id: edit,
        body: draft,
      }),
    );
    reset();
    search("");
    input.current.focus();
  }
  const visible = rows.filter((m) =>
    m.body.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <main>
      <aside>
        {logo}
        <small>CHANNELS</small>
        <nav>
          {Object.keys(topics).map((r) => (
            <button
              key={r}
              className={room === r ? "active" : ""}
              onClick={() => {
                if (room !== r) {
                  identify("");
                  update([]);
                  list([]);
                  reset();
                  search("");
                  switchTo(r);
                }
              }}
            >
              <Hash size={18} />
              {r}
            </button>
          ))}
        </nav>
        <div className="profile">
          <Avatar name={name} />
          <b>{name}</b>
          <button title="Leave chat" onClick={leave}>
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <article>
        <header>
          <div>
            <b># {room}</b>
            <span>{topics[room]}</span>
          </div>
          <label>
            <Search size={17} />
            <input
              aria-label="Search"
              placeholder="Search messages"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
        </header>
        <div className="feed">
          {!visible.length && (
            <p>
              {query
                ? "No matching messages"
                : me
                  ? "Start the conversation in #" + room
                  : "Connecting…"}
            </p>
          )}
          {visible.map((m) => (
            <div className="row" key={m.id}>
              <Avatar name={m.name} />
              <div>
                <b>{m.name}</b>
                <time>
                  {new Date(m.sent).toLocaleString("en-IN", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </time>
                {m.edited === 1 && <time>edited</time>}
                {m.author === me && (
                  <button
                    title="Edit message"
                    onClick={() => {
                      select(m.id);
                      write(m.body);
                      input.current.focus();
                    }}
                  >
                    <Pencil size={14} />
                  </button>
                )}
                <div className="body">{m.body}</div>
              </div>
            </div>
          ))}
          <div ref={end} />
        </div>
        <footer>
          {error && <p role="alert">{error}</p>}
          {edit && (
            <div>
              Editing message{" "}
              <button title="Cancel edit" onClick={reset}>
                <X size={16} />
              </button>
            </div>
          )}
          <form onSubmit={submit}>
            <input
              ref={input}
              aria-label="Message"
              placeholder={me ? "Message #" + room : "Connecting…"}
              maxLength={1000}
              disabled={!me}
              value={draft}
              onChange={(e) => write(e.target.value)}
            />
            <button
              title={edit ? "Save edit" : "Send"}
              disabled={!me || !draft.trim()}
            >
              <ArrowUp size={20} />
            </button>
          </form>
          <span>
            {me ? "Connected" : "Connecting…"} · {people.length} online ·
            Enter to {edit ? "save" : "send"}
          </span>
        </footer>
      </article>
      <aside className="members">
        <b>
          <Users size={18} /> Online · {people.length}
        </b>
        {people.map((n, i) => (
          <div key={i}>
            <Avatar name={n} />
            {n}
          </div>
        ))}
      </aside>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
