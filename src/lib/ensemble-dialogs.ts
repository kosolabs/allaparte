import { goto } from "$app/navigation";
import { resolve } from "$app/paths";
import { Plus } from "@lucide/svelte";
import type { Dialogs } from "kosui";
import { createEnsemble } from "./ensemble.js";

/** Asks for a name, starts the ensemble and opens it. */
export async function newEnsemble(dialogs: Dialogs) {
  const name = await dialogs.prompt({
    icon: Plus,
    title: "New ensemble",
    message: "What's it called? Everyone who opens its link joins it.",
    input: { placeholder: "Name" },
    acceptText: "Create",
  });
  if (!name?.trim()) return;
  const id = await createEnsemble(name.trim());
  await goto(resolve("/e/[ensemble]", { ensemble: id }));
}
