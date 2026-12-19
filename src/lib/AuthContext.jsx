import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { AuthService } from '../services/AuthService';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    const unsubscribe = AuthService.initializeAuth((nextUser) => {
      if (nextUser) {
        setUser(nextUser);
        setIsAuthenticated(true);
      } else {
        setUser(null);
        setIsAuthenticated(false);
      }
      setIsLoadingAuth(false);
    });
    return () => unsubscribe?.();
  }, []);

  const login = useCallback(async (email, password) => {
    setAuthError(null);
    try {
      const nextUser = await AuthService.login(email, password);
      setUser(nextUser);
      setIsAuthenticated(true);
      return nextUser;
    } catch (err) {
      setAuthError(err.message);
      throw err;
    }
  }, []);

  const register = useCallback(async (email, password, displayName = null) => {
    setAuthError(null);
    try {
      const nextUser = await AuthService.register(email, password, displayName);
      setUser(nextUser);
      setIsAuthenticated(true);
      return nextUser;
    } catch (err) {
      setAuthError(err.message);
      throw err;
    }
  }, []);

  const resetPassword = useCallback(async (email) => {
    setAuthError(null);
    try {
      await AuthService.resetPassword(email);
    } catch (err) {
      setAuthError(err.message);
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    await AuthService.logout();
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const nextUser = await AuthService.changePassword(currentPassword, newPassword);
    setUser(nextUser);
    return nextUser;
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      isLoadingAuth,
      authError,
      login,
      register,
      resetPassword,
      changePassword,
      logout,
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
