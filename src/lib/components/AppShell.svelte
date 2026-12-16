<script lang="ts" module>
  import type { IconName } from './Icon.svelte';

  export type SettingsSection = 'general' | 'privacy' | 'retention' | 'appearance' | 'shortcuts' | 'updates' | 'about';

  export const SETTINGS_SECTIONS: { id: SettingsSection; icon: IconName }[] = [
    { id: 'general', icon: 'sliders' },
    { id: 'privacy', icon: 'shield' },
    { id: 'retention', icon: 'archive' },
    { id: 'appearance', icon: 'palette' },
    { id: 'shortcuts', icon: 'keyboard' },
    { id: 'updates', icon: 'download' },
    { id: 'about', icon: 'info' }
  ];
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import appIcon from '../../../src-tauri/icons/128x128@2x.png';
  import Icon from './Icon.svelte';
  import Switch from './Switch.svelte';
  import Toast from './Toast.svelte';
  import { language, t } from '#lib/i18n/index.ts';
  import { buildInfo, ensureBuildInfo } from '#lib/stores/build.ts';
  import { clipboardActions, stats } from '#lib/stores/clipboard.ts';
  import { handleLockedError, lockNow, lockState } from '#lib/stores/lock.ts';
  import { settings, settingsLoaded, updateSettings } from '#lib/stores/settings.ts';
  import { showToast } from '#lib/stores/toast.ts';
  import { errorMessage } from '#lib/utils/errors.ts';
  import { formatBytes, formatNumber } from '#lib/utils/format.ts';

  export let active: 'history' | 'pinned' | 'settings';
  /** Highlighted settings section (settings page only). */
  export let section: SettingsSection | null = null;

  let togglingMonitoring = false;
  let locking = false;

  $: sections = SETTINGS_SECTIONS.filter((entry) => entry.id !== 'updates' || $buildInfo.self_update);
  $: monitoring = $settings.enable_monitoring;

  async function setMonitoring(enabled: boolean) {
    togglingMonitoring = true;
    try {
      await updateSettings({ enable_monitoring: enabled });
    } catch (err) {
      if (!handleLockedError(err)) showToast(errorMessage(err), 'error');
    } finally {
      togglingMonitoring = false;
    }
  }

  async function lock() {
    locking = true;
    try {
      await lockNow();
    } catch (err) {
      showToast(errorMessage(err), 'error');
    } finally {
      locking = false;
    }
  }

  onMount(() => {
    ensureBuildInfo();
    if ($stats === null && !$lockState.locked) clipboardActions.loadStats();
  });

  const navClass = (current: boolean) =>
    `focus-ring flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition-colors ${
      current ? 'bg-fg/[0.07] text-fg dark:bg-fg/8' : 'text-fg-2 hover:bg-fg/4.5 hover:text-fg'
    }`;
</script>

<div class="flex h-screen min-h-0 overflow-hidden">
  <aside class="flex w-54 shrink-0 flex-col border-r border-line bg-sidebar" aria-label={$t.common.appName}>
    <div class="flex items-center gap-2.5 px-4 pb-4 pt-5">
      <img src={appIcon} alt="" class="h-8 w-8 drop-shadow-sm" draggable="false" />
      <div class="min-w-0">
        <p class="text-[15px] font-semibold leading-tight tracking-tight text-fg">{$t.common.appName}</p>
        <p class="truncate text-2xs text-muted">{$t.shell.subtitle}</p>
      </div>
    </div>

    <nav class="flex flex-col gap-0.5 px-2.5" aria-label={$t.shell.mainNavLabel}>
      <a href="/" class={navClass(active === 'history')} aria-current={active === 'history' ? 'page' : undefined}>
        <Icon name="history" size={16} class={active === 'history' ? 'text-accent-text' : 'text-muted'} />
        {$t.shell.history}
        {#if $stats}
          <span class="ml-auto text-2xs font-normal tabular-nums text-subtle">{formatNumber($stats.total_items, $language)}</span>
        {/if}
      </a>
      <a href="/?view=pinned" class={navClass(active === 'pinned')} aria-current={active === 'pinned' ? 'page' : undefined}>
        <Icon name="pin" size={16} class={active === 'pinned' ? 'text-accent-text' : 'text-muted'} />
        {$t.shell.pinned}
      </a>
      <a
        href="/settings"
        class={navClass(active === 'settings' && section === null)}
        aria-current={active === 'settings' ? 'page' : undefined}
      >
        <Icon name="settings" size={16} class={active === 'settings' ? 'text-accent-text' : 'text-muted'} />
        {$t.shell.settings}
      </a>
      {#if active === 'settings'}
        <ul class="mb-1 ml-[1.15rem] mt-0.5 flex flex-col gap-0.5 border-l border-line pl-2" aria-label={$t.shell.settingsSectionsLabel}>
          {#each sections as entry}
            <li>
              <a
                href="/settings?section={entry.id}"
                class="focus-ring flex h-7 items-center gap-2 rounded-md px-2 text-[12.5px] transition-colors {section === entry.id
                  ? 'bg-accent/10 font-medium text-accent-text dark:bg-accent/20'
                  : 'text-muted hover:bg-fg/4.5 hover:text-fg'}"
                aria-current={section === entry.id ? 'true' : undefined}
              >
                <Icon name={entry.icon} size={14} class="shrink-0" />
                <span class="truncate">{$t.sections[entry.id]}</span>
              </a>
            </li>
          {/each}
        </ul>
      {/if}
    </nav>

    <div class="mt-auto space-y-3 p-3">
      {#if $settingsLoaded}
        <div class="rounded-xl border border-line bg-surface p-3 dark:bg-surface/70">
          <div class="flex items-center gap-2">
            <span class="relative flex h-2 w-2" aria-hidden="true">
              {#if monitoring}
                <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-success/50 [animation-duration:2.4s]"></span>
              {/if}
              <span class="relative inline-flex h-2 w-2 rounded-full {monitoring ? 'bg-success' : 'bg-warning'}"></span>
            </span>
            <span id="monitoring-label" class="text-sm font-medium text-fg">{monitoring ? $t.shell.monitoring : $t.shell.paused}</span>
            <span class="ml-auto">
              <Switch
                size="sm"
                checked={monitoring}
                disabled={togglingMonitoring}
                labelledby="monitoring-label"
                describedby="monitoring-desc"
                on:change={(e) => setMonitoring(e.detail)}
              />
            </span>
          </div>
          <p id="monitoring-desc" class="mt-1 text-2xs text-muted">
            {monitoring ? $t.shell.monitoringOnDesc : $t.shell.monitoringOffDesc}
          </p>
        </div>
      {/if}

      <div class="flex items-center gap-2 px-1 text-2xs text-muted">
        <Icon name="lock" size={12} class="shrink-0 text-subtle" />
        <span class="truncate">
          {#if $stats}
            {$t.common.itemsCount($stats.total_items)} · {formatBytes($stats.total_size_bytes, $language)} · {$t.shell.encryptedSuffix}
          {:else}
            {$t.shell.encryptedOnDevice}
          {/if}
        </span>
      </div>

      {#if $settings.app_lock}
        <button type="button" class="btn-secondary w-full" disabled={locking} on:click={lock}>
          <Icon name="lock" size={14} /> {$t.shell.lockClipsa}
        </button>
      {/if}
    </div>
  </aside>

  <main class="flex min-w-0 flex-1 flex-col bg-canvas">
    <slot />
  </main>
</div>

<Toast />
