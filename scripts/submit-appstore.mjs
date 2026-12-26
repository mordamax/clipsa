#!/usr/bin/env node
// Submits an uploaded Mac App Store build for review (docs/deployment.md →
// "Submitting for review"). Safe to run again after a failure.
//
//   node scripts/submit-appstore.mjs --whats-new      print the "What's New" text
//   node scripts/submit-appstore.mjs <build number>   submit that build of the
//                                                     app's current version
//
// Submitting reads that text from WHATS_NEW and an App Manager API key from
// APPSTORE_SUBMIT_KEY_ID, APPSTORE_SUBMIT_ISSUER_ID and
// APPSTORE_SUBMIT_PRIVATE_KEY.

import { execFileSync } from 'node:child_process';
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blocks, releases } from './changelog.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BUNDLE_ID = JSON.parse(readFileSync(join(ROOT, 'src-tauri/tauri.conf.json'), 'utf8')).identifier;
const WHATS_NEW_LIMIT = 4000;
const OTHER_EDITIONS = /^(Windows|Linux|Windows and Linux|Direct download):/;

// App Store Connect has at most one version in these states per platform.
const EDITABLE = [
  'PREPARE_FOR_SUBMISSION',
  'READY_FOR_REVIEW',
  'DEVELOPER_REJECTED',
  'REJECTED',
  'METADATA_REJECTED',
  'INVALID_BINARY'
];

/**
 * The "What's New" text of `version`: the changelog of every version after
 * `liveVersion`, the one in the App Store today, as plain text. The oldest
 * versions are left out if the text would be too long.
 */
export function whatsNew(changelog, version, liveVersion) {
  const all = releases(changelog);
  const first = all.findIndex((release) => release.version === version);
  if (first === -1) throw new Error(`CHANGELOG.md has no dated section for ${version}`);
  const live = all.findIndex((release, index) => index > first && release.version === liveVersion);

  for (let end = live === -1 ? first + 1 : live; ; end--) {
    const text = formatNotes(all.slice(first, end));
    if (text.length <= WHATS_NEW_LIMIT) return text || 'This version has no changes for the Mac App Store edition.';
    if (end === first + 1) {
      throw new Error(`The "What's New" text of ${version} has ${text.length} characters, and the App Store allows ${WHATS_NEW_LIMIT}`);
    }
  }
}

