#!/usr/bin/env node
/**
 * Restart-safe, single-writer progress recorder for the Vale of Eldermere RPG.
 * Orchestrator ONLY. Workers report via their own git branches / PRs.
 *
 * Usage:
 *  node scripts/agents/checkpoint.mjs status
 *  node scripts/agents/checkpoint.mjs recover
 *  node scripts/agents/checkpoint.mjs self-test
 *  node scripts/agents/checkpoint.mjs record --task P0-01 --status in_progress \
 *    --agent hydrogen --note "Checking main" --next "Audit current CI"
 */
import { randomUUID } from 'node:crypto';
import { open, readFile, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const progressDir = path.join(root, 'docs/production/progress');
const journalPath = path.join(progressDir, 'JOURNAL.jsonl');
const statusPath = path.join(progressDir, 'STATUS.json');
const VALID_STATES = new Set(['planned', 'in_progress', 'blocked', 'failed', 'done', 'verified']);
const VALID_KEYS = new Set([
  'task', 'status', 'agent', 'note', 'next', 'commit', 'evidence', 'tests', 'branch',
]);
const TASK_ID = /^P[0-6]-[0-9]{2}$/;

function baseState() {
  return {
    schema_version: 1,
    project: 'Vale of Eldermere — playable RPG vertical slice',
    status: 'planning',
    phase: 'P0',
    current_task: 'P0-01',
    plan_branch: 'docs/hydrogen-rpg-playable-roadmap-20261129',
    execution_branch: null,
    last_commit: null,
    last_verified_commit: null,
    updated_at: null,
    next_action: 'Após merge do plano, iniciar P0-01 e registrar branch/SHA.',
    tasks: {},
    note: 'Plano documentado, nenhuma tarefa futura foi executada.',
  };
}

/** The journal is authoritative; STATUS.json is a recoverable cache. */
export function replayEvents(events) {
  const state = baseState();
  for (const event of events) {
    if (event.schema !== 1 || typeof event.task !== 'string' ||
        !VALID_STATES.has(event.status)) {
      throw new Error('Invalid checkpoint schema/state in JOURNAL.jsonl');
    }
    state.updated_at = event.ts ?? state.updated_at;
    state.note = event.note ?? state.note;
    if (event.next) state.next_action = event.next;
    if (event.branch) state.execution_branch = event.branch;

    if (event.task === 'PLAN') {
      state.status = 'planning';
      continue;
    }
    if (!TASK_ID.test(event.task)) {
      throw new Error('Invalid task ID in journal: ' + event.task);
    }

    state.phase = event.task.split('-')[0];
    state.status = event.status;
    state.current_task =
      (event.status === 'done' || event.status === 'verified') && TASK_ID.test(event.next ?? '')
        ? event.next
        : event.task;
    state.tasks[event.task] = {
      status: event.status,
      agent: event.agent ?? 'unknown',
      last_event: event.ts,
      note: event.note ?? '',
      commit: event.commit ?? state.tasks[event.task]?.commit ?? null,
      evidence: event.evidence ?? state.tasks[event.task]?.evidence ?? null,
      tests: event.tests ?? state.tasks[event.task]?.tests ?? null,
      branch: event.branch ?? state.tasks[event.task]?.branch ?? null,
    };
    if (event.commit) state.last_commit = event.commit;
    if (event.commit && event.status === 'verified') {
      state.last_verified_commit = event.commit;
    }
  }
  return state;
}

async function readEvents() {
  const raw = await readFile(journalPath, 'utf8');
  const lines = raw.split('\n');
  const hasTrailingNewline = raw.endsWith('\n');
  const events = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    try {
      events.push(JSON.parse(line));
    } catch (error) {
      // A crash during the very last append can leave a partial final record.
      // Never overwrite the source log; recover a snapshot through the last
      // valid event and require a manual review before recording new events.
      if (i === lines.length - 1 && !hasTrailingNewline) {
        console.warn('WARNING: incomplete final journal record; inspect and repair before next write.');
        break;
      }
      throw new Error('Malformed journal line ' + (i + 1) + ': ' + String(error));
    }
  }
  return events;
}

async function atomicStatus(state) {
  const tempPath = statusPath + '.tmp.' + process.pid + '.' + randomUUID();
  const handle = await open(tempPath, 'wx');
  try {
    await handle.writeFile(JSON.stringify(state, null, 2) + '\n', 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
  try {
    await rename(tempPath, statusPath);
  } finally {
    await rm(tempPath, { force: true });
  }
}

async function recover() {
  const events = await readEvents();
  const state = replayEvents(events);
  await atomicStatus(state);
  return state;
}

function parseOptions(args) {
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i];
    const value = args[i + 1];
    if (!flag?.startsWith('--') || !value || value.startsWith('--')) {
      throw new Error('Expected --key "value" pairs. Got: ' + String(flag));
    }
    const key = flag.slice(2);
    if (!VALID_KEYS.has(key) || key in options) {
      throw new Error('Unknown or duplicate flag: ' + flag);
    }
    if (value.length > 4000) throw new Error('Checkpoint field too large: ' + key);
    options[key] = value;
  }
  return options;
}

