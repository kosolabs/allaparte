import { resolve } from "$app/paths";
import { yourLibraryId } from "#lib/your-library.js";
import { redirect } from "@sveltejs/kit";

export function load() {
  redirect(307, resolve("/e/[ensemble]", { ensemble: yourLibraryId() }));
}
