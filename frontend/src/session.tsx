import { PropsWithChildren, useState } from 'react';
import { Session } from './api/hotel';
import { SessionContext } from './sessionContext';

const key = 'hotel-session';

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, storeSession] = useState<Session | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(key) || 'null');
    } catch {
      return null;
    }
  });

  function setSession(next: Session | null) {
    if (next) sessionStorage.setItem(key, JSON.stringify(next));
    else sessionStorage.removeItem(key);
    storeSession(next);
  }

  return <SessionContext.Provider value={{ session, setSession }}>{children}</SessionContext.Provider>;
}
