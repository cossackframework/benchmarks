import '@cossackframework/core';

declare global {
  /** The variables of .env that your code reads. */
  interface Env {
    APP_URL: string;
  }
}

declare module '@cossackframework/core' {
  interface CossackRegister {
    env: Env;
  }
}
