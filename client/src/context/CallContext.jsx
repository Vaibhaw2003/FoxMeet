import { createContext, useContext } from 'react';
import { useCallManager } from '@/hooks/useCall';

export const CallContext = createContext(null);

export function CallProvider({ children }) {
  const callApi = useCallManager();
  return <CallContext.Provider value={callApi}>{children}</CallContext.Provider>;
}

export function useCallContext() {
  return useContext(CallContext);
}