function formatNotes(selected) {
  const plain = (note) =>
    note
      .replace(/ \(\[#\d+\]\([^)]*\)\)$/, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\*\*|`/g, '');
  const sections = new Map();
  for (const { lines } of selected) {
    let title;
    for (const { heading, items = [] } of blocks(lines)) {
      if (heading) title = heading;
      const notes = items.filter((note) => !OTHER_EDITIONS.test(note));
      if (notes.length) sections.set(title, [...(sections.get(title) ?? []), ...notes.map((note) => `- ${plain(note)}`)]);
    }
  }
  return [...sections].map(([title, notes]) => [title, ...notes].join('\n')).join('\n\n');
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Only GET is repeated: a POST that timed out may have been processed.
async function request(method, url, { headers, data } = {}) {
  const attempts = method === 'GET' ? 5 : 1;
  for (let attempt = 1; ; attempt++) {
    let failure;
    let permanent = false;
    try {
      const response = await fetch(url, {
        method,
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: data && JSON.stringify({ data }),
        signal: AbortSignal.timeout(30_000)
      });
      const body = await response.text();
      if (response.ok) return body ? JSON.parse(body) : null;
      failure = `HTTP ${response.status}\n${reasons(body)}`;
      // itunes.apple.com answers 403 when it throttles.
      permanent = response.status < 500 && ![403, 429].includes(response.status);
    } catch (error) {
      failure = error.cause?.message || error.cause?.code || error.message;
    }
    if (permanent || attempt === attempts) throw new Error(`${method} ${url}: ${failure}`);
    await pause(attempt * 5_000);
  }
}

// What a version is missing (a screenshot, a text) is only in the errors nested
// under meta.associatedErrors.
function reasons(body) {
  let errors;
  try {
    ({ errors } = JSON.parse(body));
  } catch {
    return body;
  }
  if (!Array.isArray(errors)) return body;
  return errors
    .flatMap((error) => [error, ...Object.values(error.meta?.associatedErrors ?? {}).flat()])
    .map(({ title, detail }) => `- ${detail ?? title}`)
    .join('\n');
}

async function fetchLiveVersion() {
  const { results } = await request('GET', `https://itunes.apple.com/lookup?bundleId=${BUNDLE_ID}&entity=macSoftware`);
  return results[0]?.version;
}

function createAppStoreConnectClient(env) {
  let key;
  try {
    key = createPrivateKey(env.APPSTORE_SUBMIT_PRIVATE_KEY);
  } catch {
    throw new Error('APPSTORE_SUBMIT_PRIVATE_KEY is not the content of an AuthKey_<KEYID>.p8 file');
  }
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

  return async (method, path, data) => {
    // Apple accepts a token for 20 minutes at most, less than a build can take.
    const now = Math.floor(Date.now() / 1000);
    const header = encode({ alg: 'ES256', kid: env.APPSTORE_SUBMIT_KEY_ID, typ: 'JWT' });
    const claims = encode({ iss: env.APPSTORE_SUBMIT_ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' });
    const signature = sign('sha256', Buffer.from(`${header}.${claims}`), { key, dsaEncoding: 'ieee-p1363' });
    const response = await request(method, `https://api.appstoreconnect.apple.com${path}`, {
      headers: { Authorization: `Bearer ${header}.${claims}.${signature.toString('base64url')}` },
      data
    });
    return response?.data;
  };
}

async function waitFor(what, minutes, check, advice = 'Re-run this job to continue.') {
  const deadline = Date.now() + minutes * 60_000;
  for (;;) {
    const result = await check();
    if (result) return result;
    if (Date.now() > deadline) throw new Error(`No ${what} after ${minutes} minutes. ${advice}`);
    console.log(`Waiting for ${what}…`);
    await pause(30_000);
  }
}

/** Submits build `buildNumber` of `version` for review, with `env.WHATS_NEW` as its "What's New" text in every language. */
export async function submit(version, buildNumber, env) {
  const missing = ['WHATS_NEW', 'APPSTORE_SUBMIT_KEY_ID', 'APPSTORE_SUBMIT_ISSUER_ID', 'APPSTORE_SUBMIT_PRIVATE_KEY'].filter((name) => !env[name]);
  if (missing.length) throw new Error(`Missing for the App Store submission: ${missing.join(', ')}`);
  const api = createAppStoreConnectClient(env);
  const create = (type, fields) => api('POST', `/v1/${type}`, { type, ...fields });
  const update = (type, id, fields) => api('PATCH', `/v1/${type}/${id}`, { type, id, ...fields });
  const link = (type, id) => ({ data: { type, id } });

  const apps = await api('GET', `/v1/apps?filter[bundleId]=${BUNDLE_ID}`);
  const app = apps.find(({ attributes }) => attributes.bundleId === BUNDLE_ID);
  if (!app) throw new Error(`The API key has no access to an app with the bundle ID ${BUNDLE_ID}`);

  const build = await waitFor(
    `processed build ${buildNumber} in App Store Connect`,
    60,
    async () => {
      const [found] = await api(
        'GET',
        `/v1/builds?filter[app]=${app.id}&filter[version]=${buildNumber}` +
          `&filter[preReleaseVersion.version]=${version}&filter[preReleaseVersion.platform]=MAC_OS`
      );
      const state = found?.attributes.processingState;
      if (state === 'FAILED' || state === 'INVALID') {
        throw new Error(`Apple marked build ${buildNumber} as ${state}. Its email to the team has the reason.`);
      }
      return state === 'VALID' && found;
    },
    "Check TestFlight in App Store Connect and Apple's emails to the team. Re-run this job once the build is there."
  );

  const versions = await api('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=MAC_OS&limit=200`);
  for (const { attributes } of versions) {
    const order = attributes.versionString.localeCompare(version, 'en', { numeric: true });
    if (order > 0 || (order === 0 && !EDITABLE.includes(attributes.appVersionState))) {
      throw new Error(`App Store Connect already has ${attributes.versionString} (${attributes.appVersionState}), so ${version} was not submitted`);
    }
  }
  const submissions = await api(
    'GET',
    `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=MAC_OS` +
      '&filter[state]=READY_FOR_REVIEW,WAITING_FOR_REVIEW,IN_REVIEW,UNRESOLVED_ISSUES,CANCELING,COMPLETING'
  );
  const states = submissions.map(({ attributes }) => attributes.state);
  if (states.includes('UNRESOLVED_ISSUES')) {
    throw new Error(
      'App Review rejected the last submission. In App Store Connect → App Review, choose Resolve and remove the rejected version, then re-run this job.'
    );
  }
  const active = states.find((state) => state !== 'READY_FOR_REVIEW');
  if (active) {
    throw new Error(
      `Another submission is open (${active}), and Apple reviews one at a time. Once it is released, run this workflow again ` +
        `from the tag v${version}. If you cancel it in App Store Connect → App Review instead, re-run this job.`
    );
  }

  const draft = versions.find(({ attributes }) => EDITABLE.includes(attributes.appVersionState));
  const attributes = { versionString: version, releaseType: 'AFTER_APPROVAL' };
  const { id } = draft
    ? await update('appStoreVersions', draft.id, { attributes, relationships: { build: link('builds', build.id) } })
    : await create('appStoreVersions', {
        attributes: { ...attributes, platform: 'MAC_OS' },
        relationships: { app: link('apps', app.id), build: link('builds', build.id) }
      });

  const localizations = await waitFor(`store texts for ${version}`, 5, async () => {
    const found = await api('GET', `/v1/appStoreVersions/${id}/appStoreVersionLocalizations`);
    return found.length > 0 && found;
  });
  for (const localization of localizations) {
    await update('appStoreVersionLocalizations', localization.id, { attributes: { whatsNew: env.WHATS_NEW } });
  }

  const submission =
    submissions[0] ??
    (await create('reviewSubmissions', { attributes: { platform: 'MAC_OS' }, relationships: { app: link('apps', app.id) } }));
  const items = await api('GET', `/v1/reviewSubmissions/${submission.id}/items?include=appStoreVersion`);
  if (items.some(({ relationships }) => relationships.appStoreVersion?.data?.id !== id)) {
    throw new Error('The draft submission in App Store Connect → App Review has other items. Submit or remove them there, then re-run this job.');
  }
  if (items.length === 0) {
    await create('reviewSubmissionItems', {
      relationships: { reviewSubmission: link('reviewSubmissions', submission.id), appStoreVersion: link('appStoreVersions', id) }
    });
  }
  await waitFor(`"Ready for Review" state for ${version}`, 5, async () => {
    const current = await api('GET', `/v1/appStoreVersions/${id}`);
    return current.attributes.appVersionState === 'READY_FOR_REVIEW';
  });
  await update('reviewSubmissions', submission.id, { attributes: { submitted: true } });
}

if (realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [argument] = process.argv.slice(2);
    if (!argument) throw new Error('Usage: node scripts/submit-appstore.mjs --whats-new | <build number>');
    const version = execFileSync(join(ROOT, 'scripts/app-version.sh'), { encoding: 'utf8' }).trim();
    if (argument === '--whats-new') {
      console.log(whatsNew(readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8'), version, await fetchLiveVersion()));
    } else {
      await submit(version, argument, process.env);
      console.log(`Submitted ${version} (build ${argument}) for review. Apple releases it as soon as it is approved.`);
    }
  } catch (error) {
    // %0A is a line break inside a GitHub annotation.
    console.error(`::error::${error.message.replaceAll('%', '%25').replaceAll('\n', '%0A')}`);
    process.exit(1);
  }
}
