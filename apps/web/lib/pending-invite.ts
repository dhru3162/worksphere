const KEY = 'worksphere_pending_invite';

/** Remembers an invite token across the login / register / OAuth round-trip. */
export const pendingInvite = {
  get(): string | null {
    if (typeof window === 'undefined') return null;
    return window.sessionStorage.getItem(KEY);
  },
  set(token: string) {
    if (typeof window !== 'undefined') window.sessionStorage.setItem(KEY, token);
  },
  clear() {
    if (typeof window !== 'undefined') window.sessionStorage.removeItem(KEY);
  },
};
