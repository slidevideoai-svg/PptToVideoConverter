import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Play, 
  Pause, 
  Square,
  SkipBack,
  SkipForward,
  ZoomIn, 
  ZoomOut,
  Volume2,
  VolumeX,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Plus,
  Trash2,
  Move3D,
  RotateCcw,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Grid3X3
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useCollaboration } from "@/contexts/collaboration-context";
import { getAudioEngine, initializeAudioEngine, type TimeUpdateInfo } from "@/lib/audio-engine";
import type { 
  Timeline, 
  Scene, 
  Layer, 
  VisualElement, 
  AudioTrack, 
  Keyframe 
} from "@/lib/types";

interface TimelineEditorProps {
  projectId: string;
  isPlaying?: boolean;
  currentFrame?: number;
  onPlayStateChange?: (isPlaying: boolean) => void;
  onFrameChange?: (frame: number) => void;
}

interface TimelineState {
  currentFrame: number;
  isPlaying: boolean;
  zoom: number; // pixels per second
  selectedLayer: string | null;
  selectedElement: string | null;
  selectedKeyframes: string[];
  playbackStartTime: number | null;
  selectedScene: string | null;
  snapToGrid: boolean;
  draggedKeyframes: Set<string>;
  dragOffset: { x: number; y: number } | null;
}

const TIMELINE_SNAP_THRESHOLD = 5; // pixels
const MIN_ZOOM = 10; // 10 pixels per second
const MAX_ZOOM = 200; // 200 pixels per second
const DEFAULT_ZOOM = 50;

// Track color mapping
const TRACK_TYPE_COLORS = {
  music: "bg-blue-500 text-white",
  narration: "bg-green-500 text-white", 
  sfx: "bg-orange-500 text-white",
  ambient: "bg-purple-500 text-white"
};

// Helper functions
const getTrackTypeColor = (trackType: string) => {
  return TRACK_TYPE_COLORS[trackType as keyof typeof TRACK_TYPE_COLORS] || "bg-gray-500 text-white";
};

