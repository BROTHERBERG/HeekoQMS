# Overview

Heeko CE QMS is a Class I medical device quality management system designed for a lean 3-person startup. The application implements ISO 13485 and MDR compliance requirements with minimal friction, focusing on risk management, validation, releases, documentation, and post-market surveillance. Built as a full-stack TypeScript application with role-based access control and comprehensive data tracking capabilities.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture

The client is built with React 18 and TypeScript, using Vite as the build tool. The UI leverages shadcn/ui components built on Radix UI primitives with Tailwind CSS for styling. The application uses Wouter for lightweight client-side routing and TanStack Query for server state management.

**Key architectural decisions:**
- **Component-based architecture**: Modular components with clear separation of concerns
- **Custom hooks**: Centralized authentication and data fetching logic
- **Form management**: React Hook Form with Zod validation for type-safe form handling
- **Responsive design**: Mobile-first approach with Tailwind CSS utilities

## Backend Architecture

The server is built with Express.js and TypeScript, following a RESTful API design pattern. The application uses a modular route structure with dedicated storage abstraction layer for database operations.

**Key architectural decisions:**
- **Middleware-based request handling**: Custom logging, authentication, and error handling
- **Role-based permissions**: Hierarchical user roles (admin, cxo, tech, clinician, viewer) with granular access control
- **Storage abstraction**: Interface-based database operations for maintainability
- **Session management**: PostgreSQL-backed sessions for authentication

## Data Storage Solutions

The application uses PostgreSQL as the primary database with Drizzle ORM for type-safe database operations. Neon Database is used as the cloud PostgreSQL provider.

**Key architectural decisions:**
- **Type-safe schema**: Drizzle schema definitions with TypeScript integration
- **Relational data model**: Comprehensive schema covering risk management, testing, releases, incidents, and compliance
- **Migration support**: Drizzle Kit for schema migrations and database management
- **Connection pooling**: Neon serverless driver with WebSocket support

## Authentication and Authorization

The system implements Replit's OpenID Connect (OIDC) authentication with passport.js strategy. Authorization uses role-based access control with hierarchical permissions.

**Key architectural decisions:**
- **Single sign-on**: OIDC integration for seamless authentication
- **Session persistence**: PostgreSQL session store with configurable TTL
- **Role hierarchy**: Numeric permission levels for flexible access control
- **Middleware protection**: Route-level permission checking

# External Dependencies

## Authentication Services
- **Replit OIDC**: Primary authentication provider using OpenID Connect
- **Passport.js**: Authentication middleware for Express.js

## Database Services
- **Neon Database**: Serverless PostgreSQL database hosting
- **Drizzle ORM**: Type-safe database toolkit and query builder

## UI Component Libraries
- **Radix UI**: Headless UI components for accessibility and behavior
- **shadcn/ui**: Pre-built component system based on Radix UI
- **Lucide React**: Icon library for consistent iconography

## Development Tools
- **Vite**: Frontend build tool and development server
- **TypeScript**: Static type checking across the entire stack
- **Tailwind CSS**: Utility-first CSS framework
- **TanStack Query**: Server state management and caching

## Cloud Infrastructure
- **Replit**: Development and hosting platform
- **WebSocket**: Real-time database connections via Neon's serverless driver

The application is designed to be self-contained with minimal external API dependencies, focusing on data sovereignty and compliance requirements for medical device quality management.