<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { toStore } from 'svelte/store';
  import { page } from '$app/state';
  import { invoke } from '@tauri-apps/api/core';
  import { openUrl } from '@tauri-apps/plugin-opener';
  import appIcon from '../../../src-tauri/icons/128x128@2x.png';
  import AppShell, { SETTINGS_SECTIONS, type SettingsSection } from '#lib/components/AppShell.svelte';
  import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import Keys from '#lib/components/Keys.svelte';
  import LockScreen from '#lib/components/LockScreen.svelte';
  import SettingRow from '#lib/components/SettingRow.svelte';
  import Switch from '#lib/components/Switch.svelte';
  import { SUPPORTED_LANGUAGES, language, t } from '#lib/i18n/index.ts';
  import { buildInfo, ensureBuildInfo } from '#lib/stores/build.ts';
  import { stats } from '#lib/stores/clipboard.ts';
  import { handleLockedError, lockState } from '#lib/stores/lock.ts';
  import {
    ensureSettings,
    resetSettings,
    settings,
    settingsError,
    settingsLoaded,
    updateSettings
  } from '#lib/stores/settings.ts';
  import { showToast } from '#lib/stores/toast.ts';
  import type { Permissions } from '#lib/types/clipboard.ts';
  import type { AppSettings, Language, Theme } from '#lib/types/settings.ts';
  import { showUpdater } from '#lib/updater.ts';
  import { errorMessage } from '#lib/utils/errors.ts';
  import { IS_MAC, IS_WINDOWS, MOD_KEY, formatBytes, formatNumber, hotkeyParts } from '#lib/utils/format.ts';

  type Key = keyof AppSettings;
  type BooleanKey = { [K in Key]: AppSettings[K] extends boolean ? K : never }[Key];

  const LOCK_DELAY_MINUTES = [0, 1, 5, 15, 60];
  const REPO_URL = 'https://github.com/mordamax/clipsa';

  // `page` only notifies runes; as a store, the `$:` statements below follow it.
  const pageUrl = toStore(() => page.url);
  $: requested = $pageUrl.searchParams.get('section');
  $: section = (SETTINGS_SECTIONS.some((entry) => entry.id === requested) &&
  (requested !== 'updates' || $buildInfo.self_update)
    ? requested
    : 'general') as SettingsSection;
  $: sectionLabel = $t.sections[section];

  $: languages = [['system', $t.settings.language.system], ...SUPPORTED_LANGUAGES] as [Language, string][];
  $: themes = [
    ['system', $t.settings.appearance.themes.system],
    ['light', $t.settings.appearance.themes.light],
    ['dark', $t.settings.appearance.themes.dark]
  ] as [Theme, string][];

  $: links = [
    [$t.settings.about.website, 'clipsa.dev', 'https://clipsa.dev'],
    [$t.settings.about.sourceCode, 'github.com/mordamax/clipsa', REPO_URL],
    [$t.settings.about.privacyPolicy, 'clipsa.dev/privacy', 'https://clipsa.dev/privacy']
  ] as [string, string, string][];

  /** Keeps a value set elsewhere (e.g. 30) selectable instead of silently showing another one. */
  $: lockDelayMinutes = LOCK_DELAY_MINUTES.includes(draft.lock_after_minutes)
    ? LOCK_DELAY_MINUTES
    : [...LOCK_DELAY_MINUTES, draft.lock_after_minutes].sort((a, b) => a - b);
  $: lockDelays = lockDelayMinutes.map((minutes) => [minutes, $t.common.minutesLabel(minutes)] as [number, string]);

  /** Editable copy of the settings; re-synced whenever the store changes. */
  let draft: AppSettings = { ...$settings, excluded_apps: [...$settings.excluded_apps] };
  $: draft = { ...$settings, excluded_apps: [...$settings.excluded_apps] };

  let fieldErrors: Partial<Record<Key, string>> = {};
  let saved = false;
  let savedTimer: ReturnType<typeof setTimeout> | undefined;
  let newExcludedApp = '';
  let confirmingReset = false;
  let resetError: string | null = null;

  let version = '';
  let permissions: Permissions | null = null;
  let permissionError: string | null = null;

  let updaterError: string | null = null;

  $: hotkeyPreview = hotkeyParts(draft.global_hotkey);
  $: pickerKeys = [
    [[$t.settings.shortcuts.keyType], $t.settings.shortcuts.keyTypeDesc],
    [['↑', '↓'], $t.settings.shortcuts.keyMoveSelection],
    [['↵'], $buildInfo.auto_paste ? $t.settings.shortcuts.keyPaste : $t.settings.shortcuts.keyCopyThenV],
    [['⇧', '↵'], $settings.paste_plain_text ? $t.settings.shortcuts.keyPasteFormatted : $t.settings.shortcuts.keyPastePlain],
    [[MOD_KEY, '1–9'], $buildInfo.auto_paste ? $t.settings.shortcuts.keyPasteNth : $t.settings.shortcuts.keyCopyNth],
    [[MOD_KEY, 'C'], $t.settings.shortcuts.keyCopyWithoutPaste],
    [['Tab'], $t.settings.shortcuts.keyNextFilter],
    [['Esc'], $t.settings.shortcuts.keyClose]
  ] as [string[], string][];
  $: windowKeys = [
    [[$t.settings.shortcuts.keyClick], $t.settings.shortcuts.keyClickDesc],
    [['↑', '↓'], $t.settings.shortcuts.keyMoveList],
    [[MOD_KEY, 'F'], $t.settings.shortcuts.keySearch]
  ] as [string[], string][];

  function flashSaved() {
    saved = true;
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => (saved = false), 1500);
  }

  function resync() {
    draft = { ...$settings, excluded_apps: [...$settings.excluded_apps] };
  }

  /** Persists a change; on rejection shows the backend message and reverts the field. */
  async function commit<K extends Key>(key: K, value: AppSettings[K]) {
    fieldErrors = { ...fieldErrors, [key]: undefined };
    try {
      await updateSettings({ [key]: value } as Partial<AppSettings>);
      flashSaved();
    } catch (err) {
      if (!handleLockedError(err)) fieldErrors = { ...fieldErrors, [key]: errorMessage(err) };
      resync();
    }
  }

  /** Switches show the new value at once and snap back if the backend refuses it. */
  function toggle(key: BooleanKey, value: boolean) {
    draft = { ...draft, [key]: value };
    commit(key, value);
  }

  function commitNumber(key: 'max_items' | 'auto_cleanup_days' | 'items_per_page', raw: string) {
    const value = Number(raw);
    if (raw.trim() === '' || !Number.isInteger(value)) {
      fieldErrors = { ...fieldErrors, [key]: $t.settings.enterWholeNumber };
      resync();
      return;
    }
    commit(key, value);
  }

  function setTheme(theme: Theme) {
    if (theme === draft.theme) return;
    draft = { ...draft, theme };
    commit('theme', theme);
  }

  function setLanguage(lang: Language) {
    if (lang === draft.language) return;
    draft = { ...draft, language: lang };
    commit('language', lang);
  }

  function addExcludedApp() {
    const app = newExcludedApp.trim();
    if (!app) return;
    if ($settings.excluded_apps.some((existing) => existing.toLowerCase() === app.toLowerCase())) {
      fieldErrors = { ...fieldErrors, excluded_apps: $t.settings.alreadyExcluded(app) };
      return;
    }
    newExcludedApp = '';
    commit('excluded_apps', [...$settings.excluded_apps, app]);
  }

  function removeExcludedApp(app: string) {
    commit(
      'excluded_apps',
      $settings.excluded_apps.filter((existing) => existing !== app)
    );
  }

  async function reset() {
    resetError = null;
    fieldErrors = {};
    try {
      await resetSettings();
      flashSaved();
      showToast($t.settings.resetToast);
    } catch (err) {
      if (!handleLockedError(err)) resetError = errorMessage(err);
    } finally {
      confirmingReset = false;
    }
  }

  async function refreshPermissions() {
    try {
      permissions = await invoke<Permissions>('check_permissions');
      permissionError = null;
    } catch (err) {
      permissionError = errorMessage(err);
    }
  }

  async function requestPermissions() {
    try {
      permissions = await invoke<Permissions>('request_permissions');
      permissionError = null;
    } catch (err) {
      permissionError = errorMessage(err);
    }
  }

  async function openUpdater() {
    updaterError = null;
    try {
      await showUpdater();
    } catch (err) {
      updaterError = errorMessage(err);
    }
  }

  async function openLink(url: string) {
    try {
      await openUrl(url);
    } catch (err) {
      showToast(errorMessage(err), 'error');
    }
  }

  onMount(() => {
    ensureSettings();
    ensureBuildInfo();
    refreshPermissions();
    invoke<string>('get_version')
      .then((v) => (version = v))
      .catch((err) => console.warn('Failed to read version:', err));
  });

  onDestroy(() => clearTimeout(savedTimer));
