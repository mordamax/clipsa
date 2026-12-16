<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import { invoke } from '@tauri-apps/api/core';
  import appIcon from '../../../src-tauri/icons/128x128@2x.png';
  import Icon from './Icon.svelte';
  import Keys from './Keys.svelte';
  import { SUPPORTED_LANGUAGES, t } from '#lib/i18n/index.ts';
  import { buildInfo, buildInfoLoaded, ensureBuildInfo } from '#lib/stores/build.ts';
  import { handleLockedError } from '#lib/stores/lock.ts';
  import { settings, updateSettings } from '#lib/stores/settings.ts';
  import type { Permissions } from '#lib/types/clipboard.ts';
  import type { Language } from '#lib/types/settings.ts';
  import { errorMessage } from '#lib/utils/errors.ts';
  import { IS_MAC, IS_WINDOWS, MOD_KEY, hotkeyParts } from '#lib/utils/format.ts';

  /** No default: the user explicitly decides whether Clipsa may go online. */
  let updates: 'yes' | 'no' | null = null;
  let permissions: Permissions | null = null;
  let saving = false;
  /** The last attempt to create the key failed; the button offers a retry. */
  let keyFailed = false;
  let errorText = '';
  let step = 0;
  let heading: HTMLHeadingElement;

  /** Only direct-download builds have an updater to ask about. */
  $: canFinish = $buildInfoLoaded && (!$buildInfo.self_update || updates !== null);
  $: askAccessibility = permissions !== null && permissions.accessibility !== 'not_required';
  /** The choices step only exists when there is something to set up. */
  $: setupStep = askAccessibility || $buildInfo.self_update ? 2 : -1;
  /** The encryption key step is always last: the key is created only there. */
  $: stepCount = setupStep === -1 ? 3 : 4;
  $: if (step > stepCount - 1) step = stepCount - 1;
  $: last = step === stepCount - 1;
  $: canContinue = step !== setupStep || canFinish;
  $: appStore = $buildInfo.edition === 'app_store';

  const POINT_ICONS = ['lock', 'shield', 'sliders'] as const;

  $: points = $t.onboarding.points;
  $: languages = [['system', $t.settings.language.system], ...SUPPORTED_LANGUAGES] as [Language, string][];
  $: updateChoices = [
    ['yes', $t.onboarding.updateYes],
    ['no', $t.onboarding.updateNo]
  ] as ['yes' | 'no', string][];

  function setLanguage(lang: Language) {
    if (lang !== $settings.language) updateSettings({ language: lang }).catch((err) => console.warn('Language change failed:', err));
  }

  async function refreshPermissions() {
    try {
      permissions = await invoke<Permissions>('check_permissions');
    } catch (err) {
      console.warn('Permission check failed:', err);
    }
  }

  async function requestPermissions() {
    try {
      permissions = await invoke<Permissions>('request_permissions');
    } catch (err) {
      errorText = errorMessage(err);
    }
  }

  async function go(next: number) {
    step = next;
    errorText = '';
    await tick();
    heading?.focus({ preventScroll: true });
  }

  /**
   * Create the encryption key (this is the first time Clipsa touches the
   * keychain), which also starts capturing, then remember that the welcome
   * screen is done.
   */
  async function finish() {
    if (!canFinish) return;
    saving = true;
    errorText = '';
    try {
      await invoke('set_up_encryption');
      keyFailed = false;
    } catch (err) {
      keyFailed = true;
      errorText = errorMessage(err);
      saving = false;
      return;
    }
    try {
      await updateSettings(
        $buildInfo.self_update
          ? { check_for_updates: updates === 'yes', onboarding_completed: true }
          : { onboarding_completed: true }
      );
    } catch (err) {
      if (!handleLockedError(err)) errorText = errorMessage(err);
    } finally {
      saving = false;
    }
  }

  // Re-check after the user returns from System Settings.
  const onFocus = () => refreshPermissions();
  onMount(() => {
    ensureBuildInfo();
    refreshPermissions();
    window.addEventListener('focus', onFocus);
  });
  onDestroy(() => window.removeEventListener('focus', onFocus));
</script>

