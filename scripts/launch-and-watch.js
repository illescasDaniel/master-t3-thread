// scripts/launch-and-watch.js
// Deterministic launch-and-report handshake for a T3 Code master thread.
//
// Fill JOB, paste this whole file into ONE `execute` call. There is no other step
// and no judgement call:
//
//   launch -> wait up to WAIT_MS -> return the finished answer, or arm exactly one
//   1-minute watcher for the thread.
//
// Result:
//   mode "done"     -> `answer` holds the thread's reply. Report it now.
//   mode "watching" -> end the turn with the link; the first check is `nextCheckAt`.
//   mode "failed"   -> say what `note` says; never launch a second time.
//
// Every time this file prints is the user's local time with its zone label.

const JOB = {
  projectId: null, // registered project id, or null with scratch: true
  scratch: false,
  title: 'Untitled thread',
  message: 'Hello',
  runtimeMode: 'full-access', // full-access unless the user asks otherwise
  interactionMode: 'default',
  generateTitle: false,
};

const WAIT_MS = 90_000; // never block this session longer than this
const WATCH_EVERY = '1 minute';

// --- watcher body -------------------------------------------------------
// This exact code becomes the automation. Keep it self-contained: it runs
// later, without this file or this conversation.
const WATCHER_CODE = String.raw`const { state, runs, args } = input;
const threadId = args.threadId;
const prev = state ?? { status: null, pending: 0, runId: null };

// The Code Mode sandbox has no Intl global, but toLocaleString takes options.
// Output looks like: 03 Dec, 17:26:56 CET (local zone, labelled).
const fmt = (iso) => {
  if (!iso) return 'unknown time';
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: 'short',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false, timeZoneName: 'short',
  });
};

let r;
try {
  r = await tools.t3.t3_thread_read({ threadId, limit: 1 });
} catch (e) {
  const msg = e && e.message ? e.message : String(e);
  return {
    done: true,
    send: {
      prompt: '[thread-watcher] Could not read thread ' + threadId + ' (' + (args.title || '') + '): ' + msg +
        '. Tell the user in one line that the watcher broke and the thread needs a manual check.',
    },
  };
}

const t = r.thread;
const status = t.status;
const pending = t.pendingRequestCount || 0;
const nextState = { status: status, pending: pending, runId: t.latestRunId };
const title = t.title || args.title || threadId;
const link = t.link || args.link || '';
const busy = ['preparing', 'queued', 'starting', 'running', 'waiting'].indexOf(status) !== -1;

if (!busy) {
  const run = (t.recentRuns && t.recentRuns[0]) || null;
  const settledAt = fmt(run && run.completedAt);
  return {
    done: true,
    state: nextState,
    send: {
      prompt: '[thread-watcher] "' + title + '" (' + threadId + ') settled at ' + settledAt + ' with status ' + status +
        '. Read it with t3_thread_read (view "messages"), then reply to the user with exactly one line: ' +
        'DONE: ... | NEEDS: ... | NEXT: ...' + (link ? ' Link: ' + link + '.' : '') +
        ' Do not paste the full answer unless the user asks.',
    },
  };
}

if (pending > 0 && (runs === 0 || pending > prev.pending)) {
  return {
    state: nextState,
    send: {
      prompt: '[thread-watcher] "' + title + '" (' + threadId + ') is waiting on the user at ' + fmt(new Date().toISOString()) +
        ': ' + pending + ' pending request(s), status=' + status +
        '. Call t3_pending_request with action "list" then "read", then reply to the user with exactly one line: ' +
        'DONE: ... | NEEDS: ... | NEXT: ...' + (link ? ' Link: ' + link + '.' : ''),
    },
  };
}

return { state: nextState };`;

// --- helpers ------------------------------------------------------------
const fmt = (iso) => {
  if (!iso) return 'unknown time';
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: 'short',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false, timeZoneName: 'short',
  });
};

const took = (ms) => (ms < 1000 ? `${ms}ms` : `${Math.round(ms / 1000)}s`);
const BUSY = ['preparing', 'queued', 'starting', 'running', 'waiting'];

// --- 1. validate --------------------------------------------------------
if (!JOB.projectId && !JOB.scratch) {
  return {
    mode: 'failed',
    note: 'Set JOB.projectId to a registered project id, or JOB.scratch = true.',
    at: fmt(new Date().toISOString()),
  };
}

// --- 2. launch ----------------------------------------------------------
const startedAt = Date.now();
let launched;
try {
  launched = await tools.t3.t3_thread_launch({
    projectId: JOB.projectId || undefined,
    scratch: JOB.projectId ? undefined : JOB.scratch,
    title: JOB.title,
    message: JOB.message,
    runtimeMode: JOB.runtimeMode,
    interactionMode: JOB.interactionMode,
    generateTitle: JOB.generateTitle,
  });
} catch (e) {
  return {
    mode: 'failed',
    note: 'Launch failed: ' + (e && e.message ? e.message : String(e)),
    at: fmt(new Date().toISOString()),
  };
}

const threadId = launched.threadId;
const link = launched.link || '';
const base = { threadId, link, title: JOB.title, projectId: launched.projectId };

// --- 3. wait for the first run, bounded ---------------------------------
let waited;
try {
  waited = await tools.t3.t3_thread_wait({
    threadId,
    runId: launched.runId || undefined,
    timeoutMs: WAIT_MS,
  });
} catch (e) {
  waited = { status: launched.status, timedOut: true, error: e && e.message ? e.message : String(e) };
}

const settled = !waited.timedOut && BUSY.indexOf(waited.status) === -1;

// --- 4a. settled: return the answer -------------------------------------
if (settled) {
  let answer = '';
  try {
    const read = await tools.t3.t3_thread_read({ threadId, view: 'messages', limit: 5, maxCharsPerItem: 20000 });
    const replies = read.items.filter((i) => i.type === 'assistant_message' && i.text);
    answer = replies.length ? replies[replies.length - 1].text : '';
  } catch {
    // The run settled; a missing read is reported below, not fatal.
  }
  return {
    ...base,
    mode: 'done',
    status: waited.status,
    took: took(Date.now() - startedAt),
    at: fmt(new Date().toISOString()),
    answer,
  };
}

// --- 4b. still running: arm exactly one watcher -------------------------
try {
  const list = await tools.automation.list();
  const existing = list.automations.find(
    (a) => a.status === 'active' && a.action && a.action.args && a.action.args.threadId === threadId,
  );
  if (existing) {
    return {
      ...base,
      mode: 'watching',
      status: waited.status || launched.status,
      watcherId: existing.id,
      nextCheckAt: fmt(existing.nextDueAt),
      note: 'Reused an existing watcher.',
    };
  }

  const created = await tools.automation.create({
    name: 'Watch: ' + JOB.title,
    trigger: { type: 'every', every: WATCH_EVERY },
    action: { type: 'code', code: WATCHER_CODE, args: { threadId, title: JOB.title, link } },
  });

  return {
    ...base,
    mode: 'watching',
    status: waited.status || launched.status,
    watcherId: created.id,
    nextCheckAt: fmt(created.nextDueAt),
  };
} catch (e) {
  return {
    ...base,
    mode: 'failed',
    status: waited.status || launched.status,
    note:
      'The thread is running, but the watcher could not be armed: ' +
      (e && e.message ? e.message : String(e)) +
      '. Tell the user the thread will not report back on its own and to ping you.',
  };
}
