# master-t3-thread — agent notes

## Launching threads from this repo

Defaults for threads started from a session in this repo, unless the user says otherwise:

- **Permissions:** `runtimeMode: "full-access"`. Don't downgrade to `approval-required` for
  scratch threads or question-only work unless the user asks for it.
- **Interaction mode:** `default` (use `plan` only when the user asks for a plan).
- **Scope:** `scratch: true` when the user says "without a project"; otherwise the project they name.

T3 Code never lets a new thread run with broader permissions than the session that launches it.
If this session is not on full-access, say so and ask before launching with a narrower mode —
don't silently downgrade.

These notes are guidance the agent reads from the repo. T3 Code's own permission defaults are app
settings, not this file; editing this file changes what the agent does, not what T3 enforces.

## Reporting results back

A launched thread's reply never arrives here on its own, and this session must never sit blocked on
long work. Do not wait beyond ~90s for any thread.

Use `scripts/launch-and-watch.js`. Fill its `JOB` block and paste the whole file into one `execute`
call. It runs the only correct sequence, with no judgement calls in between:

1. Launch the thread.
2. Wait up to 90s for its first run.
3. If it finished, return the reply (`mode: "done"`, `answer`).
4. If it is still running, arm exactly one 1-minute watcher (`mode: "watching"`, `nextCheckAt`) and
   reuse an existing watcher instead of adding a second.

Then:

- `mode: "done"` — report now, one line: `DONE: ... | NEEDS: ... | NEXT: ...` plus the link.
  Detail only if the user asks.
- `mode: "watching"` — end the turn with the link and "I'll report back when it lands." The
  watcher reports once and stops itself; if the user has the thread do more work, run the script's
  watcher step again (a new `automation.create`) for the new run.
- `mode: "failed"` — say what `note` says. Never launch a second time to recover.

Never end a turn after only a mid-run read: that leaves the user with no result and no notice.

### Times

Always use the user's local time with its zone label, exactly as the script formats it
(`03 Dec, 17:27:46 CET`), or a relative phrase ("in ~55s", "12s ago"). Never a bare local clock
without the zone — `17:17` read as an hour away when it meant 55 seconds.