<div class="clip-overflow relative flex min-h-screen items-center justify-center px-4 py-8">
  <div
    class="pointer-events-none absolute -left-40 -top-40 h-136 w-136 rounded-full bg-[radial-gradient(circle,rgb(var(--c-accent)/0.18),transparent_65%)]"
    aria-hidden="true"
  ></div>
  <div
    class="pointer-events-none absolute -bottom-48 -right-40 h-136 w-136 rounded-full bg-[radial-gradient(circle,rgb(var(--c-cyan)/0.13),transparent_65%)]"
    aria-hidden="true"
  ></div>

  <section class="panel relative w-full max-w-120 p-7" aria-label={$t.onboarding.sectionAria}>
    <div class="flex items-center justify-between">
      <img src={appIcon} alt="" class="h-11 w-11 drop-shadow-lg" draggable="false" />
      <ol class="flex items-center gap-1.5" aria-label={$t.onboarding.progressAria}>
        {#each Array(stepCount) as _, index}
          <li
            class="h-1.5 rounded-full transition-all duration-300 {index === step
              ? 'w-5 bg-accent'
              : index < step
                ? 'w-1.5 bg-accent/60'
                : 'w-1.5 bg-fg/15'}"
            aria-current={index === step ? 'step' : undefined}
          >
            <span class="sr-only">{$t.onboarding.stepOf(index + 1, stepCount)}</span>
          </li>
        {/each}
      </ol>
    </div>

    {#if step === 0}
      <div class="mt-6 flex items-center justify-between gap-3">
        <p class="eyebrow">{$t.onboarding.step0Eyebrow}</p>
        <div
          class="flex shrink-0 rounded-lg border border-line bg-fg/4 p-0.5"
          role="radiogroup"
          aria-label={$t.settings.language.label}
        >
          {#each languages as [value, label]}
            <button
              type="button"
              role="radio"
              aria-checked={$settings.language === value}
              class="focus-ring h-6 rounded-md px-2 text-xs font-medium transition-colors {$settings.language === value
                ? 'bg-surface text-fg shadow-xs dark:bg-hover'
                : 'text-muted hover:text-fg'}"
              on:click={() => setLanguage(value)}
            >
              {label}
            </button>
          {/each}
        </div>
      </div>
      <h1 bind:this={heading} tabindex="-1" class="mt-1.5 text-2xl font-semibold tracking-tight text-fg outline-hidden">
        {$t.onboarding.step0Title}
      </h1>
      <p class="mt-2 text-sm text-muted">
        {$t.onboarding.step0Desc}
      </p>
      <ul class="mt-5 space-y-3">
        {#each points as point, i}
          <li class="flex gap-3">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent-text dark:bg-accent/20">
              <Icon name={POINT_ICONS[i]} size={16} />
            </span>
            <span>
              <span class="block text-sm font-medium text-fg">{point.title}</span>
              <span class="block text-xs text-muted">{point.text}</span>
            </span>
          </li>
        {/each}
      </ul>
    {:else if step === 1}
      <p class="eyebrow mt-6">{$t.onboarding.step1Eyebrow}</p>
      <h1 bind:this={heading} tabindex="-1" class="mt-1.5 text-2xl font-semibold tracking-tight text-fg outline-hidden">
        {$t.onboarding.step1Title}
      </h1>
      {#if $settings.global_hotkey}
        <div class="mt-5 flex items-center justify-center gap-1.5 rounded-xl border border-line bg-fg/3 py-6">
          {#each hotkeyParts($settings.global_hotkey) as key}
            <kbd class="kbd h-11 min-w-11 rounded-lg px-2.5 text-lg">{key}</kbd>
          {/each}
        </div>
        <p class="mt-3 text-sm text-muted">
          {$t.onboarding.step1WithHotkey}
        </p>
      {:else}
        <p class="mt-3 text-sm text-muted">
          {$t.onboarding.step1NoHotkey}
        </p>
      {/if}
      <dl class="mt-4 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-sm">
        <dt><Keys keys={['↵']} label={$t.picker.enterLabel} /></dt>
        <dd class="text-fg-2">{$buildInfo.auto_paste ? $t.settings.shortcuts.keyPaste : $t.settings.shortcuts.keyCopyThenV}</dd>
        <dt><Keys keys={['⇧', '↵']} label={$t.picker.shiftEnterLabel} /></dt>
        <dd class="text-fg-2">{$settings.paste_plain_text ? $t.onboarding.keyShiftKeep : $t.onboarding.keyShiftPlain}</dd>
        <dt><Keys keys={[MOD_KEY, '1–9']} label={$t.onboarding.modOneToNineLabel(MOD_KEY)} /></dt>
        <dd class="text-fg-2">{$buildInfo.auto_paste ? $t.settings.shortcuts.keyPasteNth : $t.settings.shortcuts.keyCopyNth}</dd>
      </dl>
      <p class="mt-4 text-xs text-subtle">
        {$t.onboarding.trayNote}
      </p>
    {:else if step === setupStep}
      <p class="eyebrow mt-6">{$t.onboarding.step2Eyebrow}</p>
      <h1 bind:this={heading} tabindex="-1" class="mt-1.5 text-2xl font-semibold tracking-tight text-fg outline-hidden">
        {$t.onboarding.step2Title}
      </h1>

      {#if askAccessibility && permissions}
        <div class="mt-5 rounded-xl border border-line p-4">
          <div class="flex items-start gap-3">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent-text dark:bg-accent/20">
              <Icon name="paste" size={16} />
            </span>
            <div class="min-w-0 flex-1">
              <h2 class="text-sm font-medium text-fg">
                {$t.onboarding.accessibilityTitle} <span class="font-normal text-subtle">{$t.onboarding.accessibilityOptional}</span>
              </h2>
              <p class="mt-0.5 text-xs text-muted">
                {$t.onboarding.accessibilityDesc}
              </p>
              <div class="mt-3">
                {#if permissions.accessibility === 'granted'}
                  <span class="badge-success"><Icon name="check" size={12} /> {$t.onboarding.accessibilityGranted}</span>
                {:else}
                  <button type="button" class="btn-secondary" on:click={requestPermissions}>{$t.onboarding.allowAccessibility}</button>
                {/if}
              </div>
            </div>
          </div>
        </div>
      {/if}

      {#if $buildInfo.self_update}
        <fieldset class="mt-4">
          <legend class="text-sm font-medium text-fg">{$t.onboarding.updatesLegend}</legend>
          <p class="mt-0.5 text-xs text-muted">
            {$t.onboarding.updatesDesc}
          </p>
          <div class="mt-3 grid grid-cols-2 gap-2">
            {#each updateChoices as [value, label]}
              <label
                class="flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition-colors {updates === value
                  ? 'border-accent/60 bg-accent/8 text-fg'
                  : 'border-line text-fg-2 hover:border-line-strong'}"
              >
                <input type="radio" class="radio" name="updates" {value} bind:group={updates} />
                {label}
              </label>
            {/each}
          </div>
        </fieldset>
      {/if}
    {:else}
      <p class="eyebrow mt-6">{$t.onboarding.step3Eyebrow}</p>
      <h1 bind:this={heading} tabindex="-1" class="mt-1.5 text-2xl font-semibold tracking-tight text-fg outline-hidden">
        {$t.onboarding.step3Title}
      </h1>
      <p class="mt-2 text-sm text-muted">
        {$t.onboarding.step3Intro}
        {#if appStore}
          {$t.onboarding.step3KeyAppStore}
        {:else if IS_MAC}
          {$t.onboarding.step3KeyMac}
        {:else if IS_WINDOWS}
          {$t.onboarding.step3KeyWin}
        {:else}
          {$t.onboarding.step3KeyLinux}
        {/if}
        {$t.onboarding.step3NoUpload}
      </p>
      {#if IS_MAC && !appStore}
        <div class="mt-5 flex items-start gap-3 rounded-xl border border-line p-4">
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent-text dark:bg-accent/20">
            <Icon name="lock" size={16} />
          </span>
          <p class="text-xs text-muted">
            {$t.onboarding.step3MacBefore}
            <span class="font-medium text-fg">{$t.onboarding.step3MacAlwaysAllow}</span>{$t.onboarding.step3MacAfter}
          </p>
        </div>
      {:else if !IS_MAC && !IS_WINDOWS}
        <div class="mt-5 flex items-start gap-3 rounded-xl border border-line p-4">
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent-text dark:bg-accent/20">
            <Icon name="lock" size={16} />
          </span>
          <p class="text-xs text-muted">
            {$t.onboarding.step3LinuxHint}
          </p>
        </div>
      {/if}
      <p class="mt-4 text-xs text-subtle">{$t.onboarding.step3Footer}</p>
    {/if}

    {#if errorText}
      <p class="notice-danger mt-4" role="alert">
        <Icon name="alert" size={14} class="mt-0.5 shrink-0 text-danger" />
        <span>
          {#if keyFailed}
            {$t.onboarding.keyFailedText}
            {#if IS_MAC && !appStore}{$t.onboarding.keyFailedMac}{/if}
            <span class="mt-1 block text-2xs opacity-80">{$t.onboarding.detailsPrefix} {errorText}</span>
          {:else}
            {errorText}
          {/if}
        </span>
      </p>
    {/if}

    <div class="mt-7 flex items-center gap-2">
      {#if step > 0}
        <button type="button" class="btn-ghost" disabled={saving} on:click={() => go(step - 1)}>{$t.common.back}</button>
      {/if}
      <span class="ml-auto"></span>
      {#if last}
        <button type="button" class="btn-primary" disabled={!canFinish || saving} on:click={finish}>
          {saving ? $t.onboarding.settingUp : keyFailed ? $t.onboarding.tryAgain : $t.onboarding.createKeyAndStart}
        </button>
      {:else}
        <button type="button" class="btn-primary" disabled={!canContinue} on:click={() => go(step + 1)}>
          {$t.common.continue} <Icon name="chevron-right" size={14} />
        </button>
      {/if}
    </div>
    {#if step === setupStep && $buildInfo.self_update && updates === null}
      <p class="mt-2 text-right text-2xs text-subtle">{$t.onboarding.chooseUpdatesHint}</p>
    {/if}
  </section>
</div>
