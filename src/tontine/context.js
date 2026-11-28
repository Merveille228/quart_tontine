import { createContext, useContext } from 'react';
export const TontineContext = createContext(null);
export function useTontine() {
    const model = useContext(TontineContext);
    if (!model)
        throw new Error('Tontine hors contexte');
    return model;
}
