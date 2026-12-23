declare global {
  namespace App {
    interface PageState {
      /** Whether the library is open over the page, as after switching ensembles from it. */
      browsing?: boolean;
    }
  }
}

export {};
