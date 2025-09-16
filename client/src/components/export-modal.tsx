import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Download, Play, Settings, Clock, HardDrive, Wand2 } from "lucide-react";

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  projectName: string;
  duration?: number; // in seconds
}

interface ExportFormat {
  value: string;
  label: string;
  description: string;
  icon: string;
  compatibility: string;
}

interface QualityOption {
  value: string;
  label: string;
  resolution: string;
  estimatedSize: number; // MB per minute
  description: string;
}

interface ExportPreset {
  id: string;
  name: string;
  description: string;
  format: string;
  quality: string;
  frameRate: number;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}

const formats: ExportFormat[] = [
  {
    value: "mp4",
    label: "MP4",
    description: "Most compatible format for web and mobile",
    icon: "🎬",
    compatibility: "Universal"
  },
  {
    value: "mov",
    label: "MOV",
    description: "High quality, ideal for professional use",
    icon: "🎭",
    compatibility: "Mac/Professional"
  },
  {
    value: "webm",
    label: "WebM",
    description: "Web-optimized with smaller file sizes",
    icon: "🌐",
    compatibility: "Web/Chrome"
  },
  {
    value: "avi",
    label: "AVI",
    description: "Uncompressed option for editing",
    icon: "📹",
    compatibility: "Windows/Editing"
  },
  {
    value: "mkv",
    label: "MKV",
    description: "High-quality container with advanced features",
    icon: "🎞️",
    compatibility: "Advanced"
  }
];

const qualities: QualityOption[] = [
  {
    value: "480p",
    label: "SD (480p)",
    resolution: "854 × 480",
    estimatedSize: 3,
    description: "Good for quick sharing"
  },
  {
    value: "720p",
    label: "HD (720p)",
    resolution: "1280 × 720",
    estimatedSize: 8,
    description: "Standard HD quality"
  },
  {
    value: "1080p",
    label: "Full HD (1080p)",
    resolution: "1920 × 1080",
    estimatedSize: 15,
    description: "High definition"
  },
  {
    value: "1440p",
    label: "2K (1440p)",
    resolution: "2560 × 1440",
    estimatedSize: 25,
    description: "Crisp detail"
  },
  {
    value: "4k",
    label: "4K Ultra HD",
    resolution: "3840 × 2160",
    estimatedSize: 50,
    description: "Maximum quality"
  }
];

const frameRates = [
  { value: 24, label: "24 fps", description: "Cinematic" },
  { value: 30, label: "30 fps", description: "Standard" },
  { value: 60, label: "60 fps", description: "Smooth" }
];

const presets: ExportPreset[] = [
  {
    id: "social",
    name: "Social Media",
    description: "Optimized for Instagram, YouTube, TikTok",
    format: "mp4",
    quality: "720p",
    frameRate: 30,
    icon: Play,
    color: "bg-blue-500"
  },
  {
    id: "presentation",
    name: "Presentation",
    description: "Perfect for business presentations",
    format: "mp4",
    quality: "1080p",
    frameRate: 24,
    icon: Settings,
    color: "bg-green-500"
  },
  {
    id: "web",
    name: "Web Sharing",
    description: "Fast loading for web embed",
    format: "webm",
    quality: "720p",
    frameRate: 30,
    icon: Download,
    color: "bg-orange-500"
  },
  {
    id: "professional",
    name: "Professional",
    description: "Maximum quality for professional use",
    format: "mov",
    quality: "4k",
    frameRate: 60,
    icon: Wand2,
    color: "bg-purple-500"
  }
];

