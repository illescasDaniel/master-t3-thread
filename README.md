<img src="assets/icon.svg" width="64" height="64" alt="master-t3-thread icon">

# master-t3-thread

One T3 Code thread to run the others. This repo turns a single session into a
**master thread**: it connects to T3 Code's built-in MCP server so the agent in
this conversation can launch, steer, wait on and read worker threads across all
of your projects — one place to direct the work instead of juggling a dozen
tabs.

<img src="assets/workflow.svg" alt="You talk to the master thread in this repo, which reaches worker threads through the T3 Code MCP server">

## How it works

The repo holds nothing but MCP client configuration. When a T3 Code thread is
opened here, its agent has tools for the T3 server: projects, threads,
worktrees, pull requests, preview/browser, devices and delegated tasks. The
master thread uses the thread tools to hand work to the other threads and
collect their answers, while their runs stay in their own conversations.

| Path                   | Client          |
| ---------------------- | --------------- |
| `.mcp.json`            | Claude Code     |
| `.codex/config.toml`   | Codex           |
| `opencode.json`        | OpenCode        |

All three point at the same streamable-HTTP endpoint,
`http://127.0.0.1:3773/mcp`, and authenticate with OAuth.

## Quick start

1. Install the `t3` CLI from the T3 Code desktop app's install button (it also
   lives at `~/.t3/bin/t3`) and keep T3 Code running.
2. Clone this repo and open it in T3 Code; start a thread there. That thread is
   the master.
3. Connect your client once (next section).
4. Ask the master thread to list the open threads and delegate.

## Connect a client

Each client needs a one-time OAuth approval, and the approval page asks for a
pairing code:

1. Start the login in this repo:

   ```bash
   claude mcp login t3    # first run `claude` here once to approve .mcp.json
   codex mcp login t3
   opencode mcp auth t3
   ```

2. On the approval page that opens, pick the access level. When it asks for a
   pairing code, mint one in a terminal:

   ```bash
   t3 auth pairing create --ttl 10m --label "mcp login"
   ```

   Paste the short `credential` code it prints. Add `--scope` to narrow the
   grant (the default is read + operate + settings + terminal + filesystem,
   etc.).
3. Repeat for each client; approvals are per client.

`t3 pair` is the QR-code variant for pairing the desktop app itself.

## Driving other threads

The connection is bidirectional: the master can message another thread, and
that thread's agent runs and replies.

- `t3_thread_list` / `t3_thread_search` — find threads.
- `t3_thread_launch` — start a new top-level thread for independent work.
- `t3_thread_send` — start a turn in an idle thread, steer a running one, or
  queue a message (`mode: auto | queue | steer | restart`).
- `t3_thread_wait` — block until that run finishes.
- `t3_thread_read` — pull the reply, tool calls, and any pending
  approval/question out of the thread (`t3_pending_request` answers those).

Replies stay in the target thread; they are not pushed into the master's
conversation, so read them back with `t3_thread_read`. A target cannot run with
broader permissions than the calling session, and an idle thread must be started
before it can answer.

## Notes and limits

- The port is the local T3 server's, recorded in
  `~/.t3/userdata/server-runtime.json` (3773 here). When T3 Code is exposed
  remotely (`t3 up`), use `https://<t3-host>/mcp` instead.
- Everything runs on your machine; the repo stores no credentials, only the
  endpoint each client should talk to.
- Open threads you want to control with the same T3 Code instance the master is
  connected to.

Created in [T3 Code](https://t3.codes).
