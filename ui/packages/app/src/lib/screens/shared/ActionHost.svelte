<script lang="ts">
  import { Button, Modal } from '@peacock/ui-kit';
  import type { ActionValues, FieldValue, FormField } from '$lib/proposed/plan';
  import type { ActionFlow } from '$lib/stores/actionFlow.svelte';
  import { plain } from '$lib/stores/privacy.svelte';
  import DraftEditor from './DraftEditor.svelte';
  import FormFields from './FormFields.svelte';
  import PlanView from './PlanView.svelte';

  let { flow }: { flow: ActionFlow } = $props();

  let values = $state<ActionValues>({});
  let opened: FormField[] | null = null;

  $effect(() => {
    const fields = flow.form?.fields ?? null;
    if (fields === opened) return;
    opened = fields;
    values = Object.fromEntries((fields ?? []).map(field => [field.id, field.value]));
  });

  const generalError = $derived(
    flow.form && flow.previewError && !flow.form.fields.some(f => f.id === flow.previewError?.field)
      ? flow.previewError.message
      : null,
  );

  function closeForm() {
    if (flow.form) flow.close();
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    flow.submitForm(values);
  }
</script>

<Modal
  open={flow.form !== null}
  title={flow.form ? plain(flow.form.title) : ''}
  onclose={closeForm}
>
  {#if flow.form}
    <form class="form" onsubmit={submit} aria-label={plain(flow.form.title)}>
      <FormFields
        fields={flow.form.fields}
        {values}
        problems={flow.previewError?.field
          ? [{ field: flow.previewError.field, message: flow.previewError.message }]
          : []}
        onchange={(id: string, value: FieldValue) => {
          values = { ...values, [id]: value };
        }}
      />
      {#if generalError}<p class="sn-error" role="alert">{generalError}</p>{/if}
      <div class="buttons">
        <Button variant="ghost" onclick={flow.close}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={flow.busy}>Preview</Button>
      </div>
    </form>
  {/if}
</Modal>

<Modal
  open={flow.draft !== null && !flow.draftInline && flow.plan === null && flow.result === null}
  title={flow.draft ? plain(flow.draft.title) : ''}
  onclose={flow.closeDraft}
>
  {#if flow.draft && !flow.draftInline}<DraftEditor draft={flow.draft} />{/if}
</Modal>

<PlanView {flow} />

<style>
  .form {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