const formatDuration = (seconds: number) => {
  if (!seconds) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

export default function TimelineEditor({ 
  projectId, 
  isPlaying: externalIsPlaying, 
  currentFrame: externalCurrentFrame, 
  onPlayStateChange, 
  onFrameChange 
}: TimelineEditorProps) {
  const [timelineState, setTimelineState] = useState<TimelineState>({
    currentFrame: externalCurrentFrame || 0,
    isPlaying: externalIsPlaying || false,
    zoom: DEFAULT_ZOOM,
    selectedLayer: null,
    selectedElement: null,
    selectedKeyframes: [],
    playbackStartTime: null,
    selectedScene: null,
    snapToGrid: true,
    draggedKeyframes: new Set(),
    dragOffset: null,
  });

  const timelineRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const audioEngine = getAudioEngine();
  const [isAudioEngineInitialized, setIsAudioEngineInitialized] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Collaboration functionality
  const {
    isConnected,
    sendSlideUpdate,
    sendElementUpdate,
    sendElementAdd,
    sendElementDelete,
    onSlideUpdate,
    onElementUpdate,
    onElementAdd,
    onElementDelete
  } = useCollaboration();

  // Listen for playhead updates from collaboration
  useEffect(() => {
    const unsubscribe = onSlideUpdate((change) => {
      if (change.updates?.type === 'timeline_playhead' && change.slideId === timelineState.selectedScene) {
        // Only update if not currently playing to avoid conflicts
        if (!timelineState.isPlaying && typeof change.updates.frame === 'number') {
          const clampedFrame = clampFrame(change.updates.frame);
          setTimelineState(prev => ({
            ...prev,
            currentFrame: clampedFrame
          }));
          onFrameChange?.(clampedFrame);
        }
      }
    });

    return unsubscribe;
  }, [timelineState.selectedScene, timelineState.isPlaying, onFrameChange, onSlideUpdate]);

  // Fetch timeline data
  const { data: timelines, isLoading: timelinesLoading } = useQuery<Timeline[]>({
    queryKey: ["/api/projects", projectId, "timelines"],
    queryFn: async () => {
      const response = await fetch(`/api/projects/${projectId}/timelines`);
      if (!response.ok) throw new Error("Failed to fetch timelines");
      return response.json();
    },
  });

  const timeline = timelines?.[0]; // Use first timeline for now

  // Fetch scenes for timeline
  const { data: scenes } = useQuery<Scene[]>({
    queryKey: ["/api/timelines", timeline?.id, "scenes"],
    queryFn: async () => {
      if (!timeline?.id) return [];
      const response = await fetch(`/api/timelines/${timeline.id}/scenes`);
      if (!response.ok) throw new Error("Failed to fetch scenes");
      return response.json();
    },
    enabled: !!timeline?.id,
  });

  // Fetch layers for selected scene
  const { data: layers } = useQuery<Layer[]>({
    queryKey: ["/api/scenes", timelineState.selectedScene, "layers"], 
    queryFn: async () => {
      if (!timelineState.selectedScene) return [];
      const response = await fetch(`/api/scenes/${timelineState.selectedScene}/layers`);
      if (!response.ok) throw new Error("Failed to fetch layers");
      return response.json();
    },
    enabled: !!timelineState.selectedScene,
  });

  // Fetch visual elements for layers
  const { data: visualElements } = useQuery<VisualElement[]>({
    queryKey: ["/api/layers", layers?.map(l => l.id) || [], "visual-elements"],
    queryFn: async () => {
      if (!layers || layers.length === 0) return [];
      const promises = layers.map(layer =>
        fetch(`/api/layers/${layer.id}/visual-elements`).then(r => r.json())
      );
      const results = await Promise.all(promises);
      return results.flat();
    },
    enabled: !!layers && layers.length > 0,
  });

  // Fetch audio tracks for selected scene
  const { data: audioTracks } = useQuery<AudioTrack[]>({
    queryKey: ["/api/scenes", timelineState.selectedScene, "audio-tracks"],
    queryFn: async () => {
      if (!timelineState.selectedScene) return [];
      const response = await fetch(`/api/scenes/${timelineState.selectedScene}/audio-tracks`);
      if (!response.ok) throw new Error("Failed to fetch audio tracks");
      return response.json();
    },
    enabled: !!timelineState.selectedScene,
  });

  // Fetch captions for project
  const { data: captions } = useQuery<any[]>({
    queryKey: ["/api/projects", projectId, "captions"],
    queryFn: async () => {
      const response = await fetch(`/api/projects/${projectId}/captions`);
      if (!response.ok) throw new Error("Failed to fetch captions");
      return response.json();
    },
    staleTime: 30 * 1000, // 30 seconds
  });

  // Fetch all keyframes for visual elements and audio tracks
  const { data: keyframes } = useQuery<Keyframe[]>({
    queryKey: ["/api/keyframes", visualElements?.map(e => e.id) || [], audioTracks?.map(t => t.id) || []],
    queryFn: async () => {
      const elementIds = visualElements?.map(e => e.id) || [];
      const trackIds = audioTracks?.map(t => t.id) || [];
      
      if (elementIds.length === 0 && trackIds.length === 0) return [];

      const promises: Promise<Keyframe[]>[] = [];
      
      // Fetch keyframes for visual elements
      elementIds.forEach(elementId => {
        promises.push(
          fetch(`/api/visual-elements/${elementId}/keyframes`).then(r => r.json())
        );
      });
      
      // Fetch keyframes for audio tracks
      trackIds.forEach(trackId => {
        promises.push(
          fetch(`/api/audio-tracks/${trackId}/keyframes`).then(r => r.json())
        );
      });
      
      const results = await Promise.all(promises);
      return results.flat();
    },
    enabled: (!!visualElements && visualElements.length > 0) || (!!audioTracks && audioTracks.length > 0),
  });

  // Create timeline mutation
  const createTimelineMutation = useMutation({
    mutationFn: async (timelineData: any) => {
      return apiRequest("POST", `/api/projects/${projectId}/timelines`, timelineData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "timelines"] });
      toast({ title: "Success", description: "Timeline created" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create timeline", variant: "destructive" });
    },
  });

  // Update timeline playhead mutation
  const updateTimelineMutation = useMutation({
    mutationFn: async ({ timelineId, playhead }: { timelineId: string; playhead: number }) => {
      return apiRequest("PUT", `/api/timelines/${timelineId}`, { playhead });
    },
    onSuccess: () => {
      // Don't invalidate queries for playhead updates - they happen too frequently
    },
  });

  // Create keyframe mutation
  const createKeyframeMutation = useMutation({
    mutationFn: async ({ elementId, elementType, keyframeData }: { 
      elementId: string; 
      elementType: 'visual' | 'audio'; 
      keyframeData: any 
    }) => {
      const endpoint = elementType === 'visual' 
        ? `/api/visual-elements/${elementId}/keyframes`
        : `/api/audio-tracks/${elementId}/keyframes`;
      return apiRequest("POST", endpoint, keyframeData);
    },
    onSuccess: (newKeyframe) => {
      queryClient.invalidateQueries({ queryKey: ["/api/keyframes"] });
      toast({ title: "Success", description: "Keyframe added" });
      
      // Send collaboration event
      if (isConnected && newKeyframe) {
        sendElementAdd(timelineState.selectedScene || '', {
          type: 'keyframe',
          keyframe: newKeyframe
        });
      }
    },
  });

  // Delete keyframe mutation
  const deleteKeyframeMutation = useMutation({
    mutationFn: async (keyframeId: string) => {
      return apiRequest("DELETE", `/api/keyframes/${keyframeId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/keyframes"] });
      toast({ title: "Success", description: "Keyframe deleted" });
      
      // Send collaboration event  
      if (isConnected) {
        sendElementDelete(timelineState.selectedScene || '');
      }
    },
  });

  // Update keyframe mutation
  const updateKeyframeMutation = useMutation({
    mutationFn: async ({ keyframeId, updates }: { keyframeId: string; updates: any }) => {
      return apiRequest("PUT", `/api/keyframes/${keyframeId}`, updates);
    },
    onSuccess: (updatedKeyframe) => {
      queryClient.invalidateQueries({ queryKey: ["/api/keyframes"] });
      
      // Send collaboration event
      if (isConnected) {
        sendElementUpdate(timelineState.selectedScene || '', {
          type: 'keyframe',
          keyframe: updatedKeyframe
        });
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update keyframe", variant: "destructive" });
    },
  });

  // Batch update keyframes mutation
  const batchUpdateKeyframesMutation = useMutation({
    mutationFn: async (updates: Array<{ keyframeId: string; frame: number }>) => {
      const promises = updates.map(({ keyframeId, frame }) => 
        apiRequest("PUT", `/api/keyframes/${keyframeId}`, { frame })
      );
      return Promise.all(promises);
    },
    onSuccess: (updatedKeyframes) => {
      queryClient.invalidateQueries({ queryKey: ["/api/keyframes"] });
      toast({ title: "Success", description: "Keyframes updated" });
      
      // Send collaboration event
      if (isConnected) {
        sendElementUpdate(timelineState.selectedScene || '', {
          type: 'keyframes_batch',
          keyframes: updatedKeyframes
        });
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update keyframes", variant: "destructive" });
    },
  });

  // Helper functions
  const frameToPixel = useCallback((frame: number) => {
    if (!timeline) return 0;
    return (frame / timeline.fps) * timelineState.zoom;
  }, [timeline, timelineState.zoom]);

  const pixelToFrame = useCallback((pixel: number) => {
    if (!timeline) return 0;
    return Math.round((pixel / timelineState.zoom) * timeline.fps);
  }, [timeline, timelineState.zoom]);

  const formatTime = useCallback((frame: number) => {
    if (!timeline) return "00:00";
    const seconds = frame / timeline.fps;
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const frames = frame % timeline.fps;
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}:${frames.toString().padStart(2, '0')}`;
  }, [timeline]);

  // Helper function to clamp frames within valid bounds
  const clampFrame = useCallback((frame: number) => {
    if (!timeline) return 0;
    return Math.max(0, Math.min(timeline.totalFrames - 1, Math.floor(frame)));
  }, [timeline]);

  // Helper function for snapping
  const snapFrame = useCallback((frame: number) => {
    if (!timeline || !timelineState.snapToGrid) return clampFrame(frame);
    
    const gridSize = timeline.gridSize || 10;
    // Convert pixel threshold to frame threshold based on current zoom
    const thresholdFrames = Math.max(1, Math.round(TIMELINE_SNAP_THRESHOLD / timelineState.zoom * (timeline.fps || 30)));
    
    // Snap to grid
    const snappedToGrid = Math.round(frame / gridSize) * gridSize;
    if (Math.abs(frame - snappedToGrid) <= thresholdFrames) {
      return clampFrame(snappedToGrid);
    }
    
    // Snap to existing keyframes
    if (keyframes) {
      for (const keyframe of keyframes) {
        if (Math.abs(frame - keyframe.frame) <= thresholdFrames) {
          return clampFrame(keyframe.frame);
        }
      }
    }
    
    return clampFrame(frame);
  }, [timeline, timelineState.snapToGrid, keyframes, clampFrame]);

  // Initialize audio engine
  useEffect(() => {
    const initEngine = async () => {
      try {
        const initialized = await initializeAudioEngine();
        setIsAudioEngineInitialized(initialized);
        if (!initialized) {
          toast({
            title: "Audio Error",
            description: "Failed to initialize audio engine. Audio features may not work.",
            variant: "destructive"
          });
        }
      } catch (error) {
        console.error('Failed to initialize audio engine:', error);
        toast({
          title: "Audio Error", 
          description: "Audio engine initialization failed",
          variant: "destructive"
        });
      }
    };

    initEngine();

    // Setup time update callback to sync with audio engine
    const unsubscribeTimeUpdate = audioEngine.onTimeUpdate((info: TimeUpdateInfo) => {
      if (info.isPlaying) {
        setTimelineState(prev => ({
          ...prev,
          currentFrame: info.currentFrame,
          isPlaying: info.isPlaying
        }));
        onFrameChange?.(info.currentFrame);
      }
    });

    // Cleanup on unmount
    return () => {
      unsubscribeTimeUpdate();
      audioEngine.dispose();
    };
  }, [audioEngine, toast, onFrameChange]);

  // Select first scene by default when scenes are loaded
  useEffect(() => {
    if (scenes && scenes.length > 0 && !timelineState.selectedScene) {
      setTimelineState(prev => ({
        ...prev,
        selectedScene: scenes[0].id,
      }));
    }
  }, [scenes, timelineState.selectedScene]);

  // Create default timeline if none exists
  useEffect(() => {
    if (!timelinesLoading && (!timelines || timelines.length === 0)) {
      createTimelineMutation.mutate({
        fps: 30,
        duration: 60,
        totalFrames: 1800, // 60 seconds * 30 fps
        width: 1920,
        height: 1080,
        backgroundColor: "#000000",
        snapToGrid: true,
        gridSize: 10,
        playhead: 0,
      });
    }
  }, [timelinesLoading, timelines, createTimelineMutation]);

  // Load audio tracks and setup timeline metadata in engine
  useEffect(() => {
    if (audioTracks && isAudioEngineInitialized && timeline) {
      const promises = audioTracks.map(async (track) => {
        if (track.sourceUrl) {
          const success = await audioEngine.loadTrack(track.id, track.sourceUrl, {
            startFrame: track.startFrame,
            endFrame: track.endFrame,
            duration: track.duration
          });
          
          if (success) {
            // Set initial engine state to match track data
            audioEngine.setTrackVolume(track.id, track.volume || 1.0);
            audioEngine.setTrackPan(track.id, track.pan || 0.0);
            audioEngine.setTrackMute(track.id, track.isMuted || false);
          } else {
            toast({
              title: "Audio Error",
              description: `Failed to load audio track: ${track.name}`,
              variant: "destructive"
            });
          }
        }
      });
      
      Promise.all(promises).then(() => {
        // Set timeline metadata in audio engine
        const tracksMetadata = audioTracks.map(track => ({
          id: track.id,
          startFrame: track.startFrame,
          endFrame: track.endFrame,
          duration: track.duration
        }));
        audioEngine.setTimelineMetadata(tracksMetadata, timeline.fps);
      });
    }
  }, [audioTracks, isAudioEngineInitialized, timeline, audioEngine, toast]);

  // Sync with external playback state
  useEffect(() => {
    if (externalIsPlaying !== undefined && externalIsPlaying !== timelineState.isPlaying) {
      setTimelineState(prev => ({
        ...prev,
        isPlaying: externalIsPlaying,
        playbackStartTime: externalIsPlaying ? Date.now() - (prev.currentFrame / (timeline?.fps || 30) * 1000) : null,
      }));
      
      // Sync audio engine with external state
      if (isAudioEngineInitialized && timeline) {
        if (externalIsPlaying) {
          audioEngine.playAllAtFrame(timelineState.currentFrame, timeline.fps);
        } else {
          audioEngine.pauseAll();
        }
      }
    }
  }, [externalIsPlaying, timelineState.isPlaying, timelineState.currentFrame, timeline, isAudioEngineInitialized, audioEngine]);

  // Sync with external current frame
  useEffect(() => {
    if (externalCurrentFrame !== undefined && externalCurrentFrame !== timelineState.currentFrame && !timelineState.isPlaying) {
      setTimelineState(prev => ({
        ...prev,
        currentFrame: externalCurrentFrame,
      }));
      
      // Sync audio engine with external frame
      if (isAudioEngineInitialized && timeline) {
        audioEngine.seekToFrame(externalCurrentFrame, timeline.fps);
      }
    }
  }, [externalCurrentFrame, timelineState.currentFrame, timelineState.isPlaying, isAudioEngineInitialized, timeline, audioEngine]);

  // Update playhead position from timeline data
  useEffect(() => {
    if (timeline && timeline.playhead !== null && !timelineState.isPlaying && externalCurrentFrame === undefined) {
      setTimelineState(prev => ({
        ...prev,
        currentFrame: timeline.playhead || 0,
      }));
    }
  }, [timeline, timelineState.isPlaying, externalCurrentFrame]);

  // Handle timeline end detection
  useEffect(() => {
    if (timelineState.isPlaying && timeline && timelineState.currentFrame >= timeline.totalFrames - 1) {
      // Stop at end (totalFrames - 1 is max valid frame)
      const endFrame = timeline.totalFrames - 1;
      setTimelineState(prev => ({
        ...prev,
        isPlaying: false,
        currentFrame: endFrame,
        playbackStartTime: null,
      }));
      onPlayStateChange?.(false);
      onFrameChange?.(endFrame);
      
      // Stop audio engine
      if (isAudioEngineInitialized) {
        audioEngine.stopAll();
      }
    }
  }, [timelineState.isPlaying, timelineState.currentFrame, timeline, onPlayStateChange, onFrameChange, isAudioEngineInitialized, audioEngine]);

  // Update timeline playhead in database (debounced)
  useEffect(() => {
    if (!timeline || timelineState.isPlaying) return;
    
    const timeoutId = setTimeout(() => {
      updateTimelineMutation.mutate({
        timelineId: timeline.id,
        playhead: timelineState.currentFrame,
      });
    }, 500); // Debounce by 500ms

    return () => clearTimeout(timeoutId);
  }, [timelineState.currentFrame, timeline, timelineState.isPlaying, updateTimelineMutation]);

  // Event handlers
  const handlePlayPause = async () => {
    if (!timeline || !isAudioEngineInitialized) return;
    
    const newIsPlaying = !timelineState.isPlaying;
    
    setTimelineState(prev => ({
      ...prev,
      isPlaying: newIsPlaying,
      playbackStartTime: newIsPlaying ? Date.now() - (prev.currentFrame / timeline.fps * 1000) : null,
    }));
    
    // Control audio engine
    if (newIsPlaying) {
      await audioEngine.playAllAtFrame(timelineState.currentFrame, timeline.fps);
    } else {
      audioEngine.pauseAll();
    }
    
    // Notify parent component
    onPlayStateChange?.(newIsPlaying);
  };

  const handleStop = async () => {
    const newFrame = 0;
    setTimelineState(prev => ({
      ...prev,
      isPlaying: false,
      currentFrame: newFrame,
      playbackStartTime: null,
    }));
    
    // Stop and reset audio engine
    if (isAudioEngineInitialized && timeline) {
      audioEngine.stopAll();
      await audioEngine.seekToFrame(newFrame, timeline.fps);
    }
    
    // Notify parent components
    onPlayStateChange?.(false);
    onFrameChange?.(newFrame);
  };

  const handleTimelineClick = async (event: React.MouseEvent<HTMLDivElement>) => {
    if (!timeline || !timelineRef.current) return;
    
    const rect = timelineRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const rawFrame = pixelToFrame(x);
    const frame = snapFrame(rawFrame);
    
    setTimelineState(prev => ({
      ...prev,
      currentFrame: frame,
      isPlaying: false,
      playbackStartTime: null,
    }));
    
    // Seek audio engine to new frame position
    if (isAudioEngineInitialized) {
      await audioEngine.seekToFrame(frame, timeline.fps);
    }
    
    // Notify parent components
    onPlayStateChange?.(false);
    onFrameChange?.(frame);
    
    // Send collaboration event for playhead update
    if (isConnected && Math.abs(frame - timelineState.currentFrame) > 1) {
      sendSlideUpdate(timelineState.selectedScene || '', {
        type: 'timeline_playhead',
        frame: frame,
        isPlaying: false
      });
    }
  };

  const handleZoom = (direction: 'in' | 'out') => {
    setTimelineState(prev => ({
      ...prev,
      zoom: direction === 'in' 
        ? Math.min(MAX_ZOOM, prev.zoom * 1.2)
        : Math.max(MIN_ZOOM, prev.zoom / 1.2),
    }));
  };

  const handleAddKeyframe = (elementId: string, elementType: 'visual' | 'audio', property: string) => {
    if (elementType === 'visual') {
      const element = visualElements?.find(e => e.id === elementId);
      if (!element) return;
      
      // Get current value of the property
      let currentValue: any = 0;
      if (property in (element.style || {})) {
        currentValue = (element.style as any)?.[property] || 0;
      }
      
      createKeyframeMutation.mutate({
        elementId,
        elementType,
        keyframeData: {
          frame: timelineState.currentFrame,
          property,
          value: currentValue,
          easing: "linear",
        },
      });
    } else {
      const element = audioTracks?.find(t => t.id === elementId);
      if (!element) return;
      
      // Get current value of the property
      let currentValue: any = 0;
      if (property in element) {
        currentValue = (element as any)[property] || 0;
      }
      
      createKeyframeMutation.mutate({
        elementId,
        elementType,
        keyframeData: {
          frame: timelineState.currentFrame,
          property,
          value: currentValue,
          easing: "linear",
        },
      });
    }
  };

  const handleDeleteKeyframe = (keyframeId: string) => {
    deleteKeyframeMutation.mutate(keyframeId);
  };

  const handleKeyframeSelect = (keyframeId: string, multiSelect = false) => {
    setTimelineState(prev => {
      if (multiSelect) {
        const newSelection = prev.selectedKeyframes.includes(keyframeId)
          ? prev.selectedKeyframes.filter(id => id !== keyframeId)
          : [...prev.selectedKeyframes, keyframeId];
        return { ...prev, selectedKeyframes: newSelection };
      } else {
        return { ...prev, selectedKeyframes: [keyframeId] };
      }
    });
  };

  // Keyframe drag handlers
  const handleKeyframeMouseDown = useCallback((keyframeId: string, event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    
    // Add to selection if not already selected
    if (!timelineState.selectedKeyframes.includes(keyframeId)) {
      handleKeyframeSelect(keyframeId, event.ctrlKey || event.metaKey);
    }
    
    // Start drag operation
    const rect = timelineRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    const startX = event.clientX;
    const startFrame = timelineState.currentFrame;
    
    setTimelineState(prev => ({
      ...prev,
      draggedKeyframes: new Set([keyframeId, ...prev.selectedKeyframes]),
      dragOffset: { x: startX - rect.left, y: event.clientY - rect.top },
    }));
    
    const handleMouseMove = (e: MouseEvent) => {
      if (!timelineRef.current) return;
      
      const rect = timelineRef.current.getBoundingClientRect();
      const deltaX = e.clientX - startX;
      const deltaFrames = pixelToFrame(deltaX);
      
      // Update visual feedback - don't mutate DB yet
      setTimelineState(prev => ({ ...prev, dragOffset: { x: e.clientX - rect.left, y: e.clientY - rect.top } }));
    };
    
    const handleMouseUp = (e: MouseEvent) => {
      if (!timelineRef.current) return;
      
      const rect = timelineRef.current.getBoundingClientRect();
      const deltaX = e.clientX - startX;
      const deltaFrames = Math.round(pixelToFrame(deltaX));
      
      if (Math.abs(deltaFrames) > 0 && keyframes) {
        // Apply the frame changes to selected keyframes
        const updates = timelineState.selectedKeyframes
          .filter(id => timelineState.draggedKeyframes.has(id))
          .map(id => {
            const keyframe = keyframes.find(kf => kf.id === id);
            if (!keyframe) return null;
            
            const newFrame = snapFrame(keyframe.frame + deltaFrames);
            return { keyframeId: id, frame: newFrame };
          })
          .filter(Boolean) as Array<{ keyframeId: string; frame: number }>;
        
        if (updates.length > 0) {
          batchUpdateKeyframesMutation.mutate(updates);
        }
      }
      
      // Clean up drag state
      setTimelineState(prev => ({
        ...prev,
        draggedKeyframes: new Set(),
        dragOffset: null,
      }));
      
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [timelineState, keyframes, handleKeyframeSelect, pixelToFrame, snapFrame, batchUpdateKeyframesMutation]);

  // Toggle scene visibility
  const handleToggleSceneVisibility = useCallback((sceneId: string) => {
    // TODO: Implement scene visibility toggle
    toast({ title: "Info", description: "Scene visibility toggle coming soon" });
  }, [toast]);

  // Toggle scene lock
  const handleToggleSceneLock = useCallback((sceneId: string) => {
    // TODO: Implement scene lock toggle
    toast({ title: "Info", description: "Scene lock toggle coming soon" });
  }, [toast]);

  if (timelinesLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">Loading timeline...</div>
      </div>
    );
  }

  if (!timeline) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-muted-foreground mb-4">No timeline found for this project</p>
          <Button 
            onClick={() => createTimelineMutation.mutate({
              fps: 30,
              duration: 60,
              totalFrames: 1800,
              width: 1920,
              height: 1080,
            })}
            data-testid="button-create-timeline"
          >
            Create Timeline
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-background">
      {/* Timeline Controls */}
      <div className="flex items-center gap-4 p-4 border-b bg-card">
        <div className="flex items-center gap-2">
          <Button 
            variant="ghost" 
            size="sm"
            onClick={handlePlayPause}
            data-testid="button-play-pause"
          >
            {timelineState.isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </Button>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={handleStop}
            data-testid="button-stop"
          >
            <Square className="h-4 w-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => {
              const newFrame = clampFrame(timelineState.currentFrame - 1);
              setTimelineState(prev => ({ ...prev, currentFrame: newFrame }));
              onFrameChange?.(newFrame);
            }}
            data-testid="button-prev-frame"
          >
            <SkipBack className="h-4 w-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => {
              const newFrame = clampFrame(timelineState.currentFrame + 1);
              setTimelineState(prev => ({ ...prev, currentFrame: newFrame }));
              onFrameChange?.(newFrame);
            }}
            data-testid="button-next-frame"
          >
            <SkipForward className="h-4 w-4" />
          </Button>
        </div>

        <Separator orientation="vertical" className="h-6" />

        {/* Scene Selector */}
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">Scene:</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (!scenes || scenes.length === 0) return;
              const currentIndex = scenes.findIndex(s => s.id === timelineState.selectedScene);
              const prevIndex = currentIndex > 0 ? currentIndex - 1 : scenes.length - 1;
              setTimelineState(prev => ({ ...prev, selectedScene: scenes[prevIndex].id }));
            }}
            disabled={!scenes || scenes.length <= 1}
            data-testid="button-prev-scene"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          
          <Select
            value={timelineState.selectedScene || ""}
            onValueChange={(sceneId) => {
              setTimelineState(prev => ({ ...prev, selectedScene: sceneId }));
            }}
          >
            <SelectTrigger className="w-48" data-testid="select-scene">
              <SelectValue placeholder="Select scene">
                {scenes?.find(s => s.id === timelineState.selectedScene)?.name || "No scene selected"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {scenes?.map((scene) => (
                <SelectItem key={scene.id} value={scene.id}>
                  {scene.name} ({formatTime(scene.startFrame)}-{formatTime(scene.endFrame)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (!scenes || scenes.length === 0) return;
              const currentIndex = scenes.findIndex(s => s.id === timelineState.selectedScene);
              const nextIndex = currentIndex < scenes.length - 1 ? currentIndex + 1 : 0;
              setTimelineState(prev => ({ ...prev, selectedScene: scenes[nextIndex].id }));
            }}
            disabled={!scenes || scenes.length <= 1}
            data-testid="button-next-scene"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <Separator orientation="vertical" className="h-6" />

        <div className="flex items-center gap-2">
          <span className="text-sm font-mono" data-testid="text-current-time">
            {formatTime(timelineState.currentFrame)}
          </span>
          <span className="text-muted-foreground">/</span>
          <span className="text-sm font-mono text-muted-foreground">
            {formatTime(timeline.totalFrames - 1)}
          </span>
        </div>

        <Separator orientation="vertical" className="h-6" />

        <div className="flex items-center gap-2">
          {/* Snap Toggle */}
          <Button 
            variant={timelineState.snapToGrid ? "default" : "outline"}
            size="sm"
            onClick={() => setTimelineState(prev => ({ ...prev, snapToGrid: !prev.snapToGrid }))}
            data-testid="button-toggle-snap"
            title="Toggle snap to grid"
          >
            <Grid3X3 className="h-4 w-4" />
          </Button>
          
          <Separator orientation="vertical" className="h-4" />
          
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => handleZoom('out')}
            data-testid="button-zoom-out"
          >
            <ZoomOut className="h-4 w-4" />
          </Button>
          <span className="text-sm">{Math.round(timelineState.zoom)}px/s</span>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => handleZoom('in')}
            data-testid="button-zoom-in"
          >
            <ZoomIn className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Timeline Area */}
      <div className="flex-1 flex">
        {/* Track Headers */}
        <div className="w-64 border-r bg-card">
          <div className="h-10 border-b flex items-center px-4 bg-muted">
            <span className="text-sm font-medium">Tracks</span>
          </div>
          
          <ScrollArea className="h-[calc(100%-40px)]">
            <div className="space-y-1 p-2">
              {/* Visual Element Tracks */}
              {layers?.map((layer) => (
                <div key={layer.id} className="space-y-1">
                  <div
                    className={`flex items-center gap-2 p-2 rounded text-sm cursor-pointer ${
                      timelineState.selectedLayer === layer.id 
                        ? "bg-primary text-primary-foreground" 
                        : "hover:bg-muted"
                    }`}
                    onClick={() => setTimelineState(prev => ({ ...prev, selectedLayer: layer.id }))}
                    data-testid={`track-layer-${layer.id}`}
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-6 h-6 p-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        // TODO: Toggle layer visibility
                      }}
                    >
                      {layer.isVisible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    </Button>
                    
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-6 h-6 p-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        // TODO: Toggle layer lock
                      }}
                    >
                      {layer.isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    </Button>

                    <Badge variant="secondary" className="text-xs">
                      {layer.layerType}
                    </Badge>
                    
                    <span className="flex-1 truncate">{layer.name}</span>
                  </div>

                  {/* Visual Elements in this layer */}
                  {visualElements?.filter(elem => elem.layerId === layer.id).map((element) => (
                    <div
                      key={element.id}
                      className={`flex items-center gap-2 p-2 pl-8 rounded text-sm cursor-pointer ${
                        timelineState.selectedElement === element.id 
                          ? "bg-secondary" 
                          : "hover:bg-muted/50"
                      }`}
                      onClick={() => setTimelineState(prev => ({ ...prev, selectedElement: element.id }))}
                      data-testid={`track-element-${element.id}`}
                    >
                      <Badge variant="outline" className="text-xs">
                        {element.elementType}
                      </Badge>
                      <span className="flex-1 truncate">{element.name}</span>
                    </div>
                  ))}
                </div>
              ))}

              {/* Audio Tracks */}
              {audioTracks?.map((track) => (
                <div
                  key={track.id}
                  className={`flex items-center gap-2 p-2 rounded text-sm cursor-pointer ${
                    timelineState.selectedElement === track.id 
                      ? "bg-secondary" 
                      : "hover:bg-muted"
                  }`}
                  onClick={() => setTimelineState(prev => ({ ...prev, selectedElement: track.id }))}
                  data-testid={`track-audio-${track.id}`}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-6 h-6 p-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      // TODO: Toggle track mute via audio engine
                    }}
                  >
                    {track.isMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                  </Button>
                  
                  <Badge variant="secondary" className={`text-xs ${getTrackTypeColor(track.trackType)}`}>
                    {track.trackType}
                  </Badge>
                  
                  <span className="flex-1 truncate">{track.name}</span>
                  
                  <div className="text-xs text-muted-foreground">
                    {formatDuration(track.duration / (timeline?.fps || 30))}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>

        {/* Timeline Canvas */}
        <div className="flex-1 relative">
          {/* Time Ruler */}
          <div className="h-10 border-b bg-muted relative overflow-hidden">
            <div className="absolute inset-0" style={{ width: frameToPixel(timeline.totalFrames) }}>
              {/* Time markers */}
              {Array.from({ length: Math.ceil(timeline.duration) + 1 }, (_, i) => (
                <div
                  key={i}
                  className="absolute top-0 h-full border-l border-border/50"
                  style={{ left: frameToPixel(i * timeline.fps) }}
                >
                  <span className="absolute top-1 left-1 text-xs text-muted-foreground">
                    {i}s
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Timeline Tracks */}
          <div 
            className="flex-1 relative overflow-auto cursor-pointer"
            ref={timelineRef}
            onClick={handleTimelineClick}
            data-testid="timeline-canvas"
          >
            <div 
              className="relative" 
              style={{ 
                width: frameToPixel(timeline.totalFrames),
                minHeight: 400,
              }}
            >
              {/* Background grid */}
              <div className="absolute inset-0">
                {Array.from({ length: Math.ceil(timeline.duration * timeline.fps / 5) }, (_, i) => (
                  <div
                    key={i}
                    className="absolute top-0 bottom-0 border-l border-border/20"
                    style={{ left: frameToPixel(i * 5) }}
                  />
                ))}
              </div>

              {/* Visual Element Bars and Keyframes */}
              {visualElements?.map((element, elementIndex) => (
                <div key={element.id} className="relative">
                  {/* Element bar */}
                  <div
                    className="absolute h-8 bg-blue-500/30 border border-blue-500 rounded"
                    style={{
                      left: frameToPixel(element.startFrame),
                      width: frameToPixel(element.duration),
                      top: elementIndex * 40 + 10,
                    }}
                  />
                  
                  {/* Keyframes for this element */}
                  {keyframes?.filter(kf => kf.visualElementId === element.id).map((keyframe) => (
                    <div
                      key={keyframe.id}
                      className={`absolute w-3 h-3 rounded-full cursor-pointer border-2 ${
                        timelineState.selectedKeyframes.includes(keyframe.id)
                          ? "bg-yellow-400 border-yellow-600"
                          : "bg-blue-600 border-blue-800"
                      }`}
                      style={{
                        left: frameToPixel(keyframe.frame) - 6,
                        top: elementIndex * 40 + 16,
                      }}
                      onMouseDown={(e) => handleKeyframeMouseDown(keyframe.id, e)}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!timelineState.draggedKeyframes.has(keyframe.id)) {
                          handleKeyframeSelect(keyframe.id, e.ctrlKey || e.metaKey);
                        }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        handleDeleteKeyframe(keyframe.id);
                      }}
                      title={`${keyframe.property}: ${keyframe.value} @ ${formatTime(keyframe.frame)}`}
                      data-testid={`keyframe-${keyframe.id}`}
                    />
                  ))}
                </div>
              ))}

              {/* Audio Track Bars and Keyframes */}
              {audioTracks?.map((track, trackIndex) => {
                const yOffset = (visualElements?.length || 0) * 40 + trackIndex * 60;
                const trackWidth = frameToPixel(track.duration);
                const isSelected = timelineState.selectedElement === track.id;
                
                return (
                  <div key={track.id} className="relative">
                    {/* Enhanced Audio Track bar with waveform */}
                    <div
                      className={`absolute h-12 rounded border-2 overflow-hidden cursor-pointer transition-all ${
                        isSelected
                          ? 'border-blue-400 shadow-lg'
                          : 'border-gray-400/50 hover:border-gray-400'
                      }`}
                      style={{
                        left: frameToPixel(track.startFrame),
                        width: trackWidth,
                        top: yOffset + 10,
                        background: `linear-gradient(to bottom, ${
                          track.trackType === 'music' ? 'rgba(59, 130, 246, 0.3)' :
                          track.trackType === 'narration' ? 'rgba(34, 197, 94, 0.3)' :
                          track.trackType === 'sfx' ? 'rgba(249, 115, 22, 0.3)' :
                          'rgba(168, 85, 247, 0.3)'
                        }, rgba(0, 0, 0, 0.1))`
                      }}
                      onClick={() => setTimelineState(prev => ({ ...prev, selectedElement: track.id }))}
                      data-testid={`timeline-audio-track-${track.id}`}
                    >
                      {/* Track header */}
                      <div className="flex items-center justify-between px-2 py-1 h-4 bg-black/20">
                        <div className="flex items-center gap-1">
                          <div className={`px-1 py-0.5 rounded text-xs font-medium ${getTrackTypeColor(track.trackType)}`}>
                            {track.trackType.slice(0, 3).toUpperCase()}
                          </div>
                          <span className="text-xs text-white font-medium truncate max-w-20">
                            {track.name}
                          </span>
                        </div>
                        
                        <div className="flex items-center gap-1">
                          {track.isMuted && <VolumeX className="h-3 w-3 text-red-400" />}
                          <span className="text-xs text-gray-300">
                            {formatDuration(track.duration / (timeline?.fps || 30))}
                          </span>
                        </div>
                      </div>
                      
                      {/* Simplified waveform visualization */}
                      <div className="h-8 flex items-center px-1 relative overflow-hidden">
                        {/* Generate simplified waveform bars */}
                        {Array.from({ length: Math.min(Math.floor(trackWidth / 4), 50) }, (_, i) => {
                          const barHeight = Math.random() * 20 + 4; // Random height for demo
                          const opacity = 0.4 + Math.random() * 0.4;
                          return (
                            <div
                              key={i}
                              className={`w-1 mx-0.5 rounded-sm ${
                                track.trackType === 'music' ? 'bg-blue-400' :
                                track.trackType === 'narration' ? 'bg-green-400' :
                                track.trackType === 'sfx' ? 'bg-orange-400' :
                                'bg-purple-400'
                              }`}
                              style={{ 
                                height: `${barHeight}px`,
                                opacity: opacity
                              }}
                            />
                          );
                        })}
                        
                        {/* Playback progress overlay */}
                        {timelineState.isPlaying && (
                          <div 
                            className="absolute top-0 left-0 h-full bg-white/20 transition-all"
                            style={{ 
                              width: `${Math.max(0, Math.min(100, 
                                ((timelineState.currentFrame - track.startFrame) / track.duration) * 100
                              ))}%`
                            }}
                          />
                        )}
                      </div>
                      
                      {/* Volume indicator bar */}
                      <div 
                        className="absolute bottom-0 left-0 h-0.5 bg-green-400 transition-all"
                        style={{ width: `${(track.volume || 1.0) * 100}%` }}
                      />
                    </div>
                    
                    {/* Resize handles */}
                    {isSelected && (
                      <>
                        <div
                          className="absolute w-2 h-12 cursor-ew-resize bg-blue-500/70 hover:bg-blue-500 rounded-l"
                          style={{
                            left: frameToPixel(track.startFrame) - 1,
                            top: yOffset + 10,
                          }}
                          title="Resize track start"
                        />
                        <div
                          className="absolute w-2 h-12 cursor-ew-resize bg-blue-500/70 hover:bg-blue-500 rounded-r"
                          style={{
                            left: frameToPixel(track.startFrame) + trackWidth - 1,
                            top: yOffset + 10,
                          }}
                          title="Resize track end"
                        />
                      </>
                    )}
                    
                    {/* Keyframes for this track */}
                    {keyframes?.filter(kf => kf.audioTrackId === track.id).map((keyframe) => (
                      <div
                        key={keyframe.id}
                        className={`absolute w-3 h-3 rounded-full cursor-pointer border-2 shadow-sm ${
                          timelineState.selectedKeyframes.includes(keyframe.id)
                            ? "bg-yellow-400 border-yellow-600"
                            : `${
                              track.trackType === 'music' ? 'bg-blue-600 border-blue-800' :
                              track.trackType === 'narration' ? 'bg-green-600 border-green-800' :
                              track.trackType === 'sfx' ? 'bg-orange-600 border-orange-800' :
                              'bg-purple-600 border-purple-800'
                            }`
                        }`}
                        style={{
                          left: frameToPixel(keyframe.frame) - 6,
                          top: yOffset + 28,
                        }}
                        onMouseDown={(e) => handleKeyframeMouseDown(keyframe.id, e)}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!timelineState.draggedKeyframes.has(keyframe.id)) {
                            handleKeyframeSelect(keyframe.id, e.ctrlKey || e.metaKey);
                          }
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          handleDeleteKeyframe(keyframe.id);
                        }}
                        title={`${keyframe.property}: ${keyframe.value} @ ${formatDuration(keyframe.frame / (timeline?.fps || 30))}`}
                        data-testid={`keyframe-audio-${keyframe.id}`}
                      />
                    ))}
                  </div>
                );
              })}

              {/* Caption Tracks */}
              {captions?.filter(caption => caption.status === 'completed').map((caption, captionIndex) => {
                const yOffset = (visualElements?.length || 0) * 40 + (audioTracks?.length || 0) * 60 + captionIndex * 50;
                const isSelected = timelineState.selectedElement === caption.id;
                
                // For demo purposes, assume captions sync with timeline duration
                const captionDuration = caption.duration || 0;
                const captionFrames = Math.floor(captionDuration * (timeline?.fps || 30));
                const captionWidth = frameToPixel(captionFrames);
                
                return (
                  <div key={caption.id} className="relative">
                    {/* Caption Track Header */}
                    <div
                      className={`absolute h-10 rounded border-2 overflow-hidden cursor-pointer transition-all ${
                        isSelected
                          ? 'border-teal-400 shadow-lg bg-teal-50/30'
                          : 'border-teal-400/50 hover:border-teal-400 bg-teal-50/10'
                      }`}
                      style={{
                        left: 0,
                        width: captionWidth || 200, // Default width if duration not available
                        top: yOffset + 10,
                        background: `linear-gradient(to bottom, rgba(20, 184, 166, 0.2), rgba(20, 184, 166, 0.1))`
                      }}
                      onClick={() => setTimelineState(prev => ({ ...prev, selectedElement: caption.id }))}
                      data-testid={`timeline-caption-track-${caption.id}`}
                    >
                      {/* Track header */}
                      <div className="flex items-center justify-between px-2 py-1 h-4 bg-teal-600/20">
                        <div className="flex items-center gap-1">
                          <div className="px-1 py-0.5 rounded text-xs font-medium bg-teal-600 text-white">
                            SRT
                          </div>
                          <span className="text-xs text-teal-800 dark:text-teal-200 font-medium truncate max-w-20">
                            {caption.title}
                          </span>
                        </div>
                        
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-teal-700 dark:text-teal-300">
                            {caption.segmentCount} segments
                          </span>
                        </div>
                      </div>
                      
                      {/* Caption segments visualization */}
                      <div className="h-6 flex items-center px-1 relative overflow-hidden">
                        {/* Generate caption segment bars */}
                        {Array.from({ length: Math.min(caption.segmentCount || 10, 20) }, (_, i) => {
                          const segmentWidth = (captionWidth || 200) / (caption.segmentCount || 10);
                          return (
                            <div
                              key={i}
                              className="h-4 mx-0.5 rounded-sm bg-teal-500/60 border border-teal-600/30"
                              style={{ 
                                width: `${Math.max(segmentWidth - 2, 8)}px`,
                                minWidth: '8px'
                              }}
                              title={`Caption segment ${i + 1}`}
                            />
                          );
                        })}
                        
                        {/* Current caption highlight during playback */}
                        {timelineState.isPlaying && captionDuration > 0 && (
                          <div 
                            className="absolute top-0 left-0 h-full bg-teal-400/40 transition-all border-r-2 border-teal-600"
                            style={{ 
                              width: `${Math.max(0, Math.min(100, 
                                (timelineState.currentFrame / captionFrames) * 100
                              ))}%`
                            }}
                          />
                        )}
                      </div>
                    </div>
                    
                    {/* Resize handles for selected caption track */}
                    {isSelected && (
                      <>
                        <div
                          className="absolute w-2 h-10 cursor-ew-resize bg-teal-500/70 hover:bg-teal-500 rounded-l"
                          style={{
                            left: -1,
                            top: yOffset + 10,
                          }}
                          title="Adjust caption start time"
                        />
                        <div
                          className="absolute w-2 h-10 cursor-ew-resize bg-teal-500/70 hover:bg-teal-500 rounded-r"
                          style={{
                            left: (captionWidth || 200) - 1,
                            top: yOffset + 10,
                          }}
                          title="Adjust caption end time"
                        />
                      </>
                    )}
                    
                    {/* Individual caption segments as timeline markers */}
                    {caption.segments?.slice(0, 10).map((segment: any, segmentIndex: number) => {
                      // Calculate segment position based on timing
                      const segmentStartFrame = Math.floor((segment.startTime || 0) * (timeline?.fps || 30));
                      const segmentDurationFrames = Math.floor(((segment.endTime || 0) - (segment.startTime || 0)) * (timeline?.fps || 30));
                      
                      return (
                        <div
                          key={segment.id}
                          className="absolute rounded cursor-pointer border border-teal-600/40 bg-teal-400/20 hover:bg-teal-400/40 transition-colors"
                          style={{
                            left: frameToPixel(segmentStartFrame),
                            width: Math.max(frameToPixel(segmentDurationFrames), 20),
                            height: 6,
                            top: yOffset + 32,
                          }}
                          title={`"${segment.text.substring(0, 50)}..." (${formatDuration(segment.startTime)} - ${formatDuration(segment.endTime)})`}
                          data-testid={`caption-segment-${segment.id}`}
                        />
                      );
                    })}
                  </div>
                );
              })}

              {/* Playhead */}
              <div
                ref={playheadRef}
                className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10 pointer-events-none"
                style={{ left: frameToPixel(timelineState.currentFrame) }}
                data-testid="timeline-playhead"
              >
                <div className="absolute -top-2 -left-1 w-2 h-4 bg-red-500 rounded-t" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Property Panel */}
      {timelineState.selectedElement && (
        <div className="border-t bg-card p-4 h-32">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium">Animation Properties</h3>
            <div className="flex items-center gap-2">
              {/* Quick keyframe buttons for common properties */}
              {['x', 'y', 'opacity', 'rotation', 'scaleX', 'scaleY'].map((property) => (
                <Button
                  key={property}
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const element = visualElements?.find(e => e.id === timelineState.selectedElement);
                    const track = audioTracks?.find(t => t.id === timelineState.selectedElement);
                    
                    if (element) {
                      handleAddKeyframe(element.id, 'visual', property);
                    } else if (track && ['volume', 'pan'].includes(property)) {
                      handleAddKeyframe(track.id, 'audio', property);
                    }
                  }}
                  data-testid={`button-add-keyframe-${property}`}
                >
                  <Plus className="h-3 w-3 mr-1" />
                  {property}
                </Button>
              ))}
            </div>
          </div>
          
          {/* Show selected keyframes info */}
          {timelineState.selectedKeyframes.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {timelineState.selectedKeyframes.length} keyframe(s) selected
              </p>
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    timelineState.selectedKeyframes.forEach(id => {
                      handleDeleteKeyframe(id);
                    });
                    setTimelineState(prev => ({ ...prev, selectedKeyframes: [] }));
                  }}
                  data-testid="button-delete-selected-keyframes"
                >
                  <Trash2 className="h-3 w-3 mr-1" />
                  Delete Selected
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}