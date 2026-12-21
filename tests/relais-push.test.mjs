// Notifications web du relais (flight-api/src/webpush.js) : chiffrement RFC 8291 et signature VAPID RFC 8292,
// vérifiés avec l'exemple officiel de la RFC 8291 (annexe A) et par un déchiffrement écrit à part avec node:crypto.
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, createHmac, createPublicKey, verify } from 'node:crypto';
import test from 'node:test';
import { encryptPush, fromBase64Url, isPushEndpoint, MAX_PLAINTEXT, sendPush, toBase64Url, vapidAuthorization } from '../flight-api/src/webpush.js';

// RFC 8291, annexe A.
const RFC = {
    plaintext: 'When I grow up, I want to be a watermelon',
    authSecret: 'BTBZMqHH6r4Tts7J_aSIgg',
    receiverPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
    receiverPrivate: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
    senderPublic: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
    senderPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
    salt: 'DGv6ra1nlYgDCS1FRnbzlw',
    ciphertext: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN'
};

// Déchiffrement côté navigateur, écrit à part avec node:crypto (et non WebCrypto) : ce que fait le téléphone.
function decrypt(body, receiverPrivate, authSecret) {
    const salt = body.subarray(0, 16);
    const idLength = body[20];
    const senderPublic = body.subarray(21, 21 + idLength);
    const ecdh = createECDH('prime256v1');
    ecdh.setPrivateKey(fromBase64Url(receiverPrivate));
    const receiverPublic = ecdh.getPublicKey();
    const shared = ecdh.computeSecret(senderPublic);
    const hmac = (key, data) => createHmac('sha256', key).update(data).digest();
    const prkKey = hmac(fromBase64Url(authSecret), shared);
    const ikm = hmac(prkKey, Buffer.concat([Buffer.from('WebPush: info\0'), receiverPublic, senderPublic, Buffer.from([1])]));
    const prk = hmac(salt, ikm);
    const cek = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0'), Buffer.from([1])])).subarray(0, 16);
    const nonce = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: nonce\0'), Buffer.from([1])])).subarray(0, 12);
    const sealed = body.subarray(21 + idLength);
    const decipher = createDecipheriv('aes-128-gcm', cek, nonce);
    decipher.setAuthTag(sealed.subarray(sealed.length - 16));
    const padded = Buffer.concat([decipher.update(sealed.subarray(0, sealed.length - 16)), decipher.final()]);
    assert.equal(padded.at(-1), 2, 'dernier bloc');
    return padded.subarray(0, -1).toString('utf8');
}

