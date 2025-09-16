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

// Video Editor Types
export interface Timeline {
  id: string;
  projectId: string | null;
  fps: number;
  duration: number; // total duration in seconds
  totalFrames: number;
  width: number;
  height: number;
  backgroundColor: string | null;
  snapToGrid: boolean | null;
  gridSize: number | null;
  playhead: number | null; // current playhead position in frames
  createdAt: Date;
  updatedAt: Date;
}

export interface Scene {
  id: string;
  timelineId: string | null;
  name: string;
  description: string | null;
  sceneNumber: number;
  startFrame: number;
  endFrame: number;
  duration: number; // duration in frames
  isVisible: boolean | null;
  isLocked: boolean | null;
  thumbnailUrl: string | null;
  metadata: Record<string, any> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Layer {
  id: string;
  sceneId: string | null;
  parentLayerId: string | null;
  name: string;
  layerType: string; // group, video, audio, text, image, shape, effect
  layerNumber: number;
  zIndex: number | null;
  isVisible: boolean | null;
  isLocked: boolean | null;
  isMuted: boolean | null;
  opacity: number | null; // 0.0 to 1.0
  blendMode: string | null;
  transform: {
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
    rotation: number;
    skewX: number;
    skewY: number;
  } | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface VisualElement {
  id: string;
  layerId: string | null;
  elementType: string; // text, image, shape, video, effect, mask
  name: string;
  startFrame: number;
  endFrame: number;
  duration: number; // duration in frames
  content: {
    // For text elements
    text?: string;
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: string;
    fontStyle?: string;
    textAlign?: string;
    lineHeight?: number;
    letterSpacing?: number;
    
    // For image/video elements
    sourceUrl?: string;
    sourceType?: string; // image, video, upload
    cropRect?: { x: number; y: number; width: number; height: number };
    
    // For shape elements
    shapeType?: string; // rectangle, circle, polygon, path
    points?: Array<{ x: number; y: number }>;
    
    // For effect elements
    effectType?: string;
    effectParams?: Record<string, any>;
  } | null;
  style: {
    x: number;
    y: number;
    width: number;
    height: number;
    opacity: number;
    rotation: number;
    scaleX: number;
    scaleY: number;
    skewX: number;
    skewY: number;
    
    // Color and appearance
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
    borderRadius?: number;
    
    // Shadow and effects
    shadowColor?: string;
    shadowBlur?: number;
    shadowOffsetX?: number;
    shadowOffsetY?: number;
    
    // Filters
    blur?: number;
    brightness?: number;
    contrast?: number;
    saturation?: number;
    hue?: number;
  } | null;
  isVisible: boolean | null;
  isLocked: boolean | null;
  zIndex: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AudioTrack {
  id: string;
  sceneId: string | null;
  name: string;
  trackType: string; // music, narration, sfx, ambient
  trackNumber: number;
  sourceUrl: string;
  sourceType: string; // upload, library, tts
  duration: number; // duration in frames
  startFrame: number;
  endFrame: number;
  volume: number | null; // 0.0 to 1.0
  pan: number | null; // -1.0 (left) to 1.0 (right)
  pitch: number | null; // playback speed multiplier
  effects: Array<{
    type: string;
    params: Record<string, any>;
  }> | null;
  fadeIn: number | null; // fade in duration in frames
  fadeOut: number | null; // fade out duration in frames
  isVisible: boolean | null;
  isLocked: boolean | null;
  isMuted: boolean | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Keyframe {
  id: string;
  visualElementId: string | null;
  audioTrackId: string | null;
  layerId: string | null;
  frame: number; // frame number when this keyframe occurs
  property: string; // property being animated (x, y, opacity, etc.)
  value: any; // the value at this keyframe
  easing: string | null; // linear, ease-in, ease-out, ease-in-out, cubic-bezier
  tension: number | null; // for spline interpolation
  bias: number | null; // for spline interpolation
  continuity: number | null; // for spline interpolation
  controlPointIn: { x: number; y: number } | null;
  controlPointOut: { x: number; y: number } | null;
  isSelected: boolean | null;
  metadata: Record<string, any> | null;
  createdAt: Date;
  updatedAt: Date;
}
