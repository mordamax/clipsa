<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import Modal from './Modal.svelte';
  import { t } from '#lib/i18n/index.ts';

  export let open = false;
  export let title: string;
  export let message: string;
  export let confirmLabel: string | undefined = undefined;
  export let danger = true;
  export let busy = false;

  const dispatch = createEventDispatcher<{ confirm: void; cancel: void }>();
</script>

<Modal {open} {title} description={message} on:close={() => !busy && dispatch('cancel')}>
  <div class="flex justify-end gap-2">
    <button type="button" class="btn-secondary" disabled={busy} data-autofocus on:click={() => dispatch('cancel')}>
      {$t.common.cancel}
    </button>
    <button type="button" class={danger ? 'btn-danger' : 'btn-primary'} disabled={busy} on:click={() => dispatch('confirm')}>
      {confirmLabel ?? $t.common.confirm}
    </button>
  </div>
</Modal>
