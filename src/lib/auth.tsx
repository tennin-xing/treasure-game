import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { api, getToken, setToken } from './api';

type Status = 'loading' | 'unauthenticated' | 'guest' | 'authenticated';

export interface User {
  id: number;
  username: string;
}

export interface ScoreRow {
  id: number;
  score: number;
  played_at: number;
}

export interface ScoresMeResponse {
  user: User;
  scores: ScoreRow[];
  best: number | null;
}

interface AuthContextValue {
  status: Status;
  user: User | null;
  signUp: (username: string, password: string) => Promise<void>;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => void;
  continueAsGuest: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setStatus('unauthenticated');
      return;
    }
    api<ScoresMeResponse>('/scores/me')
      .then((data) => {
        setUser(data.user);
        setStatus('authenticated');
      })
      .catch(() => {
        setToken(null);
        setStatus('unauthenticated');
      });
  }, []);

  async function signUp(username: string, password: string) {
    const data = await api<{ token: string; user: User }>('/auth/signup', {
      method: 'POST',
      body: { username, password },
    });
    setToken(data.token);
    setUser(data.user);
    setStatus('authenticated');
  }

  async function signIn(username: string, password: string) {
    const data = await api<{ token: string; user: User }>('/auth/signin', {
      method: 'POST',
      body: { username, password },
    });
    setToken(data.token);
    setUser(data.user);
    setStatus('authenticated');
  }

  function signOut() {
    setToken(null);
    setUser(null);
    setStatus('unauthenticated');
  }

  function continueAsGuest() {
    setUser(null);
    setStatus('guest');
  }

  return (
    <AuthContext.Provider value={{ status, user, signUp, signIn, signOut, continueAsGuest }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
