import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Profile, ThemePreference } from '../types/studyverse';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  theme: ThemePreference;
  isConfigured: boolean;
  refreshProfile: () => Promise<Profile | null>;
  setTheme: (nextTheme: ThemePreference) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [theme, setThemeState] = useState<ThemePreference>(() => {
    const saved = localStorage.getItem('studyverse_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('studyverse_theme', theme);
  }, [theme]);

  const fetchOrEnsureProfile = useCallback(async (authUser: User | null): Promise<Profile | null> => {
    if (!supabase || !authUser) {
      setProfile(null);
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    if (data) {
      const typed = data as Profile;
      setProfile(typed);
      if (typed.theme_preference === 'dark' || typed.theme_preference === 'light') {
        setThemeState(typed.theme_preference);
      }
      return typed;
    }

    if (error && error.code !== 'PGRST116') {
      console.error('Failed to fetch profile:', error.message);
      return null;
    }

    // Create profile row if auth trigger was not yet run or user signed in via OAuth
    const fallbackName =
      (authUser.user_metadata?.full_name as string | undefined) ||
      (authUser.user_metadata?.name as string | undefined) ||
      '';

    const { data: created, error: insertError } = await supabase
      .from('profiles')
      .upsert(
        {
          id: authUser.id,
          email: authUser.email ?? '',
          full_name: fallbackName,
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single();

    if (insertError) {
      console.error('Failed to initialize profile:', insertError.message);
      return null;
    }

    const typedCreated = created as Profile;
    setProfile(typedCreated);
    return typedCreated;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        await fetchOrEnsureProfile(data.session.user);
      }
      if (mounted) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        void fetchOrEnsureProfile(nextSession.user);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchOrEnsureProfile]);

  const refreshProfile = useCallback(async () => {
    return await fetchOrEnsureProfile(user);
  }, [fetchOrEnsureProfile, user]);

  const setTheme = useCallback(
    async (nextTheme: ThemePreference) => {
      setThemeState(nextTheme);
      if (supabase && user) {
        await supabase.from('profiles').update({ theme_preference: nextTheme }).eq('id', user.id);
        setProfile((prev) => (prev ? { ...prev, theme_preference: nextTheme } : prev));
      }
    },
    [user]
  );

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        theme,
        isConfigured: isSupabaseConfigured,
        refreshProfile,
        setTheme,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
