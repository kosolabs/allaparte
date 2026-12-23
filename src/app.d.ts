declare global {
  namespace App {
    interface PageState {
      /** Whether the library is open over the page, as after switching ensembles from it. */
      browsing?: boolean;
      /** Whether a piece opens at its last page, as when turning back to it. */
      atEnd?: boolean;
    }
  }
}

export {};
