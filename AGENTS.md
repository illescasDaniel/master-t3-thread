# master-t3-thread — agent notes

## Tools

- Use the built-in `t3-code` MCP tools: `t3_thread_launch`, `t3_thread_wait`, `t3_thread_read`,
  `t3_thread_send`, `t3_thread_list`, `t3_thread_search`, `schedule_task`.
- They come with T3 Code, so the repo needs no MCP config. Do not add `.mcp.json` or client config back.

## Launching threads

Defaults, unless the user says otherwise:

- **Permissions:** `runtimeMode: "full-access"`. Don't downgrade to `approval-required` for scratch
  threads or question-only work unless the user asks.
- **Interaction mode:** `default` (`plan` only when the user asks for a plan).
- **Scope:** `scratch: true` when the user says "without a project" (the "No project" scratch project
  is `52bbe69a-…`); otherwise the project they name.

Permissions:

- T3 Code never lets a new thread run with broader permissions than the launching session.
- If this session is not on full-access, say so and ask before launching narrower. Don't silently
  downgrade.
- This file is guidance the agent reads. T3 Code's permission defaults are app settings; editing this
  file changes what the agent does, not what T3 enforces.

## Reporting results back

A launched thread's reply never arrives here on its own, and this session must never block on long
work. Never wait beyond ~90s for any thread.

1. `t3_thread_launch` with the settings above. Keep its `threadId` and `link`.
2. `t3_thread_wait` with `threadId` and `timeoutMs: 90000`.
3. If `status` is `completed`, call `t3_thread_read` (`limit: 4`; the reply is the last
   `assistant_message`) and report it.
4. If still running, end the turn with the link and check back with a watcher: `schedule_task` with
   `schedule: {type: "interval", everyMs: 60000}`, `bindToCurrentThread: true`, and a prompt that
   reads the thread, reports the reply once it settles, then sets `enabled: false` on its own task.
   - One watcher per run; reuse an existing one.
   - Tested on 2026-12-03: it posted `WATCH: still running` while the worker was busy, then
     `WATCH RESULT: ...` on completion, and disabled itself. Expect up to ~1 minute of lag.

Then:

- Finished now: one line, `DONE: ... | NEEDS: ... | NEXT: ...`, plus the link. Detail only if asked.
- Still running: end the turn with the link and "I'll report back when it lands."
- Failed: say what the error says. Never launch a second time to recover.

Never end a turn after only a mid-run read: the user gets no result and no notice.

## Finding projects and threads

- `t3_project_list` returns 20 projects per page. Follow `nextCursor` until it is `null` before
  concluding a project does not exist (the first page once missed a project on page two).
- Match a project by title and `workspaceRoot`. If the name is ambiguous, ask the user. Don't
  register a new project to stand in for a missing one (this happened after an incomplete page and
  left a stray project to clean up).
- `t3_thread_read` with `limit: 4` and `maxCharsPerItem: 3000` is enough to get a reply. Older
  items: `beforePosition`.

## Lessons

- The built-in tools work with no CLI install, no `.mcp.json`, and no OAuth. Tested on Claude
  threads only; Codex and OpenCode threads are not tested.
- Launch, wait and read tested end to end (replies in 5–9 seconds for short prompts).
- The Bash tool in worker threads blocked a foreground `sleep 150`. For long waits, tell the worker
  to run them in the background and wait for that task.
- A `schedule_task` watcher does not block the master thread. Before assuming it works, check
  `list_scheduled_tasks` (`lastRunStatus`, `nextRunAt`, `enabled`).

## Times

Use the user's local time with its zone label (`03 Dec, 17:27:46 CET`), or a relative phrase
("in ~55s", "12s ago"). Never a bare local clock without the zone: `17:17` read as an hour away when
it meant 55 seconds.
