import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { 
  Subtitles, 
  Download, 
  Settings, 
  Edit3, 
  Trash2, 
  Play, 
  Plus, 
  FileText,
  Clock,
  Languages,
  Eye,
  EyeOff,
  RefreshCw,
  Save,
  X
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface Caption {
  id: string;
  projectId: string;
  ttsJobId?: string;
  title: string;
  language: string;
  format: 'srt' | 'vtt' | 'ass';
  status: 'generating' | 'completed' | 'failed';
  filePath?: string;
  fileSize?: number;
  segmentCount: number;
  duration?: number;
  createdAt: string;
  updatedAt: string;
  createdById: string;
  lastModifiedById?: string;
  segments?: CaptionSegment[];
}

interface CaptionSegment {
  id: string;
  captionId: string;
  sequenceNumber: number;
  startTime: number;
  endTime: number;
  text: string;
  speakerName?: string;
  confidence?: number;
  createdAt: string;
  updatedAt: string;
}

interface CaptionJob {
  id: string;
  userId: string;
  projectId?: string;
  ttsJobId?: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  settings: any;
  result?: any;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

interface CaptionsPanelProps {
  projectId: string;
  className?: string;
  onCaptionSelected?: (captionId: string) => void;
  selectedCaptionId?: string;
}

interface CaptionGenerationSettings {
  format: 'srt' | 'vtt' | 'ass';
  language: string;
  maxCharsPerLine: number;
  maxLinesPerSegment: number;
  minSegmentDuration: number;
  maxSegmentDuration: number;
  segmentGap: number;
  wordsPerMinute: number;
  autoSync: boolean;
  splitOnPunctuation: boolean;
  preserveParagraphs: boolean;
}

const defaultSettings: CaptionGenerationSettings = {
  format: 'srt',
  language: 'en',
  maxCharsPerLine: 32,
  maxLinesPerSegment: 2,
  minSegmentDuration: 1.0,
  maxSegmentDuration: 6.0,
  segmentGap: 0.2,
  wordsPerMinute: 180,
  autoSync: true,
  splitOnPunctuation: true,
  preserveParagraphs: false
};

function CaptionCard({ caption, onEdit, onDelete, onDownload, onPreview }: {
  caption: Caption;
  onEdit: (captionId: string) => void;
  onDelete: (captionId: string) => void;
  onDownload: (captionId: string) => void;
  onPreview: (captionId: string) => void;
}) {
  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'N/A';
    const kb = bytes / 1024;
    return kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb.toFixed(1)} KB`;
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return 'N/A';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Card className="mb-4" data-testid={`caption-card-${caption.id}`}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Subtitles className="w-4 h-4 text-muted-foreground" />
            <CardTitle className="text-sm">{caption.title}</CardTitle>
            <Badge 
              variant={caption.status === 'completed' ? 'default' : caption.status === 'failed' ? 'destructive' : 'secondary'}
              className="text-xs"
            >
              {caption.status}
            </Badge>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onPreview(caption.id)}
              data-testid={`button-preview-${caption.id}`}
            >
              <Eye className="w-3 h-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onEdit(caption.id)}
              disabled={caption.status !== 'completed'}
              data-testid={`button-edit-${caption.id}`}
            >
              <Edit3 className="w-3 h-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDownload(caption.id)}
              disabled={caption.status !== 'completed'}
              data-testid={`button-download-${caption.id}`}
            >
              <Download className="w-3 h-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDelete(caption.id)}
              data-testid={`button-delete-${caption.id}`}
            >
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid grid-cols-2 gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <Languages className="w-3 h-3" />
            <span>{caption.format.toUpperCase()}</span>
            <span>•</span>
            <span>{caption.language.toUpperCase()}</span>
          </div>
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>{formatDuration(caption.duration)}</span>
          </div>
          <div className="flex items-center gap-1">
            <FileText className="w-3 h-3" />
            <span>{caption.segmentCount} segments</span>
          </div>
          <div className="flex items-center gap-1">
            <span>{formatFileSize(caption.fileSize)}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function CaptionEditor({ captionId, onClose }: { captionId: string; onClose: () => void }) {
  const [editedSegments, setEditedSegments] = useState<CaptionSegment[]>([]);
  const [hasChanges, setHasChanges] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: caption, isLoading } = useQuery<Caption & { segments: CaptionSegment[] }>({
    queryKey: ['/api/captions', captionId],
    enabled: !!captionId
  });

  useEffect(() => {
    if (caption?.segments) {
      setEditedSegments([...caption.segments]);
      setHasChanges(false);
    }
  }, [caption]);

  const updateSegmentMutation = useMutation({
    mutationFn: async (segments: CaptionSegment[]) => {
      return apiRequest('PUT', `/api/captions/${captionId}/segments`, { segments });
    },
    onSuccess: () => {
      toast({
        title: "Segments Updated",
        description: "Caption segments have been saved successfully."
      });
      setHasChanges(false);
      queryClient.invalidateQueries({ queryKey: ['/api/captions', captionId] });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update caption segments",
        variant: "destructive"
      });
    }
  });

  const updateSegmentText = (index: number, text: string) => {
    const newSegments = [...editedSegments];
    newSegments[index] = { ...newSegments[index], text };
    setEditedSegments(newSegments);
    setHasChanges(true);
  };

  const updateSegmentTiming = (index: number, field: 'startTime' | 'endTime', value: number) => {
    const newSegments = [...editedSegments];
    newSegments[index] = { ...newSegments[index], [field]: value };
    setEditedSegments(newSegments);
    setHasChanges(true);
  };

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
  };

  const parseTime = (timeStr: string): number => {
    const parts = timeStr.split(':');
    return parseInt(parts[0]) * 3600 + parseInt(parts[1]) * 60 + parseFloat(parts[2]);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <RefreshCw className="w-6 h-6 animate-spin" />
        <span className="ml-2">Loading caption...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid={`caption-editor-${captionId}`}>
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Edit Caption: {caption?.title}</h3>
        <div className="flex gap-2">
          <Button
            onClick={() => updateSegmentMutation.mutate(editedSegments)}
            disabled={!hasChanges || updateSegmentMutation.isPending}
            data-testid="button-save-segments"
          >
            <Save className="w-4 h-4 mr-2" />
            {updateSegmentMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
          <Button variant="ghost" onClick={onClose} data-testid="button-close-editor">
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <ScrollArea className="h-96">
        <div className="space-y-3">
          {editedSegments.map((segment, index) => (
            <Card key={segment.id} className="p-4" data-testid={`segment-${segment.id}`}>
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span>Segment {segment.sequenceNumber}</span>
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label htmlFor={`start-${segment.id}`} className="text-xs">Start Time</Label>
                    <Input
                      id={`start-${segment.id}`}
                      value={formatTime(segment.startTime)}
                      onChange={(e) => {
                        try {
                          const time = parseTime(e.target.value);
                          updateSegmentTiming(index, 'startTime', time);
                        } catch (error) {
                          // Invalid time format, ignore
                        }
                      }}
                      className="text-xs font-mono"
                      data-testid={`input-start-time-${segment.id}`}
                    />
                  </div>
                  <div>
                    <Label htmlFor={`end-${segment.id}`} className="text-xs">End Time</Label>
                    <Input
                      id={`end-${segment.id}`}
                      value={formatTime(segment.endTime)}
                      onChange={(e) => {
                        try {
                          const time = parseTime(e.target.value);
                          updateSegmentTiming(index, 'endTime', time);
                        } catch (error) {
                          // Invalid time format, ignore
                        }
                      }}
                      className="text-xs font-mono"
                      data-testid={`input-end-time-${segment.id}`}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor={`text-${segment.id}`} className="text-xs">Caption Text</Label>
                  <Textarea
                    id={`text-${segment.id}`}
                    value={segment.text}
                    onChange={(e) => updateSegmentText(index, e.target.value)}
                    className="text-sm"
                    rows={2}
                    data-testid={`textarea-text-${segment.id}`}
                  />
                </div>
              </div>
            </Card>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}

export function CaptionsPanel({ projectId, className, onCaptionSelected, selectedCaptionId }: CaptionsPanelProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<CaptionGenerationSettings>(defaultSettings);
  const [selectedTtsJobId, setSelectedTtsJobId] = useState<string>('');
  const [customText, setCustomText] = useState<string>('');
  const [generationMode, setGenerationMode] = useState<'tts' | 'text'>('tts');
  const [editingCaptionId, setEditingCaptionId] = useState<string | null>(null);
  const [previewCaptionId, setPreviewCaptionId] = useState<string | null>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch captions for project
  const { data: captions = [], isLoading: captionsLoading } = useQuery<Caption[]>({
    queryKey: ['/api/projects', projectId, 'captions'],
    staleTime: 30 * 1000 // 30 seconds
  });

  // Fetch available TTS jobs for caption generation
  const { data: ttsJobs = [] } = useQuery<any[]>({
    queryKey: ['/api/tts/jobs', { projectId, status: 'completed' }],
    staleTime: 60 * 1000 // 1 minute
  });

  // Fetch active caption jobs
  const { data: captionJobs = [] } = useQuery<CaptionJob[]>({
    queryKey: ['/api/caption-jobs', { status: 'processing' }],
    refetchInterval: 2000 // Poll every 2 seconds
  });

  // Generate captions from TTS job
  const generateFromTtsMutation = useMutation({
    mutationFn: async ({ ttsJobId, settings }: { ttsJobId: string; settings: CaptionGenerationSettings }) => {
      return apiRequest('POST', `/api/projects/${projectId}/captions/generate`, { ttsJobId, settings });
    },
    onSuccess: (data) => {
      toast({
        title: "Caption Generation Started",
        description: "Captions are being generated from the TTS job."
      });
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'captions'] });
      setSelectedTtsJobId('');
    },
    onError: (error: any) => {
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate captions from TTS job",
        variant: "destructive"
      });
    }
  });

  // Generate captions from text
  const generateFromTextMutation = useMutation({
    mutationFn: async ({ text, settings }: { text: string; settings: CaptionGenerationSettings }) => {
      return apiRequest('POST', `/api/projects/${projectId}/captions/from-text`, { text, settings });
    },
    onSuccess: (data) => {
      toast({
        title: "Caption Generation Started",
        description: "Captions are being generated from the provided text."
      });
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'captions'] });
      setCustomText('');
    },
    onError: (error: any) => {
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate captions from text",
        variant: "destructive"
      });
    }
  });

  // Delete caption
  const deleteCaptionMutation = useMutation({
    mutationFn: async (captionId: string) => {
      return apiRequest('DELETE', `/api/captions/${captionId}`);
    },
    onSuccess: () => {
      toast({
        title: "Caption Deleted",
        description: "Caption has been deleted successfully."
      });
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'captions'] });
    },
    onError: (error: any) => {
      toast({
        title: "Delete Failed",
        description: error.message || "Failed to delete caption",
        variant: "destructive"
      });
    }
  });

  const handleGenerate = () => {
    if (generationMode === 'tts') {
      if (!selectedTtsJobId) {
        toast({
          title: "TTS Job Required",
          description: "Please select a TTS job to generate captions from",
          variant: "destructive"
        });
        return;
      }
      generateFromTtsMutation.mutate({ ttsJobId: selectedTtsJobId, settings });
    } else {
      if (!customText.trim()) {
        toast({
          title: "Text Required",
          description: "Please provide text to generate captions from",
          variant: "destructive"
        });
        return;
      }
      generateFromTextMutation.mutate({ text: customText, settings });
    }
  };

  const handleDownload = async (captionId: string) => {
    try {
      const response = await fetch(`/api/captions/${captionId}/download`);
      if (!response.ok) throw new Error('Download failed');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = response.headers.get('content-disposition')?.split('filename=')[1]?.replace(/"/g, '') || `caption-${captionId}.srt`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Download Started",
        description: "Caption file download has started."
      });
    } catch (error) {
      toast({
        title: "Download Failed",
        description: "Failed to download caption file",
        variant: "destructive"
      });
    }
  };

  const activeCaptionJobs = captionJobs.filter(job => 
    job.status === 'processing' && job.projectId === projectId
  );

  if (editingCaptionId) {
    return (
      <div className={cn("space-y-4", className)}>
        <CaptionEditor 
          captionId={editingCaptionId} 
          onClose={() => setEditingCaptionId(null)}
        />
      </div>
    );
  }

  return (
    <div className={cn("space-y-4", className)} data-testid="captions-panel">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Subtitles className="w-5 h-5" />
          <h2 className="text-lg font-semibold">Captions & Subtitles</h2>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowSettings(!showSettings)}
            data-testid="button-toggle-settings"
          >
            <Settings className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Active Jobs */}
      {activeCaptionJobs.length > 0 && (
        <div className="space-y-2">
          {activeCaptionJobs.map(job => (
            <Card key={job.id} className="p-3" data-testid={`caption-job-${job.id}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span className="text-sm">Generating captions...</span>
                </div>
                <span className="text-xs text-muted-foreground">{job.progress}%</span>
              </div>
              <Progress value={job.progress} className="mt-2" />
            </Card>
          ))}
        </div>
      )}

      {/* Generation Panel */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Generate New Captions</CardTitle>
          <CardDescription>
            Create subtitle files from TTS audio or custom text
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs value={generationMode} onValueChange={(value: string) => setGenerationMode(value as 'tts' | 'text')}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="tts">From TTS Job</TabsTrigger>
              <TabsTrigger value="text">From Text</TabsTrigger>
            </TabsList>

            <TabsContent value="tts" className="space-y-3">
              <div>
                <Label htmlFor="tts-job-select">Select TTS Job</Label>
                <Select value={selectedTtsJobId} onValueChange={setSelectedTtsJobId}>
                  <SelectTrigger id="tts-job-select" data-testid="select-tts-job">
                    <SelectValue placeholder="Choose completed TTS job..." />
                  </SelectTrigger>
                  <SelectContent>
                    {ttsJobs.map((job: any) => (
                      <SelectItem key={job.id} value={job.id} data-testid={`tts-job-option-${job.id}`}>
                        {job.text.substring(0, 50)}...
                        <span className="text-xs text-muted-foreground ml-2">
                          ({job.duration ? `${Math.round(job.duration)}s` : 'N/A'})
                        </span>
                      </SelectItem>
                    ))}
                    {ttsJobs.length === 0 && (
                      <SelectItem value="" disabled>No completed TTS jobs found</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </TabsContent>

            <TabsContent value="text" className="space-y-3">
              <div>
                <Label htmlFor="custom-text">Text Content</Label>
                <Textarea
                  id="custom-text"
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder="Enter the text you want to create captions for..."
                  rows={4}
                  data-testid="textarea-custom-text"
                />
              </div>
            </TabsContent>
          </Tabs>

          {/* Settings Panel */}
          {showSettings && (
            <Card className="p-4 border-dashed">
              <div className="space-y-3">
                <h4 className="text-sm font-medium">Caption Settings</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="format-select" className="text-xs">Format</Label>
                    <Select value={settings.format} onValueChange={(value: 'srt' | 'vtt' | 'ass') => 
                      setSettings(prev => ({ ...prev, format: value }))
                    }>
                      <SelectTrigger id="format-select" data-testid="select-format">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="srt">SRT (SubRip)</SelectItem>
                        <SelectItem value="vtt">WebVTT</SelectItem>
                        <SelectItem value="ass">ASS (Advanced)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="language-select" className="text-xs">Language</Label>
                    <Select value={settings.language} onValueChange={(value) => 
                      setSettings(prev => ({ ...prev, language: value }))
                    }>
                      <SelectTrigger id="language-select" data-testid="select-language">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="es">Spanish</SelectItem>
                        <SelectItem value="fr">French</SelectItem>
                        <SelectItem value="de">German</SelectItem>
                        <SelectItem value="it">Italian</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="max-chars" className="text-xs">Max Chars Per Line</Label>
                    <Input
                      id="max-chars"
                      type="number"
                      min="20"
                      max="50"
                      value={settings.maxCharsPerLine}
                      onChange={(e) => setSettings(prev => ({ 
                        ...prev, 
                        maxCharsPerLine: parseInt(e.target.value) || 32 
                      }))}
                      data-testid="input-max-chars"
                    />
                  </div>
                  <div>
                    <Label htmlFor="wpm" className="text-xs">Words Per Minute</Label>
                    <Input
                      id="wpm"
                      type="number"
                      min="120"
                      max="300"
                      value={settings.wordsPerMinute}
                      onChange={(e) => setSettings(prev => ({ 
                        ...prev, 
                        wordsPerMinute: parseInt(e.target.value) || 180 
                      }))}
                      data-testid="input-wpm"
                    />
                  </div>
                </div>
              </div>
            </Card>
          )}

          <Button 
            onClick={handleGenerate}
            disabled={generateFromTtsMutation.isPending || generateFromTextMutation.isPending}
            className="w-full"
            data-testid="button-generate-captions"
          >
            <Plus className="w-4 h-4 mr-2" />
            {generateFromTtsMutation.isPending || generateFromTextMutation.isPending 
              ? 'Generating...' 
              : 'Generate Captions'
            }
          </Button>
        </CardContent>
      </Card>

      {/* Captions List */}
      <div className="space-y-2">
        <h3 className="text-sm font-medium text-muted-foreground">
          Generated Captions ({captions.length})
        </h3>
        
        {captionsLoading ? (
          <Card className="p-8">
            <div className="flex items-center justify-center">
              <RefreshCw className="w-4 h-4 animate-spin mr-2" />
              <span className="text-sm text-muted-foreground">Loading captions...</span>
            </div>
          </Card>
        ) : captions.length === 0 ? (
          <Card className="p-8">
            <div className="text-center text-muted-foreground">
              <Subtitles className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No captions generated yet</p>
              <p className="text-xs">Generate captions from TTS jobs or custom text</p>
            </div>
          </Card>
        ) : (
          <ScrollArea className="h-96">
            {captions.map((caption) => (
              <CaptionCard
                key={caption.id}
                caption={caption}
                onEdit={(captionId) => setEditingCaptionId(captionId)}
                onDelete={(captionId) => deleteCaptionMutation.mutate(captionId)}
                onDownload={handleDownload}
                onPreview={(captionId) => {
                  setPreviewCaptionId(captionId);
                  if (onCaptionSelected) {
                    onCaptionSelected(captionId);
                  }
                }}
              />
            ))}
          </ScrollArea>
        )}
      </div>
    </div>
  );
}

export default CaptionsPanel;