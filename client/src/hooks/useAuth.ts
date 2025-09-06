import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { User } from "@shared/schema";
import { supabase, isSupabaseEnabled, onAuthStateChange } from "@/lib/supabase";

export function useAuth() {
  const queryClient = useQueryClient();
  const [supabaseSession, setSupabaseSession] = useState<any>(null);

  // Listen to Supabase auth changes if enabled
  useEffect(() => {
    if (!isSupabaseEnabled) return;

    const unsubscribe = onAuthStateChange((event, session) => {
      setSupabaseSession(session);
      
      // Invalidate user query when auth state changes
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      }
    });

    return unsubscribe;
  }, [queryClient]);

  // Fetch user data (works in both demo and Supabase mode)
  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ["/api/auth/user"],
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Sign out function that works with both modes
  const signOut = async () => {
    if (isSupabaseEnabled && supabase) {
      await supabase.auth.signOut();
    }
    // In demo mode, just refresh the page or redirect
    window.location.href = '/';
  };

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    isSupabaseEnabled,
    supabaseSession,
    signOut,
  };
}
