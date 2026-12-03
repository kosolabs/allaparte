<script lang="ts">
  import type { Member, Members } from "#lib/members.js";
  import { Button, Input } from "kosui";

  interface Props {
    members: Members;
    onchoose: (member: Member) => void;
  }

  const { members, onchoose }: Props = $props();

  let name = $state("");

  function add(event: SubmitEvent) {
    event.preventDefault();
    onchoose(members.add(name.trim()));
  }
</script>

<main class="mx-auto flex max-w-md flex-col gap-4 p-4">
  <h1 class="text-2xl">Who's playing?</h1>
  <ul class="flex flex-col gap-2">
    {#each members.all as member (member.id)}
      <li>
        <Button
          class="w-full"
          variant="outlined"
          onclick={() => onchoose(member)}
        >
          {member.name}
        </Button>
      </li>
    {/each}
  </ul>
  <form class="flex gap-2" onsubmit={add}>
    <Input
      class="grow"
      bind:value={name}
      placeholder="Your name"
      aria-label="Your name"
    />
    <Button type="submit" variant="filled" disabled={!name.trim()}>
      Add me
    </Button>
  </form>
</main>
