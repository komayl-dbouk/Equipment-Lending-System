/**
 * ELS-56 owns authentication. These types reserve a route-guard seam without
 * storing credentials, calling APIs, or making authorization decisions here.
 */
export type StaffSession = Readonly<{ staffId: string; displayName: string }>;

export interface SessionReader {
  getSession(): Promise<StaffSession | null>;
}
