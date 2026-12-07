/** An ensemble as one of its members sees it. */
export interface Ensemble {
  id: string;
  name: string;
  memberId: string;
}

/** The ensembles this account belongs to. Offline, those the device knows. */
export async function yourEnsembles(): Promise<Ensemble[]> {
  const response = await fetch("/api/ensembles").catch(() => undefined);
  if (!response?.ok) return storedEnsembles();
  const ensembles: Ensemble[] = await response.json();
  forgetEnsembles();
  for (const ensemble of ensembles) store(ensemble);
  return ensembles;
}

export async function createEnsemble(name: string): Promise<Ensemble> {
  const response = await fetch("/api/ensembles", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) throw new Error("The ensemble couldn't be created.");
  const ensemble: Ensemble = await response.json();
  store(ensemble);
  return ensemble;
}

/**
 * Joins the ensemble, if this account hasn't yet, or `undefined` if no
 * ensemble has this ID. Offline, it's what the device last heard.
 */
export async function joinEnsemble(id: string): Promise<Ensemble | undefined> {
  const response = await fetch(`/api/ensembles/${id}/join`, {
    method: "POST",
  }).catch(() => undefined);
  if (response?.status === 404) return undefined;
  if (response?.ok) {
    const ensemble: Ensemble = { id, ...(await response.json()) };
    store(ensemble);
    return ensemble;
  }
  const stored = storedEnsembles().find((ensemble) => ensemble.id === id);
  if (stored) return stored;
  throw new Error("Connect to the internet to open this ensemble.");
}

/** Takes a member out of the ensemble, so it leaves their home page. */
export async function removeMember(ensembleId: string, memberId: string) {
  const response = await fetch(
    `/api/ensembles/${ensembleId}/members/${memberId}`,
    { method: "DELETE" },
  );
  if (!response.ok) throw new Error("The member couldn't be removed.");
}

/** Forgets an ensemble this account has left. */
export function forgetEnsemble(id: string) {
  localStorage.removeItem(ensembleKey(id));
}

/** For another account on the device, which will be another member. */
export function forgetEnsembles() {
  for (const key of ensembleKeys()) localStorage.removeItem(key);
}

function store({ id, name, memberId }: Ensemble) {
  localStorage.setItem(ensembleKey(id), JSON.stringify({ name, memberId }));
}

function storedEnsembles(): Ensemble[] {
  return ensembleKeys()
    .map((key) => ({
      id: key.slice(ensembleKey("").length),
      ...JSON.parse(localStorage.getItem(key)!),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function ensembleKeys() {
  return Object.keys(localStorage).filter((key) =>
    key.startsWith(ensembleKey("")),
  );
}

function ensembleKey(id: string) {
  return `allaparte.ensemble.${id}`;
}