export default function ExportModal({ isOpen, onClose, projectId, projectName, duration = 60 }: ExportModalProps) {
  const [selectedFormat, setSelectedFormat] = useState("mp4");
  const [selectedQuality, setSelectedQuality] = useState("1080p");
  const [selectedFrameRate, setSelectedFrameRate] = useState(30);
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const exportMutation = useMutation({
    mutationFn: async (exportConfig: any) => {
      return apiRequest("POST", `/api/projects/${projectId}/export`, exportConfig);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "exports"] });
      toast({
        title: "Export Started",
        description: `Your video export for "${projectName}" has been queued and will begin processing shortly.`,
      });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Export Failed",
        description: error.message || "Failed to start export",
        variant: "destructive",
      });
    },
  });

  // Calculate estimated file size
  const getEstimatedFileSize = () => {
    const quality = qualities.find(q => q.value === selectedQuality);
    if (!quality || !duration) return 0;
    return Math.round((quality.estimatedSize * duration) / 60);
  };

  // Apply preset configuration
  const applyPreset = (preset: ExportPreset) => {
    setSelectedFormat(preset.format);
    setSelectedQuality(preset.quality);
    setSelectedFrameRate(preset.frameRate);
    setSelectedPreset(preset.id);
    setShowAdvanced(false);
  };

  // Reset selections when switching to custom
  const enableCustomMode = () => {
    setSelectedPreset(null);
    setShowAdvanced(true);
  };

  const handleExport = () => {
    exportMutation.mutate({
      format: selectedFormat,
      quality: selectedQuality,
      frameRate: selectedFrameRate,
      customSettings: {
        preset: selectedPreset
      }
    });
  };

  const estimatedSize = getEstimatedFileSize();
  const selectedFormatInfo = formats.find(f => f.value === selectedFormat);
  const selectedQualityInfo = qualities.find(q => q.value === selectedQuality);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="export-modal">
        <DialogHeader>
          <DialogTitle>Export Video</DialogTitle>
          <DialogDescription>
            Choose your preferred format and quality settings for "{projectName}"
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Quick Presets */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Quick Presets</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={enableCustomMode}
                data-testid="button-custom-settings"
              >
                Custom Settings
              </Button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {presets.map((preset) => {
                const IconComponent = preset.icon;
                return (
                  <Card
                    key={preset.id}
                    className={`cursor-pointer transition-all border-2 hover:shadow-lg ${
                      selectedPreset === preset.id
                        ? "border-primary shadow-md"
                        : "border-border hover:border-primary/50"
                    }`}
                    onClick={() => applyPreset(preset)}
                    data-testid={`preset-${preset.id}`}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-center space-x-3">
                        <div className={`w-10 h-10 rounded-lg ${preset.color} flex items-center justify-center`}>
                          <IconComponent className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <CardTitle className="text-sm">{preset.name}</CardTitle>
                          <CardDescription className="text-xs">
                            {preset.description}
                          </CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="flex flex-wrap gap-1">
                        <Badge variant="secondary" className="text-xs">
                          {preset.format.toUpperCase()}
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          {preset.quality}
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          {preset.frameRate}fps
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Advanced Settings */}
          {(showAdvanced || selectedPreset === null) && (
            <>
              <Separator />
              
              <div className="space-y-6">
                <h3 className="text-lg font-semibold">Advanced Settings</h3>
                
                {/* Format Selection */}
                <div className="space-y-3">
                  <Label htmlFor="format">Video Format</Label>
                  <Select value={selectedFormat} onValueChange={setSelectedFormat}>
                    <SelectTrigger data-testid="select-format">
                      <SelectValue placeholder="Select format" />
                    </SelectTrigger>
                    <SelectContent>
                      {formats.map((format) => (
                        <SelectItem key={format.value} value={format.value}>
                          <div className="flex items-center space-x-3">
                            <span className="text-lg">{format.icon}</span>
                            <div>
                              <div className="font-medium">{format.label}</div>
                              <div className="text-xs text-muted-foreground">
                                {format.description}
                              </div>
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedFormatInfo && (
                    <p className="text-sm text-muted-foreground">
                      Best for: {selectedFormatInfo.compatibility}
                    </p>
                  )}
                </div>

                {/* Quality Selection */}
                <div className="space-y-3">
                  <Label>Quality</Label>
                  <RadioGroup
                    value={selectedQuality}
                    onValueChange={setSelectedQuality}
                    className="space-y-3"
                  >
                    {qualities.map((quality) => (
                      <div
                        key={quality.value}
                        className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-muted/50"
                        data-testid={`quality-${quality.value}`}
                      >
                        <RadioGroupItem value={quality.value} id={quality.value} />
                        <Label htmlFor={quality.value} className="flex-1 cursor-pointer">
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-medium">{quality.label}</div>
                              <div className="text-sm text-muted-foreground">
                                {quality.resolution} • {quality.description}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-medium">
                                ~{Math.round((quality.estimatedSize * duration) / 60)} MB
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {quality.estimatedSize} MB/min
                              </div>
                            </div>
                          </div>
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>

                {/* Frame Rate */}
                <div className="space-y-3">
                  <Label htmlFor="frameRate">Frame Rate</Label>
                  <Select value={selectedFrameRate.toString()} onValueChange={(value) => setSelectedFrameRate(Number(value))}>
                    <SelectTrigger data-testid="select-framerate">
                      <SelectValue placeholder="Select frame rate" />
                    </SelectTrigger>
                    <SelectContent>
                      {frameRates.map((rate) => (
                        <SelectItem key={rate.value} value={rate.value.toString()}>
                          <div>
                            <div className="font-medium">{rate.label}</div>
                            <div className="text-xs text-muted-foreground">
                              {rate.description}
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </>
          )}

          {/* Export Summary */}
          <Separator />
          
          <Card className="bg-muted/30">
            <CardHeader>
              <CardTitle className="text-base flex items-center space-x-2">
                <HardDrive className="w-4 h-4" />
                <span>Export Summary</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm">Format:</span>
                <Badge>{selectedFormat.toUpperCase()}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Quality:</span>
                <Badge>{selectedQualityInfo?.label}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Frame Rate:</span>
                <Badge>{selectedFrameRate} fps</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Estimated Size:</span>
                <Badge variant="secondary">{estimatedSize} MB</Badge>
              </div>
              {duration && (
                <div className="flex items-center justify-between">
                  <span className="text-sm flex items-center space-x-1">
                    <Clock className="w-3 h-3" />
                    <span>Duration:</span>
                  </span>
                  <Badge variant="outline">
                    {Math.floor(duration / 60)}:{(duration % 60).toString().padStart(2, '0')}
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} data-testid="button-cancel">
            Cancel
          </Button>
          <Button
            onClick={handleExport}
            disabled={exportMutation.isPending}
            data-testid="button-start-export"
          >
            {exportMutation.isPending ? "Starting Export..." : "Start Export"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}