function validateRecord(options) {
  if (!TASK_ID.test(options.task ?? '') && options.task !== 'PLAN') {
    throw new Error('Expected task ID P0-01..P6-99 or PLAN.');
  }
  if (!VALID_STATES.has(options.status)) throw new Error('Invalid status');
  if (!options.agent?.trim() || !options.note?.trim()) {
    throw new Error('--agent and --note are required');
  }
  if (options.task === 'PLAN' && options.status !== 'planned') {
    throw new Error('PLAN events must use status planned');
  }
  if ((options.status === 'done' || options.status === 'verified') &&
      (!options.commit || !options.evidence)) {
    throw new Error('done/verified requires --commit SHA and --evidence');
  }
  if (options.commit && !/^[0-9a-fA-F]{7,40}$/.test(options.commit)) {
    throw new Error('--commit must contain a real abbreviated/full hex commit SHA');
  }
  // Heuristic guard; developers remain responsible for removing sensitive data.
  if (/-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----|github_pat_|ghp_[A-Za-z0-9]{20}|sk-[A-Za-z0-9]{20}/i
    .test(JSON.stringify(options))) {
    throw new Error('Potential secret detected in checkpoint; remove credentials');
  }
}

async function appendRecord(options) {
  // Refuse to write to a damaged journal until the lead has reviewed it.
  const before = await readFile(journalPath, 'utf8');
  if (before.length > 0 && !before.endsWith('\n')) {
    throw new Error('Journal ends with an incomplete record. Back it up and repair manually.');
  }
  const event = {
    schema: 1,
    ts: new Date().toISOString(),
    task: options.task,
    status: options.status,
    agent: options.agent,
    note: options.note,
    ...(options.next ? { next: options.next } : {}),
    ...(options.commit ? { commit: options.commit } : {}),
    ...(options.evidence ? { evidence: options.evidence } : {}),
    ...(options.tests ? { tests: options.tests } : {}),
    ...(options.branch ? { branch: options.branch } : {}),
  };
  const handle = await open(journalPath, 'a');
  try {
    await handle.writeFile(JSON.stringify(event) + '\n', 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
  return recover();
}

function selfTest() {
  const seed = { schema: 1, task: 'PLAN', status: 'planned', agent: 'lead', note: 'Plan' };
  const inProgress = {
    schema: 1, task: 'P0-01', status: 'in_progress', agent: 'hydrogen',
    note: 'Start audit', next: 'Continue P0-01',
  };
  const finished = {
    schema: 1, task: 'P0-01', status: 'verified', agent: 'qa',
    note: 'Reviewed', commit: 'abc1234', evidence: 'CI URL',
    next: 'P0-02',
  };
  const state = replayEvents([seed, inProgress, finished]);
  assert.equal(state.current_task, 'P0-02');
  assert.equal(state.tasks['P0-01'].status, 'verified');
  assert.equal(state.last_verified_commit, 'abc1234');
  assert.equal(state.phase, 'P0');
  assert.throws(() => validateRecord({ task: 'P1-02', status: 'done',
    agent: 'test', note: 'x' }), /requires/);
  console.log('Checkpoint self-test: OK (replay, recovery state, evidence enforcement)');
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === 'record') {
    const options = parseOptions(args);
    validateRecord(options);
    const state = await appendRecord(options);
    console.log('Checkpoint saved:', options.task, options.status, state.updated_at);
    console.log('NEXT:', state.next_action);
    console.log('Remember to git add/commit/push progress files to the remote.');
  } else if (command === 'recover') {
    const state = await recover();
    console.log('STATUS.json rebuilt from journal:', JSON.stringify({
      phase: state.phase, current_task: state.current_task, next_action: state.next_action,
    }));
  } else if (command === 'status') {
    const state = JSON.parse(await readFile(statusPath, 'utf8'));
    console.log(JSON.stringify(state, null, 2));
  } else if (command === 'self-test') {
    selfTest();
  } else {
    console.log('Usage: node scripts/agents/checkpoint.mjs [status|recover|self-test|record --task P0-01 --status in_progress --agent hydrogen --note "..." --next "..."]');
    if (command && command !== '--help') process.exitCode = 1;
  }
} catch (error) {
  console.error('Checkpoint error:', error.message);
  process.exitCode = 1;
}
