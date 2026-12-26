import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const SessionContext = createContext(null);

// The menu shows the wiki once it is published. The last answer is remembered, so that the link does not pop in
// after each page load. The top bar of the other pages (public/conversations/_page/barre.js) uses the same key.
const WIKI_KEY = 'mdl-wiki';
function rememberedSettings() {
  try { return { wiki_open: localStorage.getItem(WIKI_KEY) === '1' }; } catch { return {}; }
}
function remember(settings) {
  try {
    if (settings.wiki_open) localStorage.setItem(WIKI_KEY, '1');
    else localStorage.removeItem(WIKI_KEY);
  } catch { /* storage unavailable */ }
}

export function SessionProvider({ children }) {
  const [state, setState] = useState(() => ({ loading: true, user: null, settings: rememberedSettings() }));

  const refresh = useCallback(async () => {
    try {
      const data = await api('/session');
      const settings = data.settings || {};
      remember(settings);
      setState({ loading: false, user: data.user, settings });
    } catch {
      setState((s) => ({ ...s, loading: false }));
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const value = useMemo(() => ({
    ...state,
    refresh,
    setUser: (user) => setState((s) => ({ ...s, user })),
    logout: async () => {
      await api('/logout', { method: 'POST' }).catch(() => {});
      setState((s) => ({ ...s, user: null }));
    },
  }), [state, refresh]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  return useContext(SessionContext);
}

export function rolesOf(user) {
  const pp = user?.certification === 'PP';
  const admin = !!user?.is_admin;
  return {
    isPP: pp,
    isAdmin: admin,
    isStaff: pp || admin,
    canCoopt: admin || ['MC', 'PP'].includes(user?.certification),
  };
}