async function senderKeysFromRfc() {
    const raw = fromBase64Url(RFC.senderPublic);
    const coordinates = { kty: 'EC', crv: 'P-256', x: toBase64Url(raw.slice(1, 33)), y: toBase64Url(raw.slice(33)) };
    return {
        publicKey: await crypto.subtle.importKey('jwk', coordinates, { name: 'ECDH', namedCurve: 'P-256' }, true, []),
        privateKey: await crypto.subtle.importKey('jwk', { ...coordinates, d: RFC.senderPrivate }, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'])
    };
}

test('RFC 8291 : l’exemple officiel se déchiffre avec le déchiffrement indépendant', () => {
    assert.equal(decrypt(Buffer.from(fromBase64Url(RFC.ciphertext)), RFC.receiverPrivate, RFC.authSecret), RFC.plaintext);
});

test('RFC 8291 : avec les mêmes clés et le même sel, le relais produit exactement le message de l’exemple', async () => {
    const body = await encryptPush({ p256dh: RFC.receiverPublic, auth: RFC.authSecret }, new TextEncoder().encode(RFC.plaintext),
        { senderKeys: await senderKeysFromRfc(), salt: fromBase64Url(RFC.salt) });
    assert.equal(toBase64Url(body), RFC.ciphertext);
});

test('message ordinaire : clés et sel tirés au hasard, lisible par le seul appareil visé', async () => {
    const message = JSON.stringify({ title: 'Bretagne : départ demain', body: 'Plus que 3 préparatifs. 🌊' });
    const one = await encryptPush({ p256dh: RFC.receiverPublic, auth: RFC.authSecret }, new TextEncoder().encode(message));
    const two = await encryptPush({ p256dh: RFC.receiverPublic, auth: RFC.authSecret }, new TextEncoder().encode(message));
    assert.notEqual(toBase64Url(one), toBase64Url(two));
    assert.equal(decrypt(Buffer.from(one), RFC.receiverPrivate, RFC.authSecret), message);
    const other = createECDH('prime256v1');
    other.generateKeys();
    assert.throws(() => decrypt(Buffer.from(one), toBase64Url(other.getPrivateKey()), RFC.authSecret));
    await assert.rejects(encryptPush({ p256dh: RFC.receiverPublic, auth: RFC.authSecret }, new Uint8Array(MAX_PLAINTEXT + 1)), /trop long/);
    await assert.rejects(encryptPush({ p256dh: RFC.receiverPublic, auth: 'AAAA' }, new Uint8Array(1)), /16 octets/);
});

test('VAPID : jeton signé par la clé du relais, pour le seul service visé, 12 heures', async () => {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    const publicKey = toBase64Url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
    const now = Date.UTC(2027, 0, 1);
    const header = await vapidAuthorization('https://fcm.googleapis.com/fcm/send/abc', { publicKey, privateKey: jwk.d, subject: 'https://getready-app.github.io/getready/' }, now);
    const [, token, k] = header.match(/^vapid t=([^,]+), k=(.+)$/);
    assert.equal(k, publicKey);
    const [head, payload, signature] = token.split('.');
    assert.deepEqual(JSON.parse(Buffer.from(fromBase64Url(head)).toString()), { typ: 'JWT', alg: 'ES256' });
    assert.deepEqual(JSON.parse(Buffer.from(fromBase64Url(payload)).toString()), { aud: 'https://fcm.googleapis.com', exp: now / 1000 + 43200, sub: 'https://getready-app.github.io/getready/' });
    const key = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, format: 'jwk' });
    assert.ok(verify('sha256', Buffer.from(`${head}.${payload}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(fromBase64Url(signature))));
});

test('adresses d’envoi : seulement les services des navigateurs, en https', () => {
    for (const ok of ['https://fcm.googleapis.com/fcm/send/x', 'https://web.push.apple.com/QH', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-par02p.notify.windows.com/w/?token=x']) assert.ok(isPushEndpoint(ok), ok);
    for (const bad of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'https://evil.example/fcm.googleapis.com', 'https://fcm.googleapis.com.evil.example/x', 'https://127.0.0.1/x', '', null, `https://fcm.googleapis.com/${'x'.repeat(1000)}`]) {
        assert.ok(!isPushEndpoint(bad), String(bad));
    }
});

test('envoi : en-têtes du standard, message chiffré, adresse refusée sans appel', async () => {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
    const vapid = { publicKey: toBase64Url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))), privateKey: (await crypto.subtle.exportKey('jwk', pair.privateKey)).d, subject: 'https://getready-app.github.io/getready/' };
    const calls = [];
    const fetcher = async (url, options) => { calls.push({ url, options }); return new Response(null, { status: 201 }); };
    const subscription = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: RFC.receiverPublic, auth: RFC.authSecret } };
    assert.equal(await sendPush(subscription, { title: 'Départ demain' }, vapid, { fetcher }), 201);
    const { headers, body, method } = calls[0].options;
    assert.equal(method, 'POST');
    assert.equal(headers['Content-Encoding'], 'aes128gcm');
    assert.equal(headers.TTL, '43200');
    assert.match(headers.Authorization, /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/);
    assert.deepEqual(JSON.parse(decrypt(Buffer.from(body), RFC.receiverPrivate, RFC.authSecret)), { title: 'Départ demain' });
    await assert.rejects(sendPush({ ...subscription, endpoint: 'https://evil.example/x' }, {}, vapid, { fetcher }), /refusée/);
    assert.equal(calls.length, 1);
});
