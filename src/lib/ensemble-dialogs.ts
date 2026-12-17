import { goto } from "$app/navigation";
import { resolve } from "$app/paths";
import { LogIn, Plus } from "@lucide/svelte";
import type { Dialogs } from "kosui";
import { createEnsemble } from "./ensemble.js";
import { ensembleOfLink } from "./ensemble-link.js";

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

/** Asks for an ensemble's link and opens it, which joins it. */
export async function joinEnsemble(dialogs: Dialogs) {
  const link = await dialogs.prompt({
    icon: LogIn,
    title: "Join ensemble",
    message: "Paste the link someone shared with you.",
    input: { placeholder: "Link" },
    acceptText: "Join",
  });
  if (!link?.trim()) return;
  const ensemble = ensembleOfLink(link);
  if (!ensemble) {
    await dialogs.alert({
      title: "That isn't an ensemble's link",
      message: "Ask for the link that Share shows in the ensemble.",
    });
    return;
  }
  await goto(resolve("/e/[ensemble]", { ensemble }));
}
