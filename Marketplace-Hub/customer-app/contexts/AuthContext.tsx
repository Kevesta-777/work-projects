import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { apiClient } from '../lib/api';

export type UserRole = 'customer' | 'business' | 'admin';

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

interface BusinessData {
  businessName: string;
  businessAddress?: string;
  postcode?: string;
  city?: string;
  phone?: string;
}

// Legacy support
interface RetailerData extends BusinessData {}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string, role?: UserRole) => Promise<User>;
  signup: (
    username: string,
    email: string,
    password: string,
    role?: UserRole,
    businessData?: BusinessData
  ) => Promise<User>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  /**
   * Allow components (like OAuth flows) to update the current user directly
   * after a successful authentication response, without relying on /auth/me.
   */
  setUser: (user: User | null) => void;
  isAuthenticated: boolean;
  isCustomer: boolean;
  isBusiness: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const response = await apiClient.get<User>('/auth/me');
      if (response.success && response.data) {
        setUserState(response.data);
      }
    } catch (error) {
      console.error('Auth check failed:', error);
    } finally {
      setLoading(false);
    }
  };

  const login = async (username: string, password: string, role: UserRole = 'customer'): Promise<User> => {
    const response = await apiClient.post<User>('/auth/login', { username, password, role });
    
    if (!response.success || !response.data) {
      throw new Error(response.message || 'Login failed');
    }

    setUserState(response.data);
    return response.data;
  };

  const signup = async (username: string, email: string, password: string, role: UserRole = 'customer', businessData?: BusinessData): Promise<User> => {
    const body: any = {
      username,
      email,
      password,
      role,
    };
    
    if (role === 'business' && businessData) {
      body.businessData = businessData;
    }

    const response = await apiClient.post<User>('/auth/signup', body);

    if (!response.success || !response.data) {
      throw new Error(response.message || 'Signup failed');
    }

    setUserState(response.data);
    return response.data;
  };

  const logout = async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch (error) {
      console.error('Logout failed:', error);
    } finally {
      setUserState(null);
    }
  };

  const refreshAuth = async () => {
    try {
      const response = await apiClient.get<User>('/auth/me');
      if (response.success && response.data) {
        setUserState(response.data);
      } else {
        setUserState(null);
      }
    } catch (error) {
      console.error('Auth refresh failed:', error);
      setUserState(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        signup,
        logout,
        refreshAuth,
        setUser: setUserState,
        isAuthenticated: !!user,
        isCustomer: user?.role === 'customer',
        isBusiness: user?.role === 'business',
        isAdmin: user?.role === 'admin',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

