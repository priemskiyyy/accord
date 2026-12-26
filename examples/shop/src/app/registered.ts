declare module "@priemskiyyy/accord/client" {
  // It has to be an interface. A rule of ESLint that turns interfaces into types breaks it.
  interface Register {
    /** What the app answers in one place. No screen ever sees these two. */
    refused: "signedOut" | "outdated";
  }
}

export {};
