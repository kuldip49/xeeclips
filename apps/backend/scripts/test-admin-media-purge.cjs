const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Client } = require('minio');
const { StorageService } = require('../dist/modules/storage/storage.service');
const { AdminMediaService } = require('../dist/modules/videos/admin-media.service');
const { requestIdentity } = require('../dist/modules/auth/request-context');

async function testVersionedStorage() {
  const port = Number(process.env.ADMIN_PURGE_TEST_PORT);
  assert.ok(Number.isInteger(port) && port > 9000 && port <= 65535, 'Use a disposable MinIO instance on a non-default port.');
  const accessKey = 'admin-purge-test';
  const secretKey = 'admin-purge-test-isolated-only';
  Object.assign(process.env, {
    MINIO_ENDPOINT: '127.0.0.1', MINIO_PORT: String(port), MINIO_USE_SSL: 'false',
    MINIO_ROOT_USER: accessKey, MINIO_ROOT_PASSWORD: secretKey
  });
  const client = new Client({ endPoint: '127.0.0.1', port, useSSL: false, accessKey, secretKey });
  const storage = new StorageService();
  const bucket = 'admin-purge-test-' + randomUUID();
  const key = 'videos/example.mp4';
  const neighbor = key + '.separate.mp4';
  const countVersions = async () => {
    let count = 0;
    for await (const item of client.listObjects(bucket, key, true, { IncludeVersion: true })) {
      if (item.name === key) count++;
    }
    return count;
  };
  await client.makeBucket(bucket);
  await client.putObject(bucket, key, Buffer.from('unversioned'));
  assert.equal(await countVersions(), 1);
  await storage.purgeObject(bucket, key);
  assert.equal(await countVersions(), 0);
  await client.putObject(bucket, key, Buffer.from('legacy null version'));
  await client.setBucketVersioning(bucket, { Status: 'Enabled' });
  await client.putObject(bucket, key, Buffer.from('first version'));
  await client.putObject(bucket, key, Buffer.from('second version'));
  await client.putObject(bucket, neighbor, Buffer.from('unrelated'));
  await client.removeObject(bucket, key);
  assert.equal(await countVersions(), 4);
  await storage.purgeObject(bucket, key);
  assert.equal(await countVersions(), 0);
  await assert.rejects(client.statObject(bucket, key), { code: 'NotFound' });
  assert.equal((await client.statObject(bucket, neighbor)).size, 9);
  await storage.purgeObject(bucket, key); // A retry after all versions are gone is harmless.
}

async function testStorageFailureIsRetryable() {
  const prisma = {
    referenceAsset: {
      findFirst: async () => ({ id: 'reference-example', status: 'READY', bucket: 'fixture', objectKey: 'example.mp4' }),
      delete: async () => { removed = true; }
    },
    auditLog: { create: async () => {} }
  };
  let removed = false;
  let storageFailed = true;
  const service = new AdminMediaService(prisma, {
    purgeObject: async () => { if (storageFailed) throw Error('fixture failure'); }
  }, null);
  const request = { items: [{ kind: 'REFERENCE', id: 'reference-example' }] };
  await requestIdentity.run({ userId: 'admin-fixture', admin: true, adminView: true }, async () => {
    assert.equal((await service.remove(request)).failed.length, 1);
    assert.equal(removed, false);
    storageFailed = false;
    assert.equal((await service.remove(request)).deleted.length, 1);
    assert.equal(removed, true);
  });
}

(async () => {
  await testVersionedStorage();
  await testStorageFailureIsRetryable();
  console.log('Verified exact-object purge for both versioned and unversioned storage, plus retryable failure.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
