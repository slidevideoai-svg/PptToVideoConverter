# PPT to Video Converter

## Overview

This is a full-stack web application that converts PowerPoint presentations (PPT/PPTX files) to videos. The application features a React frontend with a modern UI built using shadcn/ui components and Tailwind CSS, paired with an Express.js backend. The system allows users to upload PowerPoint files, track conversion progress, and manage their video projects through an intuitive dashboard interface.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **Routing**: Wouter for client-side routing with pages for dashboard, upload, projects, and settings
- **UI Components**: shadcn/ui component library with Radix UI primitives and Tailwind CSS for styling
- **State Management**: TanStack Query (React Query) for server state management and API data fetching
- **File Handling**: React Dropzone for drag-and-drop file uploads with support for PPT/PPTX files
- **Form Management**: React Hook Form with Zod validation for form handling

### Backend Architecture
- **Framework**: Express.js with TypeScript running on Node.js
- **File Processing**: Multer middleware for handling multipart file uploads with 50MB size limit
- **Storage**: In-memory storage implementation with interfaces for future database integration
- **API Design**: RESTful API endpoints for project management, file uploads, and API configuration
- **Development**: Hot reload setup with Vite middleware integration for development

### Data Storage Solutions
- **Database ORM**: Drizzle ORM configured for PostgreSQL with type-safe schema definitions
- **Database Provider**: Neon Database (serverless PostgreSQL) for production deployment
- **Schema**: Well-defined tables for users, projects, and API configurations with proper relationships
- **Current Implementation**: In-memory storage for demo purposes with interface-based design for easy migration

### Authentication and Authorization
- **Current State**: Mock authentication with a default demo user for development
- **Session Management**: Express sessions configured with PostgreSQL session store (connect-pg-simple)
- **Future Ready**: User schema and authentication endpoints prepared for implementation

### External Service Integrations
- **File Upload**: Integrated file upload system with validation for PowerPoint file types
- **API Configuration**: Configurable external API endpoints for video conversion services
- **Progress Tracking**: Real-time status updates for file processing and conversion workflows
- **Error Handling**: Comprehensive error handling with user-friendly messaging and retry mechanisms

### Key Design Patterns
- **Separation of Concerns**: Clear separation between frontend and backend with shared schema definitions
- **Type Safety**: Full TypeScript implementation with shared types between client and server
- **Component Architecture**: Modular React components with reusable UI elements and consistent design patterns
- **API Layer**: Centralized API request handling with proper error handling and response typing
- **Progressive Enhancement**: Mobile-responsive design with touch-friendly interfaces and accessibility features

### Development and Build Pipeline
- **Hot Reload**: Vite-powered development environment with fast refresh and error overlays
- **Build Process**: Optimized production builds with code splitting and static asset handling
- **Type Checking**: Strict TypeScript configuration with path mapping for clean imports
- **Code Quality**: ESLint and Prettier integration for consistent code formatting and quality