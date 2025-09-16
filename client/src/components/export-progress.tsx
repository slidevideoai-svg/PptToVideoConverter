import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  CheckCircle, 
  XCircle, 
  Clock, 
  Download, 
  X, 
  AlertCircle,
  PlayCircle,
  Settings,
  FileVideo,
  Loader2,
  Timer,
  HardDrive,
  Zap
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface ExportConfig {
  id: string;
  projectId: string;
  format: string;
  quality: string;
  frameRate: number;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  outputUrl?: string;
  fileSize?: number;
  createdAt: string;
  updatedAt: string;
  projectName?: string;
}

interface ExportProgressProps {
  exportId: string;
  projectName?: string;
  onCancel?: () => void;
  onDownload?: () => void;
  onRetry?: () => void;
  compact?: boolean;
}

interface ProgressStage {
  key: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}

const progressStages: ProgressStage[] = [
  {
    key: 'queued',
    label: 'Queued',
    description: 'Export added to processing queue',
    icon: Clock,
    color: 'text-muted-foreground'
  },
  {
    key: 'preparing',
    label: 'Preparing',
    description: 'Setting up export parameters',
    icon: Settings,
    color: 'text-blue-500'
  },
  {
    key: 'processing_slides',
    label: 'Processing Slides',
    description: 'Converting slides to video frames',
    icon: PlayCircle,
    color: 'text-orange-500'
  },
  {
    key: 'rendering_video',
    label: 'Rendering Video',
    description: 'Combining frames and effects',
    icon: FileVideo,
    color: 'text-purple-500'
  },
  {
    key: 'encoding',
    label: 'Encoding',
    description: 'Converting to final format',
    icon: Zap,
    color: 'text-green-500'
  },
  {
    key: 'finalizing',
    label: 'Finalizing',
    description: 'Completing export process',
    icon: CheckCircle,
    color: 'text-green-600'
  },
  {
    key: 'completed',
    label: 'Completed',
    description: 'Export ready for download',
    icon: Download,
    color: 'text-green-700'
  },
  {
    key: 'failed',
    label: 'Failed',
    description: 'Export encountered an error',
    icon: XCircle,
    color: 'text-red-500'
  }
];

// Simulated progress data for real-time updates
interface ProgressUpdate {
  exportId: string;
  stage: string;
  progress: number;
  message: string;
  estimatedTimeRemaining?: number;
}

