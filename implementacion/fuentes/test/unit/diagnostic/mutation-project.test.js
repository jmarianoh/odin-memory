import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Runner } from '../../../src/diagnostic/index.js';
import { createSession, enrollProject } from '../../../src/store/index.js';
import { listPendingProjectMutations, validateSyncMutationPayload } from '../../../src/store/diagnostic.js';
import { repairSyncMutationRequiredFields } from '../../../src/store/journal-repair.js';
import { openTempStore } from '../store/helpers.js';

const CHECK = 'sync_mutation_required_fields';
const PAYLOAD = '{"id":"manual-save","project":"demo","directory":"/synthetic","started_at":"2026-01-01 00:00:00","ownership_mode":""}';

function seedPending(store, project, payload = PAYLOAD) {
  store.db.run(
    "INSERT INTO sync_mutations (target_key, entity, entity_key, op, payload, source, project, occurred_at) VALUES ('cloud', 'session', 'manual-save', 'upsert', ?, 'local', ?, '2026-01-01 00:00:00')",
    payload, project,
  );
}

const check = (store, project = '') => new Runner().runOne({ store, project }, CHECK);

for (const [project, cloud, invalid] of [['', true, true], [' ', true, true], [' demo ', true, true], ['', false, false], ['demo', true, false]]) {
  test(`una mutación completa con proyecto ${JSON.stringify(project)} (nube=${cloud}) ${invalid ? 'bloquea y se pone en cuarentena' : 'no bloquea'}`, (t) => {
    const store = openTempStore(t);
    if (cloud) enrollProject(store, 'demo');
    store.db.exec('DELETE FROM sync_mutations');
    seedPending(store, project);

    const report = check(store);
    if (!invalid) {
      assert.equal(report.status, 'ok', JSON.stringify(report));
    } else {
      assert.equal(report.status, 'blocked');
      assert.equal(report.checks[0].findings.length, 1);
      assert.equal(report.checks[0].findings[0].reason_code, 'sync_mutation_project_invalid');
      assert.equal(report.checks[0].findings[0].message, 'Pending cloud mutation has an empty or padded project column.');
    }
    const rows = listPendingProjectMutations(store, '');
    assert.deepEqual(rows.map((r) => [r.disposition, r.payload, r.project]), [['pending', PAYLOAD, project]], 'el diagnóstico no escribe');
    if (!invalid) return;

    const dry = repairSyncMutationRequiredFields(store, '', 'dry_run');
    assert.equal(dry.quarantine.actions.length, 1);
    assert.equal(listPendingProjectMutations(store, '')[0].disposition, 'pending');
    const applied = repairSyncMutationRequiredFields(store, '', 'apply');
    assert.equal(applied.quarantine.actions.length, 1);
    const [row] = listPendingProjectMutations(store, '');
    assert.equal(row.disposition, 'quarantined');
    assert.equal(row.payload, PAYLOAD);
    assert.equal(row.acked_at, null);
    assert.notEqual(row.disposition_evidence, '');
    assert.notEqual(row.disposition_at, null);
    assert.equal(repairSyncMutationRequiredFields(store, '', 'apply').quarantine.actions.length, 0, 'idempotente');
  });
}

test('una sesión local completa restaura el proyecto vacío de su alta pendiente', (t) => {
  const store = openTempStore(t);
  createSession(store, 'manual-save', 'demo', '/synthetic');
  enrollProject(store, 'demo');
  store.db.exec('DELETE FROM sync_mutations');
  seedPending(store, '');

  const dry = repairSyncMutationRequiredFields(store, '', 'dry_run');
  assert.deepEqual(dry.project_repairs.map((a) => ({ ...a })), [{ seq: listPendingProjectMutations(store, '')[0].seq, project: 'demo', entity_key: 'manual-save' }]);
  assert.equal(listPendingProjectMutations(store, '')[0].project, '', 'el ensayo no escribe');

  repairSyncMutationRequiredFields(store, '', 'apply');
  const [row] = listPendingProjectMutations(store, '');
  assert.deepEqual([row.project, row.payload, row.disposition, row.acked_at], ['demo', PAYLOAD, 'pending', null]);
  assert.equal(repairSyncMutationRequiredFields(store, '', 'apply').project_repairs.length, 0);
});

test('sin proyectos inscritos no hay restauración de proyecto', (t) => {
  const store = openTempStore(t);
  createSession(store, 'manual-save', 'demo', '/synthetic');
  store.db.exec('DELETE FROM sync_mutations');
  seedPending(store, '');
  assert.deepEqual(repairSyncMutationRequiredFields(store, '', 'dry_run').project_repairs, []);
});

test('con alcance, un dueño con espacios se informa con el motivo de la carga y una pista sin alcance', (t) => {
  for (const payload of ['{"id":"manual-save","project":"demo","directory":"/synthetic","ownership_mode":""}', '{}']) {
    const store = openTempStore(t);
    enrollProject(store, 'demo');
    store.db.exec('DELETE FROM sync_mutations');
    seedPending(store, ' demo ', payload);
    const report = check(store, 'demo');
    const want = { ...validateSyncMutationPayload('session', 'upsert', payload, 'manual-save') };
    if (!want.reason_code) want.reason_code = 'sync_mutation_project_invalid';
    assert.equal(report.status, 'blocked');
    assert.equal(report.checks[0].findings.length, 1);
    const [found] = report.checks[0].findings;
    assert.equal(found.reason_code, want.reason_code);
    if (want.message) assert.equal(found.message, want.message);
    assert.match(found.safe_next_step, /odin doctor repair --check sync_mutation_required_fields --dry-run/);
    assert.doesNotMatch(found.safe_next_step, /--project/);
  }
});
