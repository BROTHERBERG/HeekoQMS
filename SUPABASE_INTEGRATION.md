# Supabase Authentication Integration

The Heeko QMS now supports both **demo mode** and **Supabase authentication** integration with the main Heeko app.

## Overview

The QMS can operate in two authentication modes:

1. **Demo Mode** (default) - Uses mock authentication for testing and development
2. **Supabase Mode** - Integrates with Heeko's existing Supabase authentication

## Configuration

### Demo Mode (Current Setup)
No configuration needed. The QMS will automatically use demo mode when Supabase credentials are not provided.

**Features:**
- Instant access to QMS functionality
- Pre-loaded with Heeko medical device compliance data
- Perfect for demonstrations and development
- Mock user with admin privileges

### Supabase Mode Setup

To enable Supabase authentication with the main Heeko app:

1. **Environment Variables**
   Add these to your `.env.local` or Vercel environment:
   ```env
   # Get these from your Heeko Supabase project
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   
   # For Vite frontend
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

2. **User Role Mapping**
   Users are automatically mapped to QMS roles based on their email:
   
   | Email Pattern | QMS Role |
   |---------------|----------|
   | `ben@*` or `*admin*` | `admin` |
   | `eric@*` or `*cxo*` | `cxo` |  
   | `julien@*` or `*tech*` | `tech` |
   | `*clinician*` or `*doctor*` | `clinician` |
   | All others | `viewer` |

## Authentication Flow

### Demo Mode Flow
1. User visits QMS → Sees demo access screen
2. Clicks "Access QMS Demo" → Immediately enters with admin privileges
3. Full access to all QMS features with sample data

### Supabase Mode Flow
1. User visits QMS → Sees Heeko login form
2. Enters Heeko credentials → Authenticated via Supabase
3. User role determined automatically → Access granted based on permissions
4. Single sign-on with main Heeko app

## Role-Based Access Control

The QMS implements role-based permissions:

### Admin Role
- Full access to all QMS features
- Document approval rights
- System configuration
- User management

### CXO Role  
- Full access (same as admin)
- Strategic oversight
- Final approvals

### Tech Role
- CRUD operations on risks, tests, releases, incidents
- Read-only access to GDPR data
- Technical documentation

### Clinician Role
- Risk input and review
- Read-only access to releases
- Clinical advisory input

### Viewer Role
- Read-only access to all data
- Cannot modify any records

## API Authentication

### Demo Mode
- All API requests automatically authenticated
- Mock user ID: `demo-user-123`
- Admin role assigned by default

### Supabase Mode
- Frontend automatically includes JWT token in requests
- Backend validates token with Supabase
- User role mapped and permissions checked

## Frontend Components

### AuthGate Component
- Handles both authentication modes
- Shows appropriate login interface
- Manages authentication state

### useAuth Hook
- Unified authentication state management
- Works with both demo and Supabase modes
- Provides sign out functionality
- Real-time session management

## Database Integration

### User Data
- QMS maintains its own user table for role mapping
- Supabase user data is synchronized as needed
- Role assignments persist in QMS database

### Session Management
- Demo mode: Stateless sessions
- Supabase mode: JWT-based sessions with automatic refresh

## Security Features

### Demo Mode Security
- No sensitive data exposure
- Isolated from production systems
- Safe for public demonstrations

### Supabase Mode Security
- JWT token validation
- Role-based access control
- Secure API endpoints
- Session timeout handling

## Development vs Production

### Development
```bash
# Start with demo mode (default)
DATABASE_URL=postgresql://postgres:password@localhost:5435/heekoqms VERCEL=1 PORT=4001 npm run dev

# Or with Supabase (add credentials to .env.local)
npm run dev
```

### Production
```bash
# Set environment variables in Vercel
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
VERCEL=1

# Deploy
npx vercel --prod
```

## Migration from Demo to Supabase

1. **Backup Demo Data** (if needed)
2. **Set Supabase Environment Variables**
3. **Test Authentication Flow**
4. **Configure User Role Mappings**
5. **Deploy to Production**

The system will automatically switch from demo mode to Supabase mode when environment variables are detected.

## Troubleshooting

### Common Issues

**"No authorization header" error**
- Check that frontend is sending JWT tokens
- Verify Supabase client configuration

**"Invalid token" error**  
- Check Supabase URL and keys are correct
- Ensure user session is valid

**Permission denied errors**
- Verify user role mapping is correct
- Check role-based access control rules

### Debug Mode
Enable debug logging by setting:
```env
NODE_ENV=development
```

This will show detailed authentication and database logs.

## Next Steps

1. **Configure Heeko Supabase Credentials** - Get from main Heeko project
2. **Test User Role Mapping** - Ensure team members get correct permissions  
3. **Single Sign-On Integration** - Users signed into Heeko automatically access QMS
4. **User Management UI** - Admin interface for role assignment
5. **Audit Logging** - Track authentication and authorization events