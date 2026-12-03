<img src="assets/icon.svg" width="64" height="64" alt="master-t3-thread icon">

# master-t3-thread

One T3 Code thread to run the others. This repo turns a single session into a
**master thread**: the agent in this conversation can launch, steer, wait on and
read worker threads across all of your projects — one place to direct the work
instead of juggling a dozen tabs.

<img src="assets/workflow.svg" alt="You talk to the master thread in this repo, which reaches worker threads through the T3 Code MCP server">

## How it works

T3 Code gives every thread it runs its own built-in MCP tools (`mcp__t3-code__*`): projects,
threads, worktrees, pull requests, preview/browser, devices and delegated tasks. The master thread
uses the thread tools to hand work to other threads and collect their answers, while their runs stay
in their own conversations.

This repo holds no MCP configuration. Nothing needs to be set up: open the repo in T3 Code and
start a thread there.

## Quick start

1. Install T3 Code and keep it running. No `t3` CLI is needed: the thread tools
   are built into T3 Code.
2. Clone this repo and open it in T3 Code; start a thread there. That thread is
   the master. `git clone https://github.com/illescasDaniel/master-t3-thread.git`
3. Ask the master thread to list the open threads and delegate.

## Driving other threads

- `t3_thread_list` / `t3_thread_search` — find threads.
- `t3_thread_launch` — start a new top-level thread for independent work.
- `t3_thread_send` — start a turn in an idle thread, steer a running one, or
  queue a message (`mode: auto | queue | steer | restart`).
- `t3_thread_wait` — block until that run finishes (use a timeout of about 90s).
- `t3_thread_read` — pull the reply, tool calls, and any pending
  approval/question out of the thread (`t3_pending_request` answers those).

Replies stay in the target thread; they are not pushed into the master's
conversation, so read them back with `t3_thread_read`. A target cannot run with
broader permissions than the calling session, and an idle thread must be started
before it can answer. The step-by-step launch and report procedure is in
[AGENTS.md](AGENTS.md).

## Notes and limits

- These tools work in threads run by T3 Code. A plain terminal `claude` session
  outside T3 Code does not get them.
- Only the Claude provider has been tested end to end (launch, wait and read
  returned a reply). The other providers (Codex, OpenCode) are expected to get
  the same tools but are not verified here.
- Everything runs on your machine; the repo stores no credentials and no
  endpoints.
- Open threads you want to control with the same T3 Code instance the master is
  connected to.

Created in [T3 Code](https://t3.codes).