export default function ExportProgress({ 
  exportId, 
  projectName, 
  onCancel, 
  onDownload, 
  onRetry,
  compact = false 
}: ExportProgressProps) {
  const [currentStage, setCurrentStage] = useState('queued');
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [estimatedTimeRemaining, setEstimatedTimeRemaining] = useState<number | undefined>();
  const [startTime] = useState(Date.now());
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch export details
  const { data: exportConfig, isLoading } = useQuery<ExportConfig>({
    queryKey: ["/api/exports", exportId],
    refetchInterval: (data) => {
      // Poll every 2 seconds if export is in progress
      return data?.status === 'processing' || data?.status === 'pending' ? 2000 : false;
    },
  });

  // Simulate real-time progress updates for demonstration
  useEffect(() => {
    if (!exportConfig || exportConfig.status !== 'processing') return;

    const interval = setInterval(() => {
      // Simulate progress stages
      const stages = ['preparing', 'processing_slides', 'rendering_video', 'encoding', 'finalizing'];
      const currentStageIndex = stages.indexOf(currentStage);
      
      if (currentStageIndex < stages.length - 1 && progress >= 100) {
        const nextStage = stages[currentStageIndex + 1];
        setCurrentStage(nextStage);
        setProgress(Math.random() * 20); // Start next stage with some progress
        
        const stageInfo = progressStages.find(s => s.key === nextStage);
        setProgressMessage(stageInfo?.description || 'Processing...');
      } else if (currentStageIndex < stages.length - 1) {
        // Continue current stage
        setProgress(prev => Math.min(100, prev + Math.random() * 10));
        
        // Update estimated time remaining
        const elapsed = Date.now() - startTime;
        const progressRate = progress / elapsed;
        const remaining = progressRate > 0 ? (100 - progress) / progressRate : undefined;
        setEstimatedTimeRemaining(remaining);
      }
    }, 1500 + Math.random() * 1000); // Random interval 1.5-2.5 seconds

    return () => clearInterval(interval);
  }, [exportConfig, currentStage, progress, startTime]);

  // Update stage and progress based on export status
  useEffect(() => {
    if (!exportConfig) return;

    switch (exportConfig.status) {
      case 'pending':
        setCurrentStage('queued');
        setProgress(0);
        setProgressMessage('Waiting in queue...');
        break;
      case 'processing':
        if (currentStage === 'queued') {
          setCurrentStage('preparing');
          setProgress(5);
          setProgressMessage('Starting export...');
        }
        break;
      case 'completed':
        setCurrentStage('completed');
        setProgress(100);
        setProgressMessage('Export completed successfully!');
        setEstimatedTimeRemaining(undefined);
        break;
      case 'failed':
        setCurrentStage('failed');
        setProgressMessage('Export failed. Please try again.');
        setEstimatedTimeRemaining(undefined);
        break;
      case 'cancelled':
        setProgressMessage('Export cancelled by user.');
        setEstimatedTimeRemaining(undefined);
        break;
    }
  }, [exportConfig, currentStage]);

  const cancelMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("DELETE", `/api/exports/${exportId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/exports", exportId] });
      toast({
        title: "Export Cancelled",
        description: "The export has been cancelled successfully.",
      });
      onCancel?.();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to cancel export",
        variant: "destructive",
      });
    },
  });

  const handleCancel = () => {
    if (window.confirm('Are you sure you want to cancel this export?')) {
      cancelMutation.mutate();
    }
  };

  const handleDownload = () => {
    if (exportConfig?.outputUrl) {
      window.open(`/api/exports/${exportId}/download`, '_blank');
      onDownload?.();
    }
  };

  const formatFileSize = (bytes: number) => {
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    if (bytes === 0) return '0 Bytes';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  };

  const formatTimeRemaining = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
  };

  const getCurrentStageInfo = () => {
    return progressStages.find(stage => stage.key === currentStage) || progressStages[0];
  };

  if (isLoading) {
    return (
      <Card className="w-full" data-testid={`export-progress-${exportId}`}>
        <CardContent className="flex items-center justify-center p-6">
          <Loader2 className="w-6 h-6 animate-spin mr-2" />
          <span>Loading export details...</span>
        </CardContent>
      </Card>
    );
  }

  if (!exportConfig) {
    return (
      <Card className="w-full">
        <CardContent className="flex items-center justify-center p-6">
          <AlertCircle className="w-6 h-6 text-muted-foreground mr-2" />
          <span>Export not found</span>
        </CardContent>
      </Card>
    );
  }

  const stageInfo = getCurrentStageInfo();
  const IconComponent = stageInfo.icon;
  const isActive = exportConfig.status === 'processing' || exportConfig.status === 'pending';
  const isCompleted = exportConfig.status === 'completed';
  const isFailed = exportConfig.status === 'failed';
  const isCancelled = exportConfig.status === 'cancelled';

  if (compact) {
    return (
      <div className="flex items-center space-x-3 p-3 border rounded-lg bg-card" data-testid={`export-progress-compact-${exportId}`}>
        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
          isCompleted ? 'bg-green-100 text-green-600' :
          isFailed ? 'bg-red-100 text-red-600' :
          'bg-blue-100 text-blue-600'
        }`}>
          <IconComponent className="w-4 h-4" />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <p className="text-sm font-medium truncate">
              {projectName || `Export ${exportId.slice(0, 8)}`}
            </p>
            <Badge variant={isCompleted ? "default" : isFailed ? "destructive" : "secondary"}>
              {exportConfig.format.toUpperCase()} • {exportConfig.quality}
            </Badge>
          </div>
          
          {isActive && (
            <div className="space-y-1">
              <Progress value={progress} className="h-1.5" />
              <p className="text-xs text-muted-foreground">{progressMessage}</p>
            </div>
          )}
          
          {isCompleted && (
            <div className="flex items-center space-x-2">
              <Button size="sm" onClick={handleDownload} data-testid={`button-download-${exportId}`}>
                <Download className="w-3 h-3 mr-1" />
                Download
              </Button>
              {exportConfig.fileSize && (
                <span className="text-xs text-muted-foreground">
                  {formatFileSize(exportConfig.fileSize)}
                </span>
              )}
            </div>
          )}
          
          {(isFailed || isCancelled) && (
            <div className="flex items-center space-x-2">
              <Button size="sm" variant="outline" onClick={onRetry} data-testid={`button-retry-${exportId}`}>
                Retry
              </Button>
              <span className="text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(exportConfig.createdAt), { addSuffix: true })}
              </span>
            </div>
          )}
        </div>
        
        {isActive && (
          <Button
            size="sm"
            variant="ghost"
            onClick={handleCancel}
            disabled={cancelMutation.isPending}
            data-testid={`button-cancel-${exportId}`}
          >
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>
    );
  }

  return (
    <Card className="w-full" data-testid={`export-progress-full-${exportId}`}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center space-x-2">
              <IconComponent className={`w-5 h-5 ${stageInfo.color}`} />
              <span>{stageInfo.label}</span>
            </CardTitle>
            <CardDescription>
              {projectName || `Export ${exportId.slice(0, 8)}`} • {exportConfig.format.toUpperCase()} • {exportConfig.quality}
            </CardDescription>
          </div>
          
          <div className="flex items-center space-x-2">
            <Badge variant={isCompleted ? "default" : isFailed ? "destructive" : "secondary"}>
              {exportConfig.status.toUpperCase()}
            </Badge>
            {isActive && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleCancel}
                disabled={cancelMutation.isPending}
                data-testid={`button-cancel-detailed-${exportId}`}
              >
                {cancelMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <X className="w-4 h-4" />
                )}
                Cancel
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Progress Bar */}
        {isActive && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{progressMessage}</span>
              <span className="text-muted-foreground">{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-2" />
            
            {estimatedTimeRemaining && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center space-x-1">
                  <Timer className="w-3 h-3" />
                  <span>Est. time remaining: {formatTimeRemaining(estimatedTimeRemaining)}</span>
                </span>
                <span>Started {formatDistanceToNow(new Date(exportConfig.createdAt), { addSuffix: true })}</span>
              </div>
            )}
          </div>
        )}
        
        {/* Completed State */}
        {isCompleted && (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
              <div className="flex items-center space-x-3">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <div>
                  <p className="font-medium text-green-800 dark:text-green-200">Export Completed</p>
                  <p className="text-sm text-green-600 dark:text-green-300">
                    Your video is ready for download
                  </p>
                </div>
              </div>
              
              <div className="flex items-center space-x-3">
                {exportConfig.fileSize && (
                  <div className="text-right">
                    <p className="text-sm font-medium flex items-center space-x-1">
                      <HardDrive className="w-3 h-3" />
                      <span>{formatFileSize(exportConfig.fileSize)}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {Math.round(exportConfig.fileSize / (1024 * 1024))} MB
                    </p>
                  </div>
                )}
                
                <Button onClick={handleDownload} data-testid={`button-download-detailed-${exportId}`}>
                  <Download className="w-4 h-4 mr-2" />
                  Download
                </Button>
              </div>
            </div>
            
            <Separator />
            
            <div className="text-xs text-muted-foreground">
              Completed {formatDistanceToNow(new Date(exportConfig.updatedAt), { addSuffix: true })} • 
              Total time: {formatDistanceToNow(new Date(exportConfig.createdAt), { addSuffix: false })}
            </div>
          </div>
        )}
        
        {/* Failed State */}
        {(isFailed || isCancelled) && (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
              <div className="flex items-center space-x-3">
                <XCircle className="w-5 h-5 text-red-600" />
                <div>
                  <p className="font-medium text-red-800 dark:text-red-200">
                    {isCancelled ? 'Export Cancelled' : 'Export Failed'}
                  </p>
                  <p className="text-sm text-red-600 dark:text-red-300">
                    {isCancelled ? 'The export was cancelled by the user' : 'An error occurred during processing'}
                  </p>
                </div>
              </div>
              
              <Button variant="outline" onClick={onRetry} data-testid={`button-retry-detailed-${exportId}`}>
                Try Again
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}