'use client';

import { useCallback, useSyncExternalStore } from 'react';

const SESSION_STORAGE_CHANGE_EVENT = 'nafscare:session-storage';

function getServerSnapshot() {
    return null;
}

function notifySessionStorageChange(key: string) {
    window.dispatchEvent(new CustomEvent(SESSION_STORAGE_CHANGE_EVENT, { detail: { key } }));
}

/**
 * Reads a sessionStorage value with SSR-safe hydration.
 * Re-renders on same-tab writes via `remove` and on cross-tab `storage` updates.
 */
function useSessionStorageValue(key: string) {
    const subscribe = useCallback(
        (onStoreChange: () => void) => {
            const onStorage = (event: StorageEvent) => {
                if (event.key === key || event.key === null) {
                    onStoreChange();
                }
            };

            const onLocalChange = (event: Event) => {
                const detail = (event as CustomEvent<{ key: string }>).detail;
                if (detail?.key === key) {
                    onStoreChange();
                }
            };

            window.addEventListener('storage', onStorage);
            window.addEventListener(SESSION_STORAGE_CHANGE_EVENT, onLocalChange);

            return () => {
                window.removeEventListener('storage', onStorage);
                window.removeEventListener(SESSION_STORAGE_CHANGE_EVENT, onLocalChange);
            };
        },
        [key],
    );

    const getSnapshot = useCallback(() => sessionStorage.getItem(key), [key]);

    const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

    const remove = useCallback(() => {
        sessionStorage.removeItem(key);
        notifySessionStorageChange(key);
    }, [key]);

    return { value, remove };
}

export { useSessionStorageValue };