</script>

<svelte:head>
  <title>{$t.settings.pageTitle(sectionLabel)}</title>
</svelte:head>

<svelte:window on:focus={refreshPermissions} />

{#if $lockState.locked}
  <LockScreen />
{:else}
  <AppShell active="settings" {section}>
    <div class="min-h-0 flex-1 overflow-y-auto">
      <div class="mx-auto max-w-2xl px-6 pb-12 pt-6">
        <header class="mb-5 flex items-end gap-3">
          <div class="min-w-0">
            <p class="eyebrow">{$t.settings.eyebrow}</p>
            <h1 class="mt-1 text-xl font-semibold tracking-tight text-fg">{sectionLabel}</h1>
            <p class="mt-0.5 text-sm text-muted">{$t.sectionInfo[section]}</p>
          </div>
          <span class="ml-auto pb-1" aria-live="polite">
            {#if saved}
              <span class="badge-success"><Icon name="check" size={12} /> {$t.settings.savedBadge}</span>
            {/if}
          </span>
        </header>

        {#if resetError}
          <p class="notice-danger mb-4" role="alert">
            <Icon name="alert" size={15} class="mt-0.5 shrink-0 text-danger" />
            <span>{resetError}</span>
          </p>
        {/if}

        {#if !$settingsLoaded}
          {#if $settingsError}
            <div class="card space-y-3 p-5 text-sm">
              <p class="text-danger">{$t.settings.loadError($settingsError)}</p>
              <button type="button" class="btn-secondary" on:click={ensureSettings}>{$t.common.retry}</button>
            </div>
          {:else}
            <p class="py-12 text-center text-sm text-muted">{$t.settings.loading}</p>
          {/if}
        {:else if section === 'general'}
          <h2 class="group-label mb-2 px-1">{$t.settings.groups.language}</h2>
          <section class="card mb-6">
            <div class="flex items-center justify-between gap-6 px-4 py-3.5">
              <div>
                <p id="language-label" class="text-sm font-medium text-fg">{$t.settings.language.label}</p>
                <p class="mt-0.5 text-xs text-muted">{$t.settings.language.description}</p>
              </div>
              <div
                class="flex shrink-0 rounded-lg border border-line bg-fg/4 p-0.5"
                role="radiogroup"
                aria-labelledby="language-label"
              >
                {#each languages as [value, label]}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={draft.language === value}
                    class="focus-ring h-7 rounded-md px-3 text-xs font-medium transition-colors {draft.language === value
                      ? 'bg-surface text-fg shadow-xs dark:bg-hover'
                      : 'text-muted hover:text-fg'}"
                    on:click={() => setLanguage(value)}
                  >
                    {label}
                  </button>
                {/each}
              </div>
            </div>
            {#if fieldErrors.language}
              <p class="field-error px-4 pb-3" role="alert">{fieldErrors.language}</p>
            {/if}
          </section>

          <h2 class="group-label mb-2 px-1">{$t.settings.groups.clipboard}</h2>
          <section class="card mb-6 divide-y divide-line">
            <SettingRow
              id="enable_monitoring"
              label={$t.settings.general.enableMonitoring}
              description={$t.settings.general.enableMonitoringDesc}
            >
              <Switch
                slot="control"
                id="enable_monitoring"
                describedby="enable_monitoring-desc"
                checked={draft.enable_monitoring}
                on:change={(e) => toggle('enable_monitoring', e.detail)}
              />
            </SettingRow>
            <SettingRow
              id="paste_plain_text"
              label={$t.settings.general.pastePlainText}
              description={$t.settings.general.pastePlainTextDesc}
            >
              <Switch
                slot="control"
                id="paste_plain_text"
                describedby="paste_plain_text-desc"
                checked={draft.paste_plain_text}
                on:change={(e) => toggle('paste_plain_text', e.detail)}
              />
            </SettingRow>
            <SettingRow
              id="launch_at_login"
              label={$t.settings.general.launchAtLogin}
              description={$t.settings.general.launchAtLoginDesc}
              error={fieldErrors.launch_at_login}
            >
              <Switch
                slot="control"
                id="launch_at_login"
                describedby="launch_at_login-desc"
                checked={draft.launch_at_login}
                on:change={(e) => toggle('launch_at_login', e.detail)}
              />
            </SettingRow>
          </section>

          {#if permissions && permissions.accessibility !== 'not_required'}
            <h2 class="group-label mb-2 px-1">{$t.settings.groups.permissions}</h2>
            <section class="card p-4">
              <div class="flex items-start gap-3">
                <span
                  class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl {permissions.accessibility === 'granted'
                    ? 'bg-success/10 text-success'
                    : 'bg-warning/10 text-warning'}"
                >
                  <Icon name="paste" size={18} />
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <h3 class="text-sm font-medium text-fg">{$t.settings.general.accessibility}</h3>
                    {#if permissions.accessibility === 'granted'}
                      <span class="badge-success"><Icon name="check" size={11} /> {$t.settings.general.granted}</span>
                    {:else}
                      <span class="badge-warning">{$t.settings.general.notGranted}</span>
                    {/if}
                  </div>
                  <p class="mt-0.5 text-xs leading-relaxed text-muted">
                    {$t.settings.general.accessibilityDesc}
                  </p>
                  {#if permissions.accessibility === 'denied'}
                    <p class="mt-1.5 text-xs leading-relaxed text-muted">
                      {$t.settings.general.accessibilityDenied}
                    </p>
                  {/if}
                  {#if permissions.accessibility !== 'granted'}
                    <div class="mt-3 flex gap-2">
                      <button type="button" class="btn-primary" on:click={requestPermissions}>{$t.settings.general.grantAccess}</button>
                      <button type="button" class="btn-secondary" on:click={refreshPermissions}>{$t.settings.general.recheck}</button>
                    </div>
                  {/if}
                  {#if permissionError}
                    <p class="field-error" role="alert">{permissionError}</p>
                  {/if}
                </div>
              </div>
            </section>
          {:else if permissionError}
            <p class="field-error" role="alert">{permissionError}</p>
          {/if}
        {:else if section === 'privacy'}
          <h2 class="group-label mb-2 px-1">{$t.settings.groups.capture}</h2>
          <section class="card mb-6 divide-y divide-line">
            <SettingRow
              id="ignore_sensitive"
              label={$t.settings.privacy.ignorePasswords}
              description={IS_MAC || IS_WINDOWS
                ? $t.settings.privacy.ignorePasswordsDesc
                : $t.settings.privacy.ignorePasswordsLinuxDesc}
            >
              <Switch
                slot="control"
                id="ignore_sensitive"
                describedby="ignore_sensitive-desc"
                checked={draft.ignore_sensitive}
                on:change={(e) => toggle('ignore_sensitive', e.detail)}
              />
            </SettingRow>
            <SettingRow id="capture_images" label={$t.settings.privacy.captureImages} description={$t.settings.privacy.captureImagesDesc}>
              <Switch
                slot="control"
                id="capture_images"
                describedby="capture_images-desc"
                checked={draft.capture_images}
                on:change={(e) => toggle('capture_images', e.detail)}
              />
            </SettingRow>
            <div class="px-4 py-3.5">
              <label for="excluded_app_input" class="block text-sm font-medium text-fg">{$t.settings.privacy.excludedApps}</label>
              <p class="mt-0.5 text-xs leading-relaxed text-muted">
                {#if IS_MAC}
                  {$t.settings.privacy.excludedAppsMacBefore}
                  <code class="rounded-sm bg-fg/6 px-1 text-[11px] text-fg-2">com.1password.1password</code>{$t.settings.privacy.excludedAppsAfter}
                {:else if IS_WINDOWS}
                  {$t.settings.privacy.excludedAppsWinBefore}
                  <code class="rounded-sm bg-fg/6 px-1 text-[11px] text-fg-2">KeePass.exe</code>{$t.settings.privacy.excludedAppsAfter}
                {:else}
                  {$t.settings.privacy.excludedAppsLinuxDesc}
                {/if}
              </p>
              {#if draft.excluded_apps.length > 0}
                <ul class="mt-3 divide-y divide-line overflow-hidden rounded-lg border border-line" aria-label={$t.settings.privacy.excludedApps}>
                  {#each draft.excluded_apps as app}
                    <li class="flex items-center gap-2 bg-fg/1.5 py-1 pl-3 pr-1">
                      <Icon name="shield" size={14} class="shrink-0 text-subtle" />
                      <span class="min-w-0 flex-1 truncate font-mono text-xs text-fg">{app}</span>
                      <button
                        type="button"
                        class="icon-btn-sm hover:bg-danger/10 hover:text-danger"
                        title={$t.settings.privacy.removeApp(app)}
                        aria-label={$t.settings.privacy.removeApp(app)}
                        on:click={() => removeExcludedApp(app)}
                      >
                        <Icon name="x" size={14} />
                      </button>
                    </li>
                  {/each}
                </ul>
              {/if}
              <form class="mt-3 flex gap-2" on:submit|preventDefault={addExcludedApp}>
                <input
                  id="excluded_app_input"
                  type="text"
                  class="input font-mono text-xs {fieldErrors.excluded_apps ? 'input-invalid' : ''}"
                  placeholder={IS_WINDOWS ? 'example.exe' : 'com.example.app'}
                  autocapitalize="off"
                  autocomplete="off"
                  spellcheck="false"
                  bind:value={newExcludedApp}
                  on:input={() => (fieldErrors = { ...fieldErrors, excluded_apps: undefined })}
                />
                <button type="submit" class="btn-secondary" disabled={!newExcludedApp.trim()}>
                  <Icon name="plus" size={14} /> {$t.common.add}
                </button>
              </form>
              {#if fieldErrors.excluded_apps}
                <p class="field-error" role="alert">{fieldErrors.excluded_apps}</p>
              {/if}
            </div>
          </section>

          <h2 class="group-label mb-2 px-1">{$t.settings.groups.privacyLock}</h2>
          <section class="card divide-y divide-line">
            <SettingRow
              id="app_lock"
              label={IS_WINDOWS ? $t.settings.privacy.appLockWin : $t.settings.privacy.appLockOther}
              error={fieldErrors.app_lock}
              disabled={!$lockState.supported && !draft.app_lock}
            >
              <svelte:fragment slot="description">
                {#if $lockState.supported}
                  {$t.settings.privacy.appLockSupportedDesc}
                {:else if IS_WINDOWS}
                  {$t.settings.privacy.appLockWinUnsupported}
                {:else}
                  {$t.settings.privacy.appLockOtherUnsupported}
                {/if}
              </svelte:fragment>
              <Switch
                slot="control"
                id="app_lock"
                describedby="app_lock-desc"
                disabled={!$lockState.supported && !draft.app_lock}
                checked={draft.app_lock}
                on:change={(e) => toggle('app_lock', e.detail)}
              />
            </SettingRow>
            <SettingRow
              id="lock_after_minutes"
              label={$t.settings.privacy.lockAfter}
              description={$t.settings.privacy.lockAfterDesc}
              error={fieldErrors.lock_after_minutes}
              disabled={!draft.app_lock}
            >
              <select
                slot="control"
                id="lock_after_minutes"
                class="input w-56"
                aria-describedby="lock_after_minutes-desc"
                disabled={!draft.app_lock}
                bind:value={draft.lock_after_minutes}
                on:change={(e) => commit('lock_after_minutes', Number(e.currentTarget.value))}
              >
                {#each lockDelays as [minutes, label]}
                  <option value={minutes}>{label}</option>
                {/each}
              </select>
            </SettingRow>
          </section>
        {:else if section === 'retention'}
          <section class="card mb-6 divide-y divide-line">
            <SettingRow
              id="max_items"
              label={$t.settings.retention.maxItems}
              description={$t.settings.retention.maxItemsDesc}
              error={fieldErrors.max_items}
            >
              <input
                slot="control"
                id="max_items"
                type="number"
                class="input w-28 text-right tabular-nums {fieldErrors.max_items ? 'input-invalid' : ''}"
                aria-describedby="max_items-desc"
                min="10"
                max="100000"
                step="1"
                bind:value={draft.max_items}
                on:change={(e) => commitNumber('max_items', e.currentTarget.value)}
              />
            </SettingRow>
            <SettingRow
              id="auto_cleanup_days"
              label={$t.settings.retention.autoCleanupDays}
              description={$t.settings.retention.autoCleanupDaysDesc}
              error={fieldErrors.auto_cleanup_days}
            >
              <div slot="control" class="flex items-center gap-2">
                <input
                  id="auto_cleanup_days"
                  type="number"
                  class="input w-20 text-right tabular-nums {fieldErrors.auto_cleanup_days ? 'input-invalid' : ''}"
                  aria-describedby="auto_cleanup_days-desc"
                  min="0"
                  max="3650"
                  step="1"
                  bind:value={draft.auto_cleanup_days}
                  on:change={(e) => commitNumber('auto_cleanup_days', e.currentTarget.value)}
                />
                <span class="text-sm text-muted">{$t.settings.retention.daysUnit}</span>
              </div>
            </SettingRow>
          </section>
          {#if $stats}
            <div class="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-sm text-muted">
              <Icon name="archive" size={16} class="shrink-0 text-subtle" />
              <span>
                {$t.settings.retention.currentlyStoredBefore}
                <span class="font-medium text-fg">{formatNumber($stats.total_items, $language)}</span>
                {$t.common.itemsNoun($stats.total_items)} ·
                <span class="font-medium text-fg">{formatBytes($stats.total_size_bytes, $language)}</span>{$t.settings.retention.currentlyStoredAfter}
              </span>
            </div>
          {/if}
        {:else if section === 'appearance'}
          <section class="card divide-y divide-line">
            <div class="flex items-center justify-between gap-6 px-4 py-3.5">
              <div>
                <p id="theme-label" class="text-sm font-medium text-fg">{$t.settings.appearance.theme}</p>
                <p class="mt-0.5 text-xs text-muted">{$t.settings.appearance.themeDesc}</p>
              </div>
              <div
                class="flex shrink-0 rounded-lg border border-line bg-fg/4 p-0.5"
                role="radiogroup"
                aria-labelledby="theme-label"
              >
                {#each themes as [value, label]}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={draft.theme === value}
                    class="focus-ring h-7 rounded-md px-3 text-xs font-medium transition-colors {draft.theme === value
                      ? 'bg-surface text-fg shadow-xs dark:bg-hover'
                      : 'text-muted hover:text-fg'}"
                    on:click={() => setTheme(value)}
                  >
                    {label}
                  </button>
                {/each}
              </div>
            </div>
            <SettingRow id="compact_mode" label={$t.settings.appearance.compactMode} description={$t.settings.appearance.compactModeDesc}>
              <Switch
                slot="control"
                id="compact_mode"
                describedby="compact_mode-desc"
                checked={draft.compact_mode}
                on:change={(e) => toggle('compact_mode', e.detail)}
              />
            </SettingRow>
            <SettingRow id="show_timestamps" label={$t.settings.appearance.showTimestamps} description={$t.settings.appearance.showTimestampsDesc}>
              <Switch
                slot="control"
                id="show_timestamps"
                describedby="show_timestamps-desc"
                checked={draft.show_timestamps}
                on:change={(e) => toggle('show_timestamps', e.detail)}
              />
            </SettingRow>
            <SettingRow
              id="items_per_page"
              label={$t.settings.appearance.itemsPerPage}
              description={$t.settings.appearance.itemsPerPageDesc}
              error={fieldErrors.items_per_page}
            >
              <input
                slot="control"
                id="items_per_page"
                type="number"
                class="input w-24 text-right tabular-nums {fieldErrors.items_per_page ? 'input-invalid' : ''}"
                aria-describedby="items_per_page-desc"
                min="10"
                max="200"
                step="1"
                bind:value={draft.items_per_page}
                on:change={(e) => commitNumber('items_per_page', e.currentTarget.value)}
              />
            </SettingRow>
          </section>
        {:else if section === 'shortcuts'}
          <section class="card mb-6">
            <SettingRow id="global_hotkey" label={$t.settings.shortcuts.globalHotkey} error={fieldErrors.global_hotkey}>
              <svelte:fragment slot="description">
                {$t.settings.shortcuts.globalHotkeyBefore} <code class="rounded-sm bg-fg/6 px-1 text-[11px] text-fg-2"
                  >CmdOrCtrl+Shift+V</code
                >
                {$t.settings.shortcuts.globalHotkeyOr} <code class="rounded-sm bg-fg/6 px-1 text-[11px] text-fg-2">Alt+Space</code>{$t.settings.shortcuts.globalHotkeyAfter}
              </svelte:fragment>
              <input
                slot="control"
                id="global_hotkey"
                type="text"
                class="input w-48 font-mono text-xs {fieldErrors.global_hotkey ? 'input-invalid' : ''}"
                aria-describedby="global_hotkey-desc"
                placeholder={$t.settings.shortcuts.disabledPlaceholder}
                autocapitalize="off"
                autocomplete="off"
                spellcheck="false"
                bind:value={draft.global_hotkey}
                on:change={(e) => commit('global_hotkey', e.currentTarget.value.trim())}
              />
              <div class="mt-3 flex items-center gap-2 rounded-lg border border-dashed border-line bg-fg/2 px-3 py-2.5">
                <span class="text-xs text-muted">{$t.settings.shortcuts.shortcutPreview}</span>
                {#if hotkeyPreview.length}
                  <Keys keys={hotkeyPreview} />
                {:else}
                  <span class="text-xs text-subtle">{$t.settings.shortcuts.off}</span>
                {/if}
              </div>
            </SettingRow>
          </section>

          <h2 class="group-label mb-2 px-1">{$t.settings.groups.quickPickerKeys}</h2>
          <section class="card mb-6 divide-y divide-line text-sm">
            {#each pickerKeys as [keys, text]}
              <div class="flex items-center justify-between gap-4 px-4 py-2.5">
                <span class="text-fg-2">{text}</span>
                <Keys {keys} />
              </div>
            {/each}
          </section>

          <h2 class="group-label mb-2 px-1">{$t.settings.groups.windowKeys}</h2>
          <section class="card divide-y divide-line text-sm">
            {#each windowKeys as [keys, text]}
              <div class="flex items-center justify-between gap-4 px-4 py-2.5">
                <span class="text-fg-2">{text}</span>
                <Keys {keys} />
              </div>
            {/each}
          </section>
        {:else if section === 'updates'}
          <section class="card mb-4 divide-y divide-line">
            <SettingRow
              id="check_for_updates"
              label={$t.settings.updates.checkForUpdates}
              description={$t.settings.updates.checkForUpdatesDesc}
            >
              <Switch
                slot="control"
                id="check_for_updates"
                describedby="check_for_updates-desc"
                checked={draft.check_for_updates}
                on:change={(e) => toggle('check_for_updates', e.detail)}
              />
            </SettingRow>
            <SettingRow
              id="auto_install_updates"
              label={$t.settings.updates.autoInstallUpdates}
              description={IS_WINDOWS
                ? $t.settings.updates.autoInstallWinDesc
                : $t.settings.updates.autoInstallOtherDesc}
              disabled={!draft.check_for_updates}
            >
              <Switch
                slot="control"
                id="auto_install_updates"
                describedby="auto_install_updates-desc"
                disabled={!draft.check_for_updates}
                checked={draft.auto_install_updates}
                on:change={(e) => toggle('auto_install_updates', e.detail)}
              />
            </SettingRow>
          </section>
          <div class="flex flex-wrap items-center gap-3">
            <button type="button" class="btn-secondary" on:click={openUpdater}>
              <Icon name="download" size={14} /> {$t.settings.updates.checkNow}
            </button>
            {#if version}<span class="text-xs text-muted">{$t.settings.updates.currentVersion(version)}</span>{/if}
          </div>
          {#if updaterError}
            <p class="field-error" role="alert">{updaterError}</p>
          {/if}
        {:else if section === 'about'}
          <section class="card clip-overflow relative mb-6 p-6">
            <div
              class="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgb(var(--c-accent)/0.18),transparent_65%)]"
              aria-hidden="true"
            ></div>
            <div class="relative flex items-center gap-4">
              <img src={appIcon} alt="" class="h-16 w-16 drop-shadow-lg" draggable="false" />
              <div>
                <h2 class="text-lg font-semibold text-fg">{$t.common.appName}</h2>
                <p class="text-sm text-muted">
                  {$t.settings.about.version(version)} · {$buildInfo.edition === 'app_store'
                    ? $t.settings.about.macAppStore
                    : $t.settings.about.directDownload}
                </p>
              </div>
            </div>
            <p class="relative mt-4 text-sm text-fg-2">
              {$t.settings.about.tagline}
            </p>
          </section>

          <h2 class="group-label mb-2 px-1">{$t.settings.groups.links}</h2>
          <section class="card mb-6 divide-y divide-line">
            {#each links as [label, display, url]}
              <div class="flex items-center gap-3 px-4 py-2.5">
                <Icon name="link" size={15} class="shrink-0 text-subtle" />
                <span class="w-40 shrink-0 text-sm text-fg">{label}</span>
                <span class="min-w-0 flex-1 select-text truncate font-mono text-xs text-muted">{display}</span>
                <button type="button" class="btn-ghost" aria-label={$t.settings.about.openAria(label)} on:click={() => openLink(url)}>
                  {$t.common.open} <Icon name="external" size={13} />
                </button>
              </div>
            {/each}
            <div class="flex items-center gap-3 px-4 py-2.5">
              <span class="min-w-0 flex-1 text-sm text-fg-2">{$t.settings.about.starText}</span>
              <button type="button" class="btn-ghost" aria-label={$t.settings.about.starAria} on:click={() => openLink(REPO_URL)}>
                {$t.settings.about.starButton} <Icon name="external" size={13} />
              </button>
            </div>
          </section>

          <h2 class="group-label mb-2 px-1">{$t.settings.groups.reset}</h2>
          <section class="card">
            <SettingRow
              id="reset_settings"
              label={$t.settings.about.resetLabel}
              description={$t.settings.about.resetDesc}
            >
              <button slot="control" id="reset_settings" type="button" class="btn-secondary text-danger" on:click={() => (confirmingReset = true)}>
                {$t.settings.about.resetButton}
              </button>
            </SettingRow>
          </section>
        {/if}
      </div>
    </div>
  </AppShell>

  <ConfirmDialog
    open={confirmingReset}
    title={$t.settings.about.resetConfirmTitle}
    message={$t.settings.about.resetConfirmMessage}
    confirmLabel={$t.settings.about.resetConfirmButton}
    on:confirm={reset}
    on:cancel={() => (confirmingReset = false)}
  />
{/if}
