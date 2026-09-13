/**
 * SessionManager tests — SDP-10
 *
 * Verifies that:
 *  - rememberMe=true  → token stored in localStorage, not sessionStorage
 *  - rememberMe=false → token stored in sessionStorage, not localStorage
 *  - clearSession()   → removes token from both stores
 *  - getToken()       → retrieves from whichever store holds it
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { persist, getToken, clearSession } from '../services/SessionManager.js';

const TOKEN = 'test_token_abc123';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('SessionManager.persist', () => {
  it('stores token in localStorage when rememberMe is true', () => {
    persist(TOKEN, true);
    expect(localStorage.getItem('auth_token')).toBe(TOKEN);
    expect(sessionStorage.getItem('auth_token')).toBeNull();
  });

  it('stores token in sessionStorage when rememberMe is false', () => {
    persist(TOKEN, false);
    expect(sessionStorage.getItem('auth_token')).toBe(TOKEN);
    expect(localStorage.getItem('auth_token')).toBeNull();
  });

  it('moves token from sessionStorage to localStorage when rememberMe changes to true', () => {
    persist(TOKEN, false);
    persist(TOKEN, true);
    expect(localStorage.getItem('auth_token')).toBe(TOKEN);
    expect(sessionStorage.getItem('auth_token')).toBeNull();
  });

  it('moves token from localStorage to sessionStorage when rememberMe changes to false', () => {
    persist(TOKEN, true);
    persist(TOKEN, false);
    expect(sessionStorage.getItem('auth_token')).toBe(TOKEN);
    expect(localStorage.getItem('auth_token')).toBeNull();
  });
});

describe('SessionManager.getToken', () => {
  it('returns token from localStorage', () => {
    localStorage.setItem('auth_token', TOKEN);
    expect(getToken()).toBe(TOKEN);
  });

  it('returns token from sessionStorage', () => {
    sessionStorage.setItem('auth_token', TOKEN);
    expect(getToken()).toBe(TOKEN);
  });

  it('returns null when no token is stored', () => {
    expect(getToken()).toBeNull();
  });
});

describe('SessionManager.clearSession', () => {
  it('removes token from localStorage', () => {
    localStorage.setItem('auth_token', TOKEN);
    clearSession();
    expect(localStorage.getItem('auth_token')).toBeNull();
  });

  it('removes token from sessionStorage', () => {
    sessionStorage.setItem('auth_token', TOKEN);
    clearSession();
    expect(sessionStorage.getItem('auth_token')).toBeNull();
  });

  it('is safe to call when no token is stored', () => {
    expect(() => clearSession()).not.toThrow();
  });
});
