import { Action, Registry } from "kosui";
import { createContext } from "svelte";

/** Every operation the app offers, found by name in the command palette. */
export class Commands {
  readonly registry = new Registry();
  searching = $state(false);

  /** Offers the actions while the calling component is mounted. */
  offer(actions: () => Action[]) {
    $effect(() => this.registry.register(...actions()));
  }

  /** The actions offered in a category, in the order they were offered. */
  in(category: string) {
    return this.registry.actions.filter(
      (action) => action.category === category,
    );
  }
}

export const [getCommands, setCommands] = createContext<Commands>();
