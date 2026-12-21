// firestore.indexes.json : le réglage d'index en place dans Firebase (lu le 21/12/2026), déclaré dans firebase.json.
// Sans lui, la recherche de tous les séjours d'un compte (collectionGroup « members », uid ==) ne marcherait plus.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const lire = async name => JSON.parse(await readFile(new URL(`../${name}`, import.meta.url), 'utf8'));

test('index déclaré dans firebase.json, à côté des règles', async () => {
    const config = await lire('firebase.json');
    assert.deepEqual(config.firestore, { rules: 'firestore.rules', indexes: 'firestore.indexes.json' });
});

test('membres retrouvés par compte dans tous les séjours : index « groupe de collections » sur uid', async () => {
    const { indexes, fieldOverrides } = await lire('firestore.indexes.json');
    assert.deepEqual(indexes, []);
    const uid = fieldOverrides.find(item => item.collectionGroup === 'members' && item.fieldPath === 'uid');
    assert.ok(uid?.indexes.some(index => index.order === 'ASCENDING' && index.queryScope === 'COLLECTION_GROUP'));
    const sync = await readFile(new URL('../js/firebase-sync.js', import.meta.url), 'utf8');
    assert.match(sync, /firestoreSdk\.collectionGroup\(db, 'members'\),\n\s+firestoreSdk\.where\('uid', '==', user\.uid\)/);
});
