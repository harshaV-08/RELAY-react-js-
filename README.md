# Relay • Real-Time Group Chat

Extract Relay.zip. Open the Relay folder containing package.json in Antigravity.
Use Node.js 24 with npm. In the integrated terminal run:

    npm ci
    npm test
    npm start

Open http://127.0.0.1:3000 in two tabs. Enter different display names.
Send in general, edit with the pencil and watch the other tab. Change to
design to check room separation. Return to general to reload recent history.
On narrow screens the count remains visible while the list of names is hidden.

Ctrl+C stops the server. Restart after source changes because esbuild bundles
app.jsx on startup. Set PORT to change the port, CHAT_DB to change the database
path. The default relay.db is created in this directory. Back it up with the
server stopped. Tests use a temporary database and an ephemeral port.

Local classroom demo only. No account verification, private rooms or TLS.
Names can repeat. Leaving, switching rooms, refreshing or reconnecting creates
a new session and ends permission to edit old posts. Drafts clear on disconnect
and channel changes. Search covers only the latest 100 messages in the room.
The database keeps older rows. Edits overwrite the body. No offline queue.
Use sample text only. Do not expose the server publicly.

Files: server.js handles HTTP, WebSocket and SQLite. app.jsx contains React
components. style.css and index.html provide layout and entry point. test.js
runs integration checks. package-lock.json pins installation dependencies.
No API key, separate database installation or second terminal is needed.
