import React, { createContext, useState, useContext, useEffect } from 'react';
import { selfHostedClient as sdk } from '@/api/selfHostedClient';
import { cacheClear } from '@/lib/offline/db';
import { markSessionValidated } from '@/lib/offline/sync';
const AuthContext = createContext();

// The last signed-in account is kept on the device so an authenticated tablet
// can open the app with no connection at all.
const USER_CACHE_KEY = 'howl_last_user';

function readCachedUser() {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// A request that never reached the server has no status; a rejected one does.
function isNetworkFailure(err) {
  if (!err) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  return !err.status;
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [appPublicSettings, setAppPublicSettings] = useState(null); // Contains only { id, public_settings }
  const [sessionFromCache, setSessionFromCache] = useState(false);

  useEffect(() => {
    checkAppState();
  }, []);

  // A session restored from the device is re-checked against the server as soon
  // as a connection returns, so a revoked account can't keep working offline.
  useEffect(() => {
    if (!sessionFromCache) return;
    const revalidate = () => checkAppState();
    window.addEventListener('online', revalidate);
    return () => window.removeEventListener('online', revalidate);
  }, [sessionFromCache]);

  useEffect(() => {
    const invalidated = () => {
      markSessionValidated(false);
      setUser(null);
      setIsAuthenticated(false);
      setAuthChecked(true);
      setAuthError({
        type: 'auth_required',
        message: 'Authentication required'
      });
      try {
        localStorage.removeItem(USER_CACHE_KEY);
      } catch {
        // Storage unavailable.
      }
      cacheClear();
    };
    window.addEventListener('session-invalid', invalidated);
    return () => window.removeEventListener('session-invalid', invalidated);
  }, []);

  const checkAppState = async () => {
    return checkUserAuth();
  };
      
  const checkUserAuth = async () => {
    try {
      // Now check if the user is authenticated
      setIsLoadingAuth(true);
      setIsLoadingPublicSettings(true);
      const currentUser = await sdk.auth.me();
      const ready = {
        ...currentUser,
        full_name: currentUser.full_name || currentUser.name || '',
      };
      setUser(ready);
      setIsAuthenticated(true);
      markSessionValidated(true);
      setSessionFromCache(false);
      setIsLoadingAuth(false);
      setIsLoadingPublicSettings(false);
      setAuthChecked(true);
      try {
        localStorage.setItem(USER_CACHE_KEY, JSON.stringify(ready));
      } catch {
        // Storage full or blocked — the app still works while connected.
      }
    } catch (error) {
      console.error('User auth check failed:', error);

      const cachedUser = readCachedUser();
      if (isNetworkFailure(error) && cachedUser && navigator.onLine === false) {
        setUser(cachedUser);
        setIsAuthenticated(true);
        setSessionFromCache(true);
        markSessionValidated(false);
        setIsLoadingAuth(false);
        setIsLoadingPublicSettings(false);
        setAuthChecked(true);
        return;
      }

      setIsLoadingAuth(false);
      setIsLoadingPublicSettings(false);
      setIsAuthenticated(false);
      setAuthChecked(true);
      
      // If user auth fails, it might be an expired token
      if (error.status === 401 || error.status === 403) {
        markSessionValidated(false);
        try {
          localStorage.removeItem(USER_CACHE_KEY);
        } catch {
          // Storage unavailable.
        }
        setAuthError({
          type: 'auth_required',
          message: 'Authentication required'
        });
      }
    }
  };

  const logout = (shouldRedirect = true) => {
    markSessionValidated(false);
    setUser(null);
    setIsAuthenticated(false);
    setSessionFromCache(false);
    try {
      localStorage.removeItem(USER_CACHE_KEY);
    } catch {
      // Nothing to clear
    }
    
    // Drop cached records before the session goes, so the next person on this device
    // cannot read what the previous one had loaded.
    cacheClear().finally(() => {
      sdk.auth.logout().catch(() => {}).finally(() => {
        if (shouldRedirect) {
          window.location.href = '/login';
        }
      });
    });
  };

  const navigateToLogin = () => {
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      isAuthenticated, 
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      appPublicSettings,
      authChecked,
      logout,
      navigateToLogin,
      checkUserAuth,
      checkAppState
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};