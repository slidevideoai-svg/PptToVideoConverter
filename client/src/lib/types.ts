export type ProjectStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface Project {
  id: string;
  userId: string | null;
  name: string;
  fileName: string;
  fileSize: number;
  slideCount: number | null;
  status: ProjectStatus;
  progress: number | null;
  errorMessage: string | null;
  videoUrl: string | null;
  thumbnailUrl: string | null;
  duration: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ApiConfig {
  id: string;
  userId: string | null;
  endpointUrl: string;
  hasApiKey: boolean;
  headers: Record<string, string> | null;
  isActive: string | null;
  createdAt: Date;
}

export interface ApiConfigResponse {
  id: string;
  userId: string | null;
  endpointUrl: string;
  hasApiKey: boolean;
  headers: Record<string, string> | null;
  isActive: string | null;
  createdAt: string;
}

export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export interface Template {
  id: string;
  name: string;
  description: string | null;
  category: string;
  thumbnail: string | null;
  config: Record<string, any> | null;
  isPublic: boolean | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Slide {
  id: string;
  projectId: string | null;
  slideNumber: number;
  title: string | null;
  content: Record<string, any> | null;
  duration: number | null;
  transition: string | null;
  background: { type: string; value: string } | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SlideElement {
  id: string;
  slideId: string | null;
  type: string; // character, text, image, effect, animation
  content: Record<string, any> | null;
  position: { x: number; y: number; width: number; height: number } | null;
  animation: { type: string; duration: number; delay: number } | null;
  zIndex: number | null;
  createdAt: Date;
  updatedAt: Date;
}
