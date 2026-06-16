import Keycloak from "keycloak-js";

const keycloak = new Keycloak({
  url: "http://localhost:8180",
  realm: "dpcms",
  clientId: "dpcms-admin-portal",
});

/**
 * Singleton init promise — survives React Strict Mode double-mount AND Vite HMR.
 * Stored on window so it persists even when this module is re-evaluated.
 */
const INIT_KEY = "__keycloak_admin_init__";

export function initKeycloak(
  options: Keycloak.KeycloakInitOptions
): Promise<boolean> {
  const win = window as unknown as Record<string, unknown>;
  if (!win[INIT_KEY]) {
    win[INIT_KEY] = keycloak.init(options);
  }
  return win[INIT_KEY] as Promise<boolean>;
}

export default keycloak;
