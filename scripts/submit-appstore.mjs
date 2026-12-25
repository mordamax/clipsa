#!/usr/bin/env node
// Submits an uploaded Mac App Store build for review, through the App Store
// Connect API. Apple releases the version as soon as it approves it. Used by
// .github/workflows/appstore.yml; docs/deployment.md → "Submitting for review".
//
//   node scripts/submit-appstore.mjs --whats-new      print the "What's New" text
//   node scripts/submit-appstore.mjs <build number>   submit that build of the
//                                                     app's current version
//
// Submitting needs an API key with the App Manager role in
// APPSTORE_SUBMIT_KEY_ID, APPSTORE_SUBMIT_ISSUER_ID and
// APPSTORE_SUBMIT_PRIVATE_KEY. If it stops halfway, run it again: it continues
// with the version and the submission it finds.

import { execFileSync } from 'node:child_process';
import { sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://api.appstoreconnect.apple.com';

// Version states that can still be changed. An app has at most one such version
// per platform, so a version Apple rejected becomes the next one we submit.
const EDITABLE = [
  'PREPARE_FOR_SUBMISSION',
  'READY_FOR_REVIEW',
  'DEVELOPER_REJECTED',
  'REJECTED',
  'METADATA_REJECTED',
  'INVALID_BINARY'
];

// This version's CHANGELOG.md section as plain text, which is all the App Store
// shows: no Markdown and no PR links. Notes for other systems ("Windows: …",
// "Linux: …") are left out.
function whatsNew(version) {
  const lines = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8').split('\n');
  const start = lines.findIndex((line) => line.startsWith(`## [${version}]`));
  if (start === -1) throw new Error(`CHANGELOG.md has no section for ${version}`);
  const sections = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('## [')) break;
    if (line.startsWith('### ')) sections.push({ title: line.slice(4).trim(), notes: [] });
    else if (line.startsWith('- ')) sections.at(-1).notes.push(line.slice(2).trim());
    else if (/^\s+\S/.test(line)) sections.at(-1).notes.push(`${sections.at(-1).notes.pop()} ${line.trim()}`);
  }
  if (!sections.some(({ notes }) => notes.length)) throw new Error(`CHANGELOG.md has no notes for ${version}`);

  const plain = (note) =>
    note
      .replace(/ \(\[#\d+\]\([^)]*\)\)$/, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\*\*|`/g, '');
  const text = sections
    .map(({ title, notes }) => ({ title, notes: notes.filter((note) => !/^(Windows|Linux):/.test(note)) }))
    .filter(({ notes }) => notes.length)
    .map(({ title, notes }) => [title, ...notes.map((note) => `- ${plain(note)}`)].join('\n'))
    .join('\n\n');
  return text || 'This version has no changes for the Mac App Store edition.';
}

// Signed for each request: a token is valid for 20 minutes at most, and waiting
// for Apple to process the build can take longer.
function token() {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const { APPSTORE_SUBMIT_KEY_ID: kid, APPSTORE_SUBMIT_ISSUER_ID: iss, APPSTORE_SUBMIT_PRIVATE_KEY: key } = process.env;
  const unsigned = `${encode({ alg: 'ES256', kid, typ: 'JWT' })}.${encode({ iss, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
  return `${unsigned}.${sign('sha256', Buffer.from(unsigned), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}

async function api(method, path, data) {
  const response = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: data && JSON.stringify({ data })
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status}\n${problems(body)}`);
  return body ? JSON.parse(body).data : null;
}

// Apple's reasons. What is missing from a version (a screenshot, a text) is only
// named in the errors nested under meta.associatedErrors.
function problems(body) {
  let errors;
  try {
    ({ errors } = JSON.parse(body));
  } catch {
    return body;
  }
  return errors
    .flatMap((error) => [error, ...Object.values(error.meta?.associatedErrors ?? {}).flat()])
    .map(({ title, detail }) => `- ${detail ?? title}`)
    .join('\n');
}

async function waitFor(what, minutes, check) {
  const deadline = Date.now() + minutes * 60_000;
  for (;;) {
    const result = await check();
    if (result) return result;
    if (Date.now() > deadline) throw new Error(`Gave up after waiting ${minutes} minutes for ${what}. Re-run this job to continue.`);
    console.log(`Waiting for ${what}…`);
    await new Promise((resolve) => setTimeout(resolve, 30_000));
  }
}

async function submit(version, buildNumber) {
  const missing = ['APPSTORE_SUBMIT_KEY_ID', 'APPSTORE_SUBMIT_ISSUER_ID', 'APPSTORE_SUBMIT_PRIVATE_KEY'].filter(
    (name) => !process.env[name]
  );
  if (missing.length) throw new Error(`Missing secrets for the App Store submission: ${missing.join(', ')}`);
  const notes = whatsNew(version);

  const bundleId = JSON.parse(readFileSync(join(ROOT, 'src-tauri/tauri.conf.json'), 'utf8')).identifier;
  const apps = await api('GET', `/v1/apps?filter[bundleId]=${bundleId}`);
  const app = apps.find(({ attributes }) => attributes.bundleId === bundleId);
  if (!app) throw new Error(`The API key can't see an app with the bundle ID ${bundleId}`);

  // Checked before the wait for the build, and before anything is changed.
  const versions = await api('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=MAC_OS&limit=200`);
  const same = versions.find(({ attributes }) => attributes.versionString === version);
  if (same && !EDITABLE.includes(same.attributes.appVersionState)) {
    throw new Error(`${version} can't be submitted: its state in App Store Connect is ${same.attributes.appVersionState}`);
  }
  const submissions = await api(
    'GET',
    `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=MAC_OS` +
      '&filter[state]=READY_FOR_REVIEW,WAITING_FOR_REVIEW,IN_REVIEW,UNRESOLVED_ISSUES,CANCELING,COMPLETING'
  );
  const open = submissions.find(({ attributes }) => attributes.state !== 'READY_FOR_REVIEW');
  if (open) {
    throw new Error(
      `Another submission is still open (${open.attributes.state}), and Apple reviews one at a time. ` +
        'Wait until it is done or cancel it in App Store Connect → App Review, then re-run this job.'
    );
  }

  const build = await waitFor(`Apple to process build ${buildNumber}`, 60, async () => {
    const [found] = await api(
      'GET',
      `/v1/builds?filter[app]=${app.id}&filter[version]=${buildNumber}` +
        `&filter[preReleaseVersion.version]=${version}&filter[preReleaseVersion.platform]=MAC_OS`
    );
    const state = found?.attributes.processingState;
    if (state === 'FAILED' || state === 'INVALID') {
      throw new Error(`Apple couldn't process build ${buildNumber} (${state}); the reason is in the email from App Store Connect`);
    }
    return state === 'VALID' && found;
  });

  const draft = versions.find(({ attributes }) => EDITABLE.includes(attributes.appVersionState));
  const attributes = { versionString: version, releaseType: 'AFTER_APPROVAL' };
  const buildLink = { data: { type: 'builds', id: build.id } };
  const { id } = draft
    ? await api('PATCH', `/v1/appStoreVersions/${draft.id}`, {
        type: 'appStoreVersions',
        id: draft.id,
        attributes,
        relationships: { build: buildLink }
      })
    : await api('POST', '/v1/appStoreVersions', {
        type: 'appStoreVersions',
        attributes: { ...attributes, platform: 'MAC_OS' },
        relationships: { app: { data: { type: 'apps', id: app.id } }, build: buildLink }
      });
  console.log(`${draft ? `Reusing the open version ${draft.attributes.versionString} as` : 'Created'} ${version} with build ${buildNumber}`);

  // Apple copies the other texts and the screenshots from the previous version.
  const localizations = await waitFor(`the store texts of ${version}`, 5, async () => {
    const found = await api('GET', `/v1/appStoreVersions/${id}/appStoreVersionLocalizations`);
    return found.length > 0 && found;
  });
  for (const localization of localizations) {
    await api('PATCH', `/v1/appStoreVersionLocalizations/${localization.id}`, {
      type: 'appStoreVersionLocalizations',
      id: localization.id,
      attributes: { whatsNew: notes }
    });
  }
  console.log(`What's New (${localizations.map(({ attributes: { locale } }) => locale).join(', ')}):\n${notes}`);

  const submission =
    submissions[0] ??
    (await api('POST', '/v1/reviewSubmissions', {
      type: 'reviewSubmissions',
      attributes: { platform: 'MAC_OS' },
      relationships: { app: { data: { type: 'apps', id: app.id } } }
    }));
  const items = await api('GET', `/v1/reviewSubmissions/${submission.id}/items?include=appStoreVersion`);
  if (items.some(({ relationships }) => relationships.appStoreVersion?.data?.id !== id)) {
    throw new Error('The draft submission in App Store Connect → App Review contains other items. Submit or remove them there, then re-run this job.');
  }
  if (items.length === 0) {
    await api('POST', '/v1/reviewSubmissionItems', {
      type: 'reviewSubmissionItems',
      relationships: {
        reviewSubmission: { data: { type: 'reviewSubmissions', id: submission.id } },
        appStoreVersion: { data: { type: 'appStoreVersions', id } }
      }
    });
  }
  await waitFor(`${version} to be ready for review`, 5, async () => {
    const { attributes: current } = await api('GET', `/v1/appStoreVersions/${id}`);
    return current.appVersionState === 'READY_FOR_REVIEW';
  });
  await api('PATCH', `/v1/reviewSubmissions/${submission.id}`, {
    type: 'reviewSubmissions',
    id: submission.id,
    attributes: { submitted: true }
  });
  console.log(`Submitted ${version} (build ${buildNumber}) for review. Apple releases it as soon as it is approved.`);
}

try {
  const version = execFileSync(join(ROOT, 'scripts/app-version.sh'), { encoding: 'utf8' }).trim();
  const [argument] = process.argv.slice(2);
  if (argument === '--whats-new') console.log(whatsNew(version));
  else if (argument) await submit(version, argument);
  else throw new Error('Usage: node scripts/submit-appstore.mjs --whats-new | <build number>');
} catch (error) {
  // Workflow commands are one line; %0A is a line break in the annotation.
  console.error(`::error::${error.message.replaceAll('%', '%25').replaceAll('\n', '%0A')}`);
  process.exit(1);
}
