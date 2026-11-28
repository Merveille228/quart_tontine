import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearTontineLocalData } from './cache';

class MemoryStorage {
    values = new Map();
    get length() { return this.values.size; }
    key(index) { return [...this.values.keys()][index] ?? null; }
    getItem(key) { return this.values.get(key) ?? null; }
    setItem(key, value) { this.values.set(key, String(value)); }
    removeItem(key) { this.values.delete(key); }
}

const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const originalSessionStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');

beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: new MemoryStorage() });
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: new MemoryStorage() });
});

afterEach(() => {
    if (originalLocalStorage) Object.defineProperty(globalThis, 'localStorage', originalLocalStorage);
    else delete globalThis.localStorage;
    if (originalSessionStorage) Object.defineProperty(globalThis, 'sessionStorage', originalSessionStorage);
    else delete globalThis.sessionStorage;
});

describe('clearTontineLocalData', () => {
    it('clears only the tontine data and preserves shared push subscriptions', () => {
        localStorage.setItem('cauris:cache:v1:group-a', '{}');
        localStorage.setItem('cauris:identity:v2:group-a', '{}');
        localStorage.setItem('cauris:identity:v1:group-a', 'Awa');
        localStorage.setItem('cauris:skip:v1:group-a', '1');
        localStorage.setItem('cauris:push:group-a:member-a', JSON.stringify({ endpoint: 'https://push.example/endpoint' }));
        localStorage.setItem('cauris:push:group-b:member-b', JSON.stringify({ endpoint: 'https://push.example/endpoint' }));
        sessionStorage.setItem('cauris:seen:tontine-id:0', '1');
        sessionStorage.setItem('cauris:seen:other-id:0', '1');

        expect(clearTontineLocalData('group-a', 'tontine-id')).toEqual([]);
        expect(localStorage.getItem('cauris:cache:v1:group-a')).toBeNull();
        expect(localStorage.getItem('cauris:identity:v2:group-a')).toBeNull();
        expect(localStorage.getItem('cauris:identity:v1:group-a')).toBeNull();
        expect(localStorage.getItem('cauris:skip:v1:group-a')).toBeNull();
        expect(localStorage.getItem('cauris:push:group-a:member-a')).toBeNull();
        expect(localStorage.getItem('cauris:push:group-b:member-b')).not.toBeNull();
        expect(sessionStorage.getItem('cauris:seen:tontine-id:0')).toBeNull();
        expect(sessionStorage.getItem('cauris:seen:other-id:0')).toBe('1');
    });

    it('returns an unused endpoint so its local push subscription can be disabled', () => {
        localStorage.setItem('cauris:push:group-a:member-a', JSON.stringify({ endpoint: 'https://push.example/endpoint' }));

        expect(clearTontineLocalData('group-a')).toEqual(['https://push.example/endpoint']);
    });
});
