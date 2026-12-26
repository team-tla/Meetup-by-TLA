import {
  generateDeviceKeys,
  encryptMessage,
  decryptMessage,
  computeSafetyNumber,
  encryptBackup,
  decryptBackup,
  runCryptoSelfTests,
} from './e2ee';

async function main() {
  const results = await runCryptoSelfTests();
  let failed = 0;
  for (const r of results) {
    console.log(`${r.passed ? 'PASS' : 'FAIL'} [${r.durationMs}ms] ${r.name} — ${r.detail}`);
    if (!r.passed) failed++;
  }

  // Additional explicit assertion for per-message media isolation & cross-conversation AAD
  const alice = await generateDeviceKeys('a');
  const bob = await generateDeviceKeys('b');
  const env = await encryptMessage('cross-room test', alice, bob.identityPublicJwk, 'room-1', 0);
  let blocked = false;
  try {
    await decryptMessage(env, bob, alice.identityPublicJwk, 'room-2');
  } catch {
    blocked = true;
  }
  if (!blocked) {
    console.error('FAIL Cross-conversation replay was not blocked');
    failed++;
  } else {
    console.log('PASS Cross-conversation AAD replay protection verified');
  }

  const sn1 = await computeSafetyNumber(alice.identityPublicJwk, bob.identityPublicJwk);
  const sn2 = await computeSafetyNumber(bob.identityPublicJwk, alice.identityPublicJwk);
  if (sn1.digits !== sn2.digits || sn1.groups.length !== 12) {
    console.error('FAIL Safety number format invalid');
    failed++;
  } else {
    console.log('PASS 60-digit symmetric safety number verified');
  }

  const backup = await encryptBackup({ ok: true }, 'passphrase-123');
  const restored = await decryptBackup<{ ok: boolean }>(backup, 'passphrase-123');
  if (!restored.ok) {
    console.error('FAIL Backup decryption failed');
    failed++;
  } else {
    console.log('PASS Encrypted backup verified');
  }

  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
