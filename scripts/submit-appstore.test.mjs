import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { beforeEach, mock, test } from 'node:test';
import { submit, whatsNew } from './submit-appstore.mjs';

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const ENV = {
  WHATS_NEW: 'Notes',
  APPSTORE_SUBMIT_KEY_ID: 'KEY',
  APPSTORE_SUBMIT_ISSUER_ID: 'ISSUER',
  APPSTORE_SUBMIT_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' })
};
const LIVE = { id: 'live', versionString: '0.1.6', appVersionState: 'READY_FOR_DISTRIBUTION' };

const changelog = (...sections) =>
  ['# Changelog', ...sections.map(([version, body]) => `## [${version}] - 2027-01-01\n\n${body}`), ''].join('\n\n');

// App Store Connect with one app. Each entry of `builds` is one answer to "is
// the build processed?"; the last one repeats.
function fakeAppStore({ versions = [LIVE], submissions = [], builds = ['VALID'], outages = [], itemError } = {}) {
  const store = { versions: structuredClone(versions), submissions: structuredClone(submissions), whatsNew: {} };
  const resource = ({ id, ...attributes }) => ({ id, attributes });
  const answers = [...builds];

  const answer = (method, path, query, data) => {
    const id = path.split('/')[3];
    const version = store.versions.find((entry) => entry.id === id);
    const submission = store.submissions.find((entry) => entry.id === id);
    switch (`${method} ${path.replace(/^(\/v1\/\w+\/)[^/]+/, '$1:id')}`) {
      case 'GET /v1/apps':
        return [{ id: 'other', attributes: { bundleId: 'com.clipsa.app.other' } }, { id: 'app', attributes: { bundleId: 'com.clipsa.app' } }];
      case 'GET /v1/apps/:id/appStoreVersions':
        assert.equal(id, 'app');
        return store.versions.map(resource);
      case 'GET /v1/builds': {
        assert.equal(query.get('filter[version]'), '7');
        const processingState = answers.length > 1 ? answers.shift() : answers[0];
        return processingState ? [{ id: 'build-7', attributes: { processingState } }] : [];
      }
      case 'POST /v1/appStoreVersions':
        store.versions.push({ id: 'new', ...data.attributes, appVersionState: 'PREPARE_FOR_SUBMISSION', build: data.relationships.build.data.id });
        return resource(store.versions.at(-1));
      case 'PATCH /v1/appStoreVersions/:id':
        Object.assign(version, data.attributes, { build: data.relationships.build.data.id });
        return resource(version);
      case 'GET /v1/appStoreVersions/:id':
        return resource(version);
      case 'GET /v1/appStoreVersions/:id/appStoreVersionLocalizations':
        return [{ id: 'en-US' }, { id: 'uk' }];
      case 'PATCH /v1/appStoreVersionLocalizations/:id':
        store.whatsNew[id] = data.attributes.whatsNew;
        return {};
      case 'GET /v1/reviewSubmissions':
        return store.submissions.filter(({ state }) => query.get('filter[state]').split(',').includes(state)).map(resource);
      case 'POST /v1/reviewSubmissions':
        store.submissions.push({ id: 'submission', state: 'READY_FOR_REVIEW', items: [] });
        return resource(store.submissions.at(-1));
      case 'GET /v1/reviewSubmissions/:id/items':
        return submission.items.map((item) => ({ relationships: { appStoreVersion: { data: { id: item } } } }));
      case 'POST /v1/reviewSubmissionItems': {
        const { reviewSubmission, appStoreVersion } = data.relationships;
        store.submissions.find((entry) => entry.id === reviewSubmission.data.id).items.push(appStoreVersion.data.id);
        store.versions.find((entry) => entry.id === appStoreVersion.data.id).appVersionState = 'READY_FOR_REVIEW';
        return {};
      }
      case 'PATCH /v1/reviewSubmissions/:id':
        submission.state = data.attributes.submitted ? 'WAITING_FOR_REVIEW' : submission.state;
        return resource(submission);
    }
    throw new Error(`Unexpected request: ${method} ${path}`);
  };

  mock.method(globalThis, 'fetch', async (url, { method, headers, body }) => {
    const [header, claims, signature] = headers.Authorization.replace('Bearer ', '').split('.');
    const signed = Buffer.from(`${header}.${claims}`);
    assert.ok(verify('sha256', signed, { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
    if (outages.length) return new Response('Unavailable', { status: outages.shift() });
    const { pathname, searchParams } = new URL(url);
    if (itemError && pathname === '/v1/reviewSubmissionItems') return Response.json(itemError, { status: 409 });
    return Response.json({ data: answer(method, pathname, searchParams, body && JSON.parse(body).data) });
  });
  return store;
}

beforeEach(() => {
  mock.restoreAll();
  mock.method(console, 'log', () => {});
  let now = Date.now();
  mock.method(Date, 'now', () => now);
  mock.method(globalThis, 'setTimeout', (callback, ms) => {
    now += ms;
    queueMicrotask(callback);
  });
});

const SUBMITTED = {
  versions: [
    LIVE,
    { id: 'new', versionString: '0.1.7', releaseType: 'AFTER_APPROVAL', platform: 'MAC_OS', appVersionState: 'READY_FOR_REVIEW', build: 'build-7' }
  ],
  submissions: [{ id: 'submission', state: 'WAITING_FOR_REVIEW', items: ['new'] }],
  whatsNew: { 'en-US': 'Notes', uk: 'Notes' }
};

test("What's New is the changelog section as plain text", () => {
  const body = [
    '### Added',
    '',
    '- A **bold** note with `code` and a [link](https://example.com). ([#12](https://github.com/mordamax/clipsa/pull/12))',
    '',
    '### Fixed',
    '',
    '- A note',
    '  on two lines.'
  ].join('\n');
  assert.equal(
    whatsNew(changelog(['0.1.7', body], ['0.1.6', '### Fixed\n\n- Old.']), '0.1.7', '0.1.6'),
    'Added\n- A bold note with code and a link.\n\nFixed\n- A note on two lines.'
  );
});

test("What's New leaves out notes about other editions", () => {
  const others = ['Windows', 'Linux', 'Windows and Linux', 'Direct download'].map((prefix) => `- ${prefix}: other.`).join('\n');
  assert.equal(whatsNew(changelog(['0.1.7', `### Added\n\n${others}\n\n### Fixed\n\n- macOS: ours.`]), '0.1.7', '0.1.6'), 'Fixed\n- macOS: ours.');
  assert.equal(whatsNew(changelog(['0.1.7', `### Added\n\n${others}`]), '0.1.7', '0.1.6'), 'All changes are listed on clipsa.dev/changelog.');
});

test("What's New includes versions that never reached the App Store", () => {
  const text = changelog(['0.1.8', '### Fixed\n\n- Eight.'], ['0.1.7', '### Added\n\n- Seven.\n\n### Fixed\n\n- Seven too.'], ['0.1.6', '### Fixed\n\n- Six.']);
  assert.equal(whatsNew(text, '0.1.8', '0.1.6'), 'Fixed\n- Eight.\n- Seven too.\n\nAdded\n- Seven.');
  assert.equal(whatsNew(text, '0.1.8', undefined), 'Fixed\n- Eight.');
});

test("What's New stays within Apple's limit", () => {
  const long = `### Added\n\n- ${'x'.repeat(3993)}`;
  const text = changelog(['0.1.9', '### Fixed\n\n- Nine.'], ['0.1.8', '### Fixed\n\n- Eight.'], ['0.1.7', long], ['0.1.6', '### Fixed\n\n- Six.']);
  assert.equal(whatsNew(text, '0.1.9', '0.1.6'), 'Fixed\n- Nine.\n- Eight.');
  assert.throws(() => whatsNew(text, '0.1.7', '0.1.6'), /4001 characters, and the App Store allows 4000/);
});

test('an update is created, described in every language and submitted once Apple has processed the build', async () => {
  const store = fakeAppStore({ builds: [null, 'PROCESSING', 'VALID'] });
  await submit('0.1.7', '7', ENV);
  assert.deepEqual(store, SUBMITTED);
});

test('a version Apple rejected becomes the new version', async () => {
  const store = fakeAppStore({ versions: [LIVE, { id: 'rejected', versionString: '0.1.65', appVersionState: 'REJECTED' }] });
  await submit('0.1.70', '7', ENV);
  assert.deepEqual(store.versions, [
    LIVE,
    { id: 'rejected', versionString: '0.1.70', appVersionState: 'READY_FOR_REVIEW', releaseType: 'AFTER_APPROVAL', build: 'build-7' }
  ]);
  assert.deepEqual(store.submissions, [{ id: 'submission', state: 'WAITING_FOR_REVIEW', items: ['rejected'] }]);
});

test('a second run finishes a submission that was only prepared', async () => {
  const store = fakeAppStore({
    versions: [LIVE, { ...SUBMITTED.versions[1] }],
    submissions: [{ id: 'submission', state: 'READY_FOR_REVIEW', items: ['new'] }]
  });
  await submit('0.1.7', '7', ENV);
  assert.deepEqual(store, SUBMITTED);
});

for (const [name, state, message] of [
  ['the version is already released', { versions: [{ ...LIVE, versionString: '0.1.7' }] }, /already has 0\.1\.7 \(READY_FOR_DISTRIBUTION\)/],
  ['a newer version is in App Store Connect', { versions: [LIVE, { id: 'newer', versionString: '0.1.10', appVersionState: 'REJECTED' }] }, /already has 0\.1\.10/],
  ['another submission is in review', { submissions: [{ id: 'open', state: 'IN_REVIEW', items: ['other'] }] }, /Another submission is open \(IN_REVIEW\)/],
  ['a rejection is unresolved', { submissions: [{ id: 'open', state: 'UNRESOLVED_ISSUES', items: ['other'] }] }, /choose Resolve and remove the rejected version/],
  ['Apple marked the build as invalid', { builds: ['INVALID'] }, /Apple marked build 7 as INVALID/],
  ['Apple does not process the build', { builds: ['PROCESSING'] }, /No processed build 7 in App Store Connect after 60 minutes/]
]) {
  test(`nothing changes in App Store Connect when ${name}`, async () => {
    const store = fakeAppStore(state);
    const before = structuredClone(store);
    await assert.rejects(submit('0.1.7', '7', ENV), message);
    assert.deepEqual(store, before);
  });
}

test('a draft submission with other items is not submitted', async () => {
  const store = fakeAppStore({ submissions: [{ id: 'draft', state: 'READY_FOR_REVIEW', items: ['other'] }] });
  await assert.rejects(submit('0.1.7', '7', ENV), /has other items/);
  assert.deepEqual(store.submissions, [{ id: 'draft', state: 'READY_FOR_REVIEW', items: ['other'] }]);
});

test('a short outage at Apple does not stop the submission', async () => {
  const store = fakeAppStore({ outages: [503, 429, 403, 500] });
  await submit('0.1.7', '7', ENV);
  assert.deepEqual(store, SUBMITTED);
});

test("an error has Apple's detailed reasons", async () => {
  fakeAppStore({
    itemError: {
      errors: [
        {
          title: 'The request entity is not in a valid state.',
          detail: 'This resource cannot be reviewed.',
          meta: { associatedErrors: { '/v1/appStoreVersions/new': [{ detail: "You must provide a value for 'copyright'." }] } }
        }
      ]
    }
  });
  await assert.rejects(submit('0.1.7', '7', ENV), {
    message:
      'POST https://api.appstoreconnect.apple.com/v1/reviewSubmissionItems: HTTP 409\n' +
      "- This resource cannot be reviewed.\n- You must provide a value for 'copyright'."
  });
});

test('a missing or wrong input is identified', async () => {
  await assert.rejects(submit('0.1.7', '7', {}), /WHATS_NEW, APPSTORE_SUBMIT_KEY_ID, APPSTORE_SUBMIT_ISSUER_ID, APPSTORE_SUBMIT_PRIVATE_KEY/);
  await assert.rejects(submit('0.1.7', '7', { ...ENV, APPSTORE_SUBMIT_PRIVATE_KEY: 'KEY' }), /APPSTORE_SUBMIT_PRIVATE_KEY is not the content/);
});
