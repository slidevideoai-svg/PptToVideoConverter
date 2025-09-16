import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { CloudUpload, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface UploadZoneProps {
  onFileSelect: (file: File) => void;
  isUploading?: boolean;
  className?: string;
}

export default function UploadZone({ onFileSelect, isUploading = false, className }: UploadZoneProps) {
  const [isDragActive, setIsDragActive] = useState(false);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      onFileSelect(acceptedFiles[0]);
    }
    setIsDragActive(false);
  }, [onFileSelect]);

  const { getRootProps, getInputProps } = useDropzone({
    onDrop,
    accept: {
      'application/vnd.ms-powerpoint': ['.ppt'],
      'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx']
    },
    multiple: false,
    disabled: isUploading,
    onDragEnter: () => setIsDragActive(true),
    onDragLeave: () => setIsDragActive(false),
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "upload-zone border-2 border-dashed border-muted rounded-xl p-8 text-center gradient-card cursor-pointer",
        isDragActive && "drag-over",
        isUploading && "opacity-50 cursor-not-allowed",
        className
      )}
      data-testid="upload-zone"
    >
      <input {...getInputProps()} />
      <div className="max-w-md mx-auto">
        <div className="w-16 h-16 gradient-bg rounded-2xl flex items-center justify-center mx-auto mb-4">
          <CloudUpload className="text-white text-2xl" size={32} />
        </div>
        
        <h3 className="text-xl font-heading font-semibold text-foreground mb-2">
          {isUploading ? "Uploading..." : "Upload PowerPoint File"}
        </h3>
        
        <p className="text-muted-foreground mb-6">
          {isDragActive 
            ? "Drop your file here" 
            : "Drag and drop your PPT or PPTX file here, or click to browse"
          }
        </p>
        
        {!isUploading && (
          <div className="space-y-4">
            <Button className="btn-primary text-primary-foreground" data-testid="button-choose-file">
              <Plus className="mr-2 h-4 w-4" />
              Choose File
            </Button>
            <p className="text-sm text-muted-foreground">
              Supports .ppt and .pptx files up to 50MB
            </p>
          </div>
        )}
        
        {isUploading && (
          <div className="space-y-4">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-muted-foreground">Processing your file...</p>
          </div>
        )}
      </div>
    </div>
  );
}
