/** An ensemble as one of its members sees it. */
export interface Joined {
  name: string;
  memberId: string;
}

/**
 * Joins the ensemble, if this account hasn't yet, or `undefined` if no
 * ensemble has this ID. Offline, it's what the device last heard.
 */
export async function joinEnsemble(id: string): Promise<Joined | undefined> {
  const response = await fetch(`/api/ensembles/${id}/join`, {
    method: "POST",
  }).catch(() => undefined);
  if (response?.status === 404) return undefined;
  if (response?.ok) {
    const joined: Joined = await response.json();
    localStorage.setItem(joinedKey(id), JSON.stringify(joined));
    return joined;
  }
  const stored = localStorage.getItem(joinedKey(id));
  if (stored) return JSON.parse(stored);
  throw new Error("Connect to the internet to open this ensemble.");
}

/** For another account on the device, which will be another member. */
export function forgetEnsembles() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(joinedKey(""))) localStorage.removeItem(key);
  }
}

function joinedKey(id: string) {
  return `allaparte.ensemble.${id}`;
}
