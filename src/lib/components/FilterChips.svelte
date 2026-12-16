<script lang="ts" generics="T extends string">
  import { createEventDispatcher } from 'svelte';
  import { t } from '#lib/i18n/index.ts';

  /** [value, label] pairs; the selected value is bound. */
  export let options: [T, string][];
  export let value: T;
  export let label: string | undefined = undefined;
  /** Keep keyboard focus where it was (the picker's search field). */
  export let focusable = true;

  const dispatch = createEventDispatcher<{ change: T }>();

  function choose(next: T) {
    if (next === value) return;
    value = next;
    dispatch('change', next);
  }
</script>

<div class="flex min-w-0 items-center gap-1" role="group" aria-label={label ?? $t.search.filterByType}>
  {#each options as [option, text]}
    <button
      type="button"
      class="chip"
      aria-pressed={value === option}
      tabindex={focusable ? 0 : -1}
      on:mousedown={(e) => !focusable && e.preventDefault()}
      on:click={() => choose(option)}
    >
      {text}
    </button>
  {/each}
</div>
