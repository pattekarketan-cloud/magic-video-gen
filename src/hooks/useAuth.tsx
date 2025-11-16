import { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isPasswordReset: boolean;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error: any }>;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signOut: () => Promise<{ error: any }>;
  resetPassword: (email: string) => Promise<{ error: any }>;
  clearPasswordReset: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    console.error('AuthContext is undefined. AuthProvider might not be wrapping the component tree properly.');
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  console.log('AuthProvider is rendering');
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordReset, setIsPasswordReset] = useState(false);

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        console.log('Auth state change:', event, session);
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);
        
        // Check if this is a password recovery session
        if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session?.user && window.location.hash.includes('type=recovery'))) {
          setIsPasswordReset(true);
        }
      }
    );

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
      
      // Check if URL indicates password reset
      if (session?.user && window.location.hash.includes('type=recovery')) {
        setIsPasswordReset(true);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, fullName?: string) => {
    setLoading(true);
    
    // Validate email - block temporary email services
    const tempEmailDomains = [
      'tempmail.com', 'guerrillamail.com', '10minutemail.com', 'throwaway.email',
      'mailinator.com', 'trashmail.com', 'maildrop.cc', 'temp-mail.org',
      'getnada.com', 'fakeinbox.com', 'sharklasers.com', 'guerrillamailblock.com'
    ];
    
    const emailDomain = email.split('@')[1]?.toLowerCase();
    if (tempEmailDomains.includes(emailDomain)) {
      setLoading(false);
      return { error: { message: 'Temporary email addresses are not allowed. Please use a valid email address.' } as any };
    }
    
    const redirectUrl = `${window.location.origin}/`;
    
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: fullName || '',
        }
      }
    });
    
    // Check for referral code in URL and process it
    if (!error && data.user) {
      const urlParams = new URLSearchParams(window.location.search);
      const referralCode = urlParams.get('ref');
      
      if (referralCode) {
        try {
          await supabase.functions.invoke('process-referral-signup', {
            body: {
              referralCode: referralCode,
              newUserId: data.user.id
            }
          });
        } catch (refError) {
          console.error('Error processing referral:', refError);
          // Don't fail the signup if referral processing fails
        }
      }
    }
    
    setLoading(false);
    return { error };
  };

  const signIn = async (email: string, password: string) => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    return { error };
  };

  const signOut = async () => {
    setLoading(true);
    
    // Always clear local state first
    setSession(null);
    setUser(null);
    
    try {
      const { error } = await supabase.auth.signOut();
      setLoading(false);
      
      // If session not found, treat as success since user is effectively signed out
      if (error && (error.message?.includes('session_not_found') || error.message?.includes('Session not found'))) {
        return { error: null };
      }
      
      return { error };
    } catch (err) {
      setLoading(false);
      // Even if sign out fails, local state is cleared, so user appears signed out
      return { error: null };
    }
  };

  const resetPassword = async (email: string) => {
    setLoading(true);
    const redirectUrl = `${window.location.origin}/`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl,
    });
    setLoading(false);
    return { error };
  };

  const clearPasswordReset = () => {
    setIsPasswordReset(false);
  };

  const value = {
    user,
    session,
    loading,
    isPasswordReset,
    signUp,
    signIn,
    signOut,
    resetPassword,
    clearPasswordReset,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};