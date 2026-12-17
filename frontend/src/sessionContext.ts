import { createContext, useContext } from 'react';
import { Session } from './api/hotel';

export const SessionContext = createContext<{
  session: Session | null;
  setSession: (session: Session | null) => void;
}>({ session: null, setSession: () => undefined });

export function useSession() {
  return useContext(SessionContext);
}
