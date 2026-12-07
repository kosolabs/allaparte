import { createContext } from "svelte";
import { forgetEnsembles } from "./ensemble.js";

export interface Account {
  id: string;
  name: string;
}

export interface SignedIn {
  readonly account: Account;
}

export const [getSignedIn, setSignedIn] = createContext<SignedIn>();

const ACCOUNT_KEY = "allaparte.account";

/**
 * The signed-in account. Without one, the browser goes to sign in. Offline,
 * it's the account last signed in on this device, so music still opens.
 */
export async function signedInAccount(): Promise<Account> {
  const response = await fetch("/api/me").catch(() => undefined);
  if (response?.status === 401) {
    const here = location.pathname + location.search;
    location.assign(`/auth/login?return=${encodeURIComponent(here)}`);
    return new Promise(() => {});
  }
  if (response?.ok) {
    const account: Account = await response.json();
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
    return account;
  }
  const stored = localStorage.getItem(ACCOUNT_KEY);
  if (stored) return JSON.parse(stored);
  throw new Error("Connect to the internet to sign in.");
}

export function signOut() {
  localStorage.removeItem(ACCOUNT_KEY);
  forgetEnsembles();
  location.assign("/auth/logout");
}
