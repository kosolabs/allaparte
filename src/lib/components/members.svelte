<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { leaveEnsemble } from "#lib/ensemble.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import type { Member } from "#lib/members.js";
  import { UserMinus } from "@lucide/svelte";
  import { Button, getDialogs } from "kosui";

  const { id, name, library, yours, member: you } = getEnsembleSession();
  const dialogs = getDialogs();

  async function remove(member: Member) {
    const leaving = member.id === you.id;
    const confirmed = await dialogs.confirm({
      icon: UserMinus,
      title: leaving ? `Leave ${name}?` : `Remove ${member.name}?`,
      message: leaving
        ? "Its pieces stay in your library. Opening its link again joins it again."
        : "Their part choices go with them. Opening the ensemble again joins them again.",
      acceptText: leaving ? "Leave" : "Remove",
    });
    if (!confirmed) return;
    if (leaving) {
      await leaveEnsemble(yours, id, library);
      await goto(resolve("/"));
    } else {
      library.members.remove(member.id);
    }
  }
</script>

<ul class="flex flex-col gap-2">
  {#each library.members.all as member (member.id)}
    <li class="flex items-center gap-2 rounded-lg border">
      <span class="grow p-3">
        {member.name}
        {#if member.id === you.id}
          <span class="text-sm opacity-70">(you)</span>
        {/if}
      </span>
      <Button
        icon={UserMinus}
        variant="plain"
        aria-label={member.id === you.id ? "Leave" : `Remove ${member.name}`}
        onclick={() => remove(member)}
      />
    </li>
  {/each}
</ul>
