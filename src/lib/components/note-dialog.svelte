<script lang="ts">
  import { StickyNote } from "@lucide/svelte";
  import { Button, Dialog, Textarea } from "kosui";

  interface Props {
    open: boolean;
    text: string;
    /** What the note is for and who sees it. */
    hint: string;
    placeholder: string;
    /** Whether it can't be saved empty. */
    required?: boolean;
    onsave: (note: string) => void;
  }

  let {
    open = $bindable(),
    text = $bindable(),
    hint,
    placeholder,
    required = false,
    onsave,
  }: Props = $props();

  const id = $props.id();
</script>

<Dialog bind:open icon={StickyNote} title="Note">
  <div class="flex flex-col gap-3">
    <p id="{id}-hint">
      {hint} Markdown works: # heading, - list, **bold**.
    </p>
    <Textarea
      bind:value={text}
      rows={8}
      {placeholder}
      aria-label="Note"
      aria-describedby="{id}-hint"
      class="w-full"
    />
  </div>
  {#snippet actions(select)}
    <Button variant="plain" onclick={() => select(undefined)}>Cancel</Button>
    <Button
      variant="filled"
      disabled={required && !text.trim()}
      onclick={() => {
        onsave(text.trim());
        select(undefined);
      }}>Save</Button
    >
  {/snippet}
</Dialog>
