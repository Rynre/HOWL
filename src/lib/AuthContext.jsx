import React, { createContext, useState, useContext, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { cacheClear } from '@/lib/offline/db';
import { appParams } from '@/lib/app-params';
import { createAxiosClient } from '@base44/sdk/dist/utils/axios-client';

// BASE44-SEAM (session): checkAppState() reads /api/apps/public/prod/public-settings/by-id/{id}
// and checkUserAuth() calls base44.auth.me(), both platform endpoints. The offline parts of this
// file — the `howl_last_user` cache, isNetworkFailure() and the revalidate-on-reconnect effect —
// are ours and should survive a migration unchanged.
// See docs/FEATURES.md §1.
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

  const checkAppState = async () => {
    try {
      setIsLoadingPublicSettings(true);
      setAuthError(null);
      
      // First, check app public settings (with token if available)
      // This will tell us if auth is required, user not registered, etc.
      const appClient = createAxiosClient({
        baseURL: `/api/apps/public`,
        headers: {
          'X-App-Id': appParams.appId
        },
        token: appParams.token, // Include token if available
        interceptResponses: true
      });
      
      try {
        const publicSettings = await appClient.get(`/prod/public-settings/by-id/${appParams.appId}`);
        setAppPublicSettings(publicSettings);
        
        // If we got the app public settings successfully, check if user is authenticated
        if (appParams.token) {
          await checkUserAuth();
        } else {
          setIsLoadingAuth(false);
          setIsAuthenticated(false);
          setAuthChecked(true);
        }
        setIsLoadingPublicSettings(false);
      } catch (appError) {
        console.error('App state check failed:', appError);

        // No connection: keep working on the last synced session.
        const cachedUser = readCachedUser();
        if (isNetworkFailure(appError) && cachedUser && appParams.token) {
          setUser(cachedUser);
          setIsAuthenticated(true);
          setSessionFromCache(true);
          setAuthChecked(true);
          setIsLoadingPublicSettings(false);
          setIsLoadingAuth(false);
          return;
        }

        // Handle app-level errors
        if (appError.status === 403 && appError.data?.extra_data?.reason) {
          const reason = appError.data.extra_data.reason;
          if (reason === 'auth_required') {
            setAuthError({
              type: 'auth_required',
              message: 'Authentication required'
            });
          } else if (reason === 'user_not_registered') {
            setAuthError({
              type: 'user_not_registered',
              message: 'User not registered for this app'
            });
          } else {
            setAuthError({
              type: reason,
              message: appError.message
            });
          }
        } else {
          setAuthError({
            type: 'unknown',
            message: appError.message || 'Failed to load app'
          });
        }
        setIsLoadingPublicSettings(false);
        setIsLoadingAuth(false);
      }
    } catch (error) {
      console.error('Unexpected error:', error);
      setAuthError({
        type: 'unknown',
        message: error.message || 'An unexpected error occurred'
      });
      setIsLoadingPublicSettings(false);
      setIsLoadingAuth(false);
    }
  };

  const checkUserAuth = async () => {
    try {
      // Now check if the user is authenticated
      setIsLoadingAuth(true);
      const currentUser = await base44.auth.me();
      // Provision the personal profile and staff link before any page renders,
      // so no account ever lands on an "unlinked profile" screen.
      let ready = currentUser;
      try {
        const res = await base44.functions.invoke('ensureMyProfile', {});
        if (res?.data?.user) ready = res.data.user;
      } catch (provisionError) {
        console.error('Profile setup failed:', provisionError);
      }
      setUser(ready);
      setIsAuthenticated(true);
      setSessionFromCache(false);
      setIsLoadingAuth(false);
      setAuthChecked(true);
      try {
        localStorage.setItem(USER_CACHE_KEY, JSON.stringify(ready));
      } catch {
        // Storage full or blocked — the app still works while connected.
      }
    } catch (error) {
      console.error('User auth check failed:', error);

      const cachedUser = readCachedUser();
      if (isNetworkFailure(error) && cachedUser) {
        setUser(cachedUser);
        setIsAuthenticated(true);
        setSessionFromCache(true);
        setIsLoadingAuth(false);
        setAuthChecked(true);
        return;
      }

      setIsLoadingAuth(false);
      setIsAuthenticated(false);
      setAuthChecked(true);
      
      // If user auth fails, it might be an expired token
      if (error.status === 401 || error.status === 403) {
        setAuthError({
          type: 'auth_required',
          message: 'Authentication required'
        });
      }
    }
  };

  const logout = (shouldRedirect = true) => {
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
      if (shouldRedirect) {
        // Use the SDK's logout method which handles token cleanup and redirect
        base44.auth.logout(window.location.href);
      } else {
        // Just remove the token without redirect
        base44.auth.logout();
      }
    });
  };

  const navigateToLogin = () => {
    // Use the SDK's redirectToLogin method
    base44.auth.redirectToLogin(window.location.href);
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