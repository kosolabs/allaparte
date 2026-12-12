import { createContext } from "svelte";
import { forgetEnsembles } from "./ensemble.js";

export interface Account {
  id: string;
  name: string;
  email: string;
  picture?: string;
  /** By email, or by having opened an ensemble's link. */
  invited: boolean;
}

export interface SignedIn {
  readonly account: Account;
}

export const [getSignedIn, setSignedIn] = createContext<SignedIn>();

const ACCOUNT_KEY = "allaparte.account";

/**
 * The signed-in account, or `undefined` when the server says there is none.
 * Offline, it's the account last signed in on this device, so music still
 * opens.
 */
export async function currentAccount(): Promise<Account | undefined> {
  const response = await fetch("/api/me").catch(() => undefined);
  if (response?.status === 401) return undefined;
  if (response?.ok) {
    const account: Account = await response.json();
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
    return account;
  }
  const stored = localStorage.getItem(ACCOUNT_KEY);
  if (stored) return JSON.parse(stored);
  throw new Error("Connect to the internet to sign in.");
}

/** Signs in, coming back to this page. */
export function signIn() {
  const here = location.pathname + location.search;
  location.assign(`/auth/login?return=${encodeURIComponent(here)}`);
}

export function signOut() {
  localStorage.removeItem(ACCOUNT_KEY);
  forgetEnsembles();
  location.assign("/auth/logout");
}
