import { createContext, useContext, useEffect, useState } from 'react';
function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#141210' : '#F3EEE6');
}
export function ThemeProvider({ children }) {
    const [theme, setTheme] = useState(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
    useEffect(() => {
        applyTheme(theme);
    }, [theme]);
    useEffect(() => {
        if (localStorage.getItem('cauris-theme'))
            return;
        const media = window.matchMedia('(prefers-color-scheme: dark)');
        const follow = () => setTheme(media.matches ? 'dark' : 'light');
        media.addEventListener('change', follow);
        return () => media.removeEventListener('change', follow);
    }, []);
    function choose(next) {
        localStorage.setItem('cauris-theme', next);
        setTheme(next);
    }
    return <ThemeContext.Provider value={{ theme, choose }}>{children}</ThemeContext.Provider>;
}
const ThemeContext = createContext(null);
export function useTheme() {
    const value = useContext(ThemeContext);
    if (!value)
        throw new Error('Thème hors contexte');
    return value;
}
