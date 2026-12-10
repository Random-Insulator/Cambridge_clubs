export function createStore(initialState = {}) {
  let current = { ...initialState };
  const listeners = new Set();

  return {
    get() {
      return current;
    },
    set(updater) {
      const nextPatch = typeof updater === 'function' ? updater(current) : updater;
      if (!nextPatch || typeof nextPatch !== 'object') return current;
      const prev = current;
      current = { ...current, ...nextPatch };
      listeners.forEach(fn => {
        try { fn(current, prev); } catch {}
      });
      return current;
    },
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}

export const appStore = createStore({
  scope: '',
  activeClub: '',
  clubMeta: null,
  userProfile: null,
  rosterCache: [],
  activitiesCache: [],
  tasksCache: [],
  pollsCache: [],
  unreadCounts: { group: 0, direct: 0, peer: 0, total: 0 }
});

export const moduleCallbacks = {};
