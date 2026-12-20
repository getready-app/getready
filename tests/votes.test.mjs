// Votes du groupe (js/votes.js) : saisie, totaux, un bulletin par personne, égalité jamais tranchée à la place du groupe.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { ballotId, castBallot, cleanVoteDraft, closeVote, removeBallot, voteResults, waitingVotes } from '../js/votes.js';

const vote = { id: 'v1', question: 'Dîner du samedi', options: [{ id: 'a', texte: 'Crêperie' }, { id: 'b', texte: 'Fruits de mer' }, { id: 'c', texte: 'Pique-nique' }], at: '2027-01-01T10:00:00.000Z' };

test('saisie : question et au moins deux choix différents, espaces nettoyés', () => {
    assert.deepEqual(cleanVoteDraft({ question: '  Dîner   du samedi ', options: [' Crêperie', '', 'Fruits  de mer '] }), { question: 'Dîner du samedi', options: ['Crêperie', 'Fruits de mer'] });
    assert.equal(cleanVoteDraft({ question: ' ', options: ['a', 'b'] }).field, 'question');
    assert.equal(cleanVoteDraft({ question: 'Q', options: ['Crêperie', ''] }).error, 'Indique au moins deux choix.');
    assert.equal(cleanVoteDraft({ question: 'Q', options: ['Crêperie', 'crêperie'] }).error, 'Deux choix sont identiques.');
    assert.equal(cleanVoteDraft({ question: 'Q', options: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }).error, '6 choix au plus.');
    assert.match(cleanVoteDraft({ question: 'Q'.repeat(121), options: ['a', 'b'] }).error, /trop longue/);
});

test('un bulletin par personne : changer d’avis remplace le sien, jamais celui d’un autre', () => {
    let ballots = castBallot([], vote, 'lea', 'a');
    ballots = castBallot(ballots, vote, 'yanis', 'b');
    ballots = castBallot(ballots, vote, 'lea', 'b');
    assert.deepEqual(ballots, [{ id: 'v1:lea', vote: 'v1', voter: 'lea', option: 'b' }, { id: 'v1:yanis', vote: 'v1', voter: 'yanis', option: 'b' }]);
    assert.equal(ballotId('v1', 'lea'), 'v1:lea');
    assert.deepEqual(removeBallot(ballots, vote, 'lea').map(ballot => ballot.voter), ['yanis']);
    assert.equal(castBallot(ballots, vote, '', 'a'), ballots, 'sans compte : rien');
    assert.equal(castBallot(ballots, vote, 'lea', 'zzz'), ballots, 'choix inconnu : rien');
    assert.equal(castBallot(ballots, { ...vote, closed: { option: 'b' } }, 'nora', 'a').length, 2, 'vote terminé : rien');
});

test('totaux, part, mon choix ; bulletins d’un autre vote ou d’un choix retiré ignorés', () => {
    const ballots = [
        { id: 'v1:lea', vote: 'v1', voter: 'lea', option: 'a' }, { id: 'v1:yanis', vote: 'v1', voter: 'yanis', option: 'b' }, { id: 'v1:nora', vote: 'v1', voter: 'nora', option: 'b' },
        { id: 'v2:lea', vote: 'v2', voter: 'lea', option: 'a' }, { id: 'v1:jules', vote: 'v1', voter: 'jules', option: 'retiré' }
    ];
    const result = voteResults(vote, ballots, 'lea');
    assert.equal(result.total, 3);
    assert.equal(result.mine, 'a');
    assert.deepEqual(result.rows.map(row => [row.texte, row.count, row.percent, row.isMine]), [['Crêperie', 1, 33, true], ['Fruits de mer', 2, 67, false], ['Pique-nique', 0, 0, false]]);
    assert.deepEqual(result.leaders, ['b']);
    assert.equal(result.winner, null);
});

test('terminer : le choix en tête est gardé ; égalité ou aucun bulletin : on ne tranche pas', () => {
    assert.deepEqual(closeVote(vote, [], 'T').error, 'Personne n’a encore voté.');
    const tie = [{ id: 'v1:lea', vote: 'v1', voter: 'lea', option: 'a' }, { id: 'v1:yanis', vote: 'v1', voter: 'yanis', option: 'b' }];
    assert.equal(closeVote(vote, tie, 'T').error, 'Égalité entre « Crêperie » et « Fruits de mer ». Attends un autre vote avant de terminer.');
    const done = closeVote(vote, [...tie, { id: 'v1:nora', vote: 'v1', voter: 'nora', option: 'b' }], '2027-01-02T08:00:00.000Z').vote;
    assert.deepEqual(done.closed, { option: 'b', at: '2027-01-02T08:00:00.000Z' });
    assert.equal(voteResults(done, tie).winner, 'b');
});

test('rappel : votes ouverts sans ma réponse', () => {
    const other = { ...vote, id: 'v2' };
    const closed = { ...vote, id: 'v3', closed: { option: 'a' } };
    const ballots = [{ id: 'v1:lea', vote: 'v1', voter: 'lea', option: 'a' }];
    assert.equal(waitingVotes([vote, other, closed], ballots, 'lea'), 1);
    assert.equal(waitingVotes([vote, other], ballots, ''), 0);
});

test('deux personnes votent en même temps : les deux bulletins sont gardés, sans question (fusion du séjour)', async () => {
    const source = await readFile(new URL('../js/firebase-sync.js', import.meta.url), 'utf8');
    assert.match(source, /const TRIP_LISTS = \[[^\]]*'votes', 'voteBallots'[^\]]*\]/);
    const start = source.indexOf('// ---------- Réunir deux versions d\'un séjour (C1) ----------');
    const end = source.indexOf('\nfunction isUntouchedLocalTrip(', start);
    const merge = vm.runInNewContext(`${source.slice(start, end)}\nmergeTripVersions`, {});
    const base = { tripTitle: 'Bretagne', votes: [vote], voteBallots: [] };
    const lea = { ...base, voteBallots: castBallot([], vote, 'lea', 'a') };
    const yanis = { ...base, voteBallots: castBallot([], vote, 'yanis', 'b') };
    const merged = merge(base, lea, yanis);
    assert.ok(merged, 'réunies sans conflit');
    assert.deepEqual(voteResults(vote, merged.voteBallots).rows.map(row => row.count), [1, 1, 0]);
});
