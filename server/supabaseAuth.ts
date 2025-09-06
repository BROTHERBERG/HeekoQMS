import { createClient } from '@supabase/supabase-js';
import type { Request, Response, NextFunction } from 'express';

// Supabase client for server-side authentication
let supabase: ReturnType<typeof createClient> | null = null;

function getSupabaseClient() {
  if (!supabase) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    
    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Supabase configuration missing. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
    }
    
    supabase = createClient(supabaseUrl, supabaseServiceKey);
  }
  
  return supabase;
}

// Enhanced user interface for QMS roles
export interface QMSUser {
  id: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  profileImageUrl?: string;
  role: 'admin' | 'cxo' | 'tech' | 'clinician' | 'viewer';
  supabaseUser?: any;
}

// Map Heeko users to QMS roles based on email or other criteria
function mapUserToQMSRole(supabaseUser: any): QMSUser['role'] {
  const email = supabaseUser.email?.toLowerCase();
  
  // Map specific users to QMS roles
  if (email?.includes('ben') || email?.includes('admin')) return 'admin';
  if (email?.includes('eric') || email?.includes('cxo')) return 'cxo';
  if (email?.includes('julien') || email?.includes('tech')) return 'tech';
  if (email?.includes('clinician') || email?.includes('doctor')) return 'clinician';
  
  // Default to viewer role
  return 'viewer';
}

// Convert Supabase user to QMS user
function mapSupabaseUserToQMS(supabaseUser: any): QMSUser {
  return {
    id: supabaseUser.id,
    email: supabaseUser.email,
    firstName: supabaseUser.user_metadata?.first_name || supabaseUser.user_metadata?.name?.split(' ')[0],
    lastName: supabaseUser.user_metadata?.last_name || supabaseUser.user_metadata?.name?.split(' ')[1],
    profileImageUrl: supabaseUser.user_metadata?.avatar_url,
    role: mapUserToQMSRole(supabaseUser),
    supabaseUser
  };
}

// Middleware to authenticate requests using Supabase
export const supabaseAuthMiddleware = async (req: Request & { user?: any; userRole?: string }, res: Response, next: NextFunction) => {
  // Skip Supabase auth if in demo mode or if Supabase is not configured
  if (process.env.VERCEL && !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    // Demo mode - use mock user
    req.user = {
      claims: { sub: 'demo-user-123' }
    };
    req.userRole = 'admin';
    return next();
  }
  
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No authorization header' });
    }
    
    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    const supabase = getSupabaseClient();
    
    // Verify the JWT token
    const { data: { user }, error } = await supabase.auth.getUser(token);
    
    if (error || !user) {
      return res.status(401).json({ error: 'Invalid token' });
    }
    
    // Convert to QMS user and attach to request
    const qmsUser = mapSupabaseUserToQMS(user);
    req.user = {
      claims: { sub: user.id },
      ...qmsUser
    };
    req.userRole = qmsUser.role;
    
    next();
    
  } catch (error) {
    console.error('Supabase auth error:', error);
    return res.status(401).json({ error: 'Authentication failed' });
  }
};

// Get or create QMS user from Supabase user
export async function upsertQMSUser(supabaseUserId: string): Promise<QMSUser> {
  const supabase = getSupabaseClient();
  
  // Get user data from Supabase
  const { data: supabaseUser, error } = await supabase.auth.admin.getUserById(supabaseUserId);
  
  if (error || !supabaseUser.user) {
    throw new Error('User not found in Supabase');
  }
  
  return mapSupabaseUserToQMS(supabaseUser.user);
}

// Check if user has required permissions for QMS operations
export function hasPermission(userRole: string, requiredRoles: string[]): boolean {
  const roleHierarchy = {
    admin: 5,
    cxo: 5,
    tech: 3,
    clinician: 2,
    viewer: 1
  };
  
  const userLevel = roleHierarchy[userRole as keyof typeof roleHierarchy] || 0;
  return requiredRoles.some(role => {
    const requiredLevel = roleHierarchy[role as keyof typeof roleHierarchy] || 0;
    return userLevel >= requiredLevel;
  });
}