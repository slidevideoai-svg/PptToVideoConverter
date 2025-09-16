import { FileText, Video, AlertTriangle, Check, Clock, Play, Download, RotateCcw, Trash2, Eye, Edit, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import ProgressBar from "./progress-bar";
import ExportModal from "./export-modal";
import { Project, ProjectStatus } from "@/lib/types";
import { formatDistanceToNow } from "date-fns";
import { Link } from "wouter";
import { useState } from "react";

interface ProjectCardProps {
  project: Project;
  onRetry?: (id: string) => void;
  onDelete?: (id: string) => void;
  onExport?: (id: string) => void;
}

const statusConfig: Record<ProjectStatus, {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  className: string;
  bgClassName: string;
}> = {
  pending: {
    icon: Clock,
    label: "Pending",
    className: "text-muted-foreground",
    bgClassName: "bg-muted/10"
  },
  processing: {
    icon: Clock,
    label: "Processing",
    className: "text-primary",
    bgClassName: "bg-primary/10"
  },
  completed: {
    icon: Check,
    label: "Completed",
    className: "text-success",
    bgClassName: "bg-success/10"
  },
  failed: {
    icon: AlertTriangle,
    label: "Failed",
    className: "text-destructive",
    bgClassName: "bg-destructive/10"
  }
};

export default function ProjectCard({ project, onRetry, onDelete, onExport }: ProjectCardProps) {
  const [showExportModal, setShowExportModal] = useState(false);
  const status = statusConfig[project.status];
  const StatusIcon = status.icon;
  const timeAgo = formatDistanceToNow(new Date(project.createdAt), { addSuffix: true });

  const handleExport = () => {
    setShowExportModal(true);
    onExport?.(project.id);
  };

  return (
    <div className="project-card bg-card border border-border rounded-xl p-6 space-y-4" data-testid={`project-card-${project.id}`}>
      <div className="flex items-start justify-between">
        <div className="flex items-center space-x-3">
          <div className={cn(
            "w-12 h-12 rounded-lg flex items-center justify-center",
            project.status === 'completed' ? "bg-success/10" : 
            project.status === 'failed' ? "bg-destructive/10" : "bg-primary/10"
          )}>
            {project.status === 'completed' ? (
              <Video className="text-success text-xl" size={24} />
            ) : project.status === 'failed' ? (
              <AlertTriangle className="text-destructive text-xl" size={24} />
            ) : (
              <FileText className="text-primary text-xl" size={24} />
            )}
          </div>
          <div>
            <h3 className="font-heading font-semibold text-foreground" data-testid={`project-name-${project.id}`}>
              {project.name}
            </h3>
            <p className="text-sm text-muted-foreground">
              {project.slideCount && `${project.slideCount} slides • `}{timeAgo}
            </p>
          </div>
        </div>
        <Button variant="ghost" size="sm" data-testid={`project-menu-${project.id}`}>
          <span className="text-muted-foreground">⋮</span>
        </Button>
      </div>

      {/* Progress Bar for Processing */}
      {project.status === 'processing' && (
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Converting to video...</span>
            <span className="text-primary font-medium" data-testid={`progress-percentage-${project.id}`}>
              {project.progress || 0}%
            </span>
          </div>
          <ProgressBar 
            value={project.progress || 0} 
            showShimmer={true}
            data-testid={`progress-bar-${project.id}`}
          />
        </div>
      )}

      {/* Video Preview for Completed */}
      {project.status === 'completed' && project.thumbnailUrl && (
        <div className="relative bg-muted rounded-lg overflow-hidden">
          <img 
            src={project.thumbnailUrl}
            alt={`Video thumbnail for ${project.name}`}
            className="w-full h-32 object-cover"
            data-testid={`video-thumbnail-${project.id}`}
          />
          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
            <Button 
              size="sm"
              className="w-12 h-12 bg-white/90 hover:bg-white rounded-full text-gray-700"
              data-testid={`video-play-button-${project.id}`}
            >
              <Play className="ml-1 fill-current" size={16} />
            </Button>
          </div>
          {project.duration && (
            <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
              {Math.floor(project.duration / 60)}:{(project.duration % 60).toString().padStart(2, '0')}
            </div>
          )}
        </div>
      )}

      {/* Error Message for Failed */}
      {project.status === 'failed' && project.errorMessage && (
        <div className="bg-destructive/5 border border-destructive/20 rounded-lg p-3">
          <p className="text-sm text-destructive" data-testid={`error-message-${project.id}`}>
            <AlertTriangle className="inline mr-2 h-4 w-4" />
            {project.errorMessage}
          </p>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <Badge 
          className={cn(
            "inline-flex items-center px-2 py-1 rounded-full text-xs font-medium",
            status.className,
            status.bgClassName
          )}
          data-testid={`status-badge-${project.id}`}
        >
          <StatusIcon className="mr-1.5 h-3 w-3" />
          {status.label}
        </Badge>
        
        <div className="flex items-center space-x-2">
          {project.status === 'completed' && (
            <>
              <Link href={`/projects/${project.id}/editor`}>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-muted-foreground hover:text-primary"
                  data-testid={`button-edit-slides-${project.id}`}
                >
                  <Edit className="mr-1 h-4 w-4" />
                  Edit Slides
                </Button>
              </Link>
              <Button 
                variant="ghost" 
                size="sm" 
                className="text-muted-foreground hover:text-primary"
                data-testid={`button-watch-${project.id}`}
              >
                <Play className="mr-1 h-4 w-4" />
                Watch
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                className="text-muted-foreground hover:text-primary"
                onClick={handleExport}
                data-testid={`button-export-${project.id}`}
              >
                <Upload className="mr-1 h-4 w-4" />
                Export
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                className="text-muted-foreground hover:text-success"
                data-testid={`button-download-${project.id}`}
              >
                <Download className="mr-1 h-4 w-4" />
                Download
              </Button>
            </>
          )}
          
          {project.status === 'processing' && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="text-muted-foreground hover:text-primary"
              data-testid={`button-preview-${project.id}`}
            >
              <Eye className="mr-1 h-4 w-4" />
              Preview
            </Button>
          )}
          
          {project.status === 'failed' && (
            <>
              {onRetry && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-muted-foreground hover:text-primary"
                  onClick={() => onRetry(project.id)}
                  data-testid={`button-retry-${project.id}`}
                >
                  <RotateCcw className="mr-1 h-4 w-4" />
                  Retry
                </Button>
              )}
              {onDelete && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => onDelete(project.id)}
                  data-testid={`button-delete-${project.id}`}
                >
                  <Trash2 className="mr-1 h-4 w-4" />
                  Delete
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Export Modal */}
      <ExportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        projectId={project.id}
        projectName={project.name}
        duration={project.duration || undefined}
      />
    </div>
  );
}
