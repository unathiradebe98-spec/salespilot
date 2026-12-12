import type { WorkspacePersistedState } from "../types/crm";

export function getWorkspaceStorageKey(email: string): string {
  const safe = email.trim().toLowerCase() || "guest";
  return `salespilot.workspace.v2.${safe}`;
}

export function loadWorkspaceState(
  email: string,
  fallback: WorkspacePersistedState
): WorkspacePersistedState {
  if (typeof window === "undefined" || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(getWorkspaceStorageKey(email));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<WorkspacePersistedState>;
    if (!Array.isArray(parsed.leads) || !Array.isArray(parsed.followUps)) {
      return fallback;
    }
    return {
      workspaceName: parsed.workspaceName || fallback.workspaceName,
      monthlyTarget:
        typeof parsed.monthlyTarget === "number" && parsed.monthlyTarget >= 1000
          ? parsed.monthlyTarget
          : fallback.monthlyTarget,
      leads: parsed.leads,
      followUps: parsed.followUps,
      activities: Array.isArray(parsed.activities)
        ? parsed.activities
        : fallback.activities,
      quotes: Array.isArray(parsed.quotes) ? parsed.quotes : fallback.quotes,
      products: Array.isArray(parsed.products)
        ? parsed.products
        : fallback.products,
      automations: Array.isArray(parsed.automations)
        ? parsed.automations
        : fallback.automations,
      recentLeadIds: Array.isArray(parsed.recentLeadIds)
        ? parsed.recentLeadIds
        : [],
      savedView: parsed.savedView || fallback.savedView,
      ownerScope: parsed.ownerScope || fallback.ownerScope,
    };
  } catch {
    return fallback;
  }
}

export function saveWorkspaceState(
  email: string,
  state: WorkspacePersistedState
): boolean {
  if (typeof window === "undefined" || !window.localStorage) {
    return false;
  }
  try {
    window.localStorage.setItem(
      getWorkspaceStorageKey(email),
      JSON.stringify(state)
    );
    return true;
  } catch {
    return false;
  }
}

export function clearWorkspaceState(email: string): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.removeItem(getWorkspaceStorageKey(email));
  } catch {
    // Ignore storage cleanup errors in restricted environments
  }
}
