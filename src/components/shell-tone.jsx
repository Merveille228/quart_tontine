import { createContext, useContext } from 'react';
export const ToneContext = createContext({
    tone: 'paper',
    setTone: () => { },
});
export function useTone() {
    return useContext(ToneContext).setTone;
}
export function useSurfaceTone() {
    return useContext(ToneContext).tone;
}
