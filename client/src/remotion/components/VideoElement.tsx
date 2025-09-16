import { Video, useCurrentFrame, useVideoConfig } from "@remotion/core";

interface VideoElementProps {
  element: any;
  style: any;
  frame: number;
  startFrame: number;
}

export const VideoElement: React.FC<VideoElementProps> = ({ 
  element, 
  style, 
  frame, 
  startFrame 
}) => {
  const currentFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  
  const content = element.content || {};
  const src = content.sourceUrl || "";
  
  // Calculate video start time based on element's position in timeline
  const videoStartFrame = currentFrame - startFrame;
  
  // Apply crop if defined
  const cropStyle = content.cropRect ? {
    objectFit: "cover" as const,
    objectPosition: `${-content.cropRect.x}px ${-content.cropRect.y}px`,
  } : {
    objectFit: "contain" as const,
  };
  
  // Combine styles
  const combinedStyle = {
    ...style,
    position: "absolute" as const,
    left: style.x || 0,
    top: style.y || 0,
    width: style.width || 100,
    height: style.height || 100,
    transform: `
      rotate(${style.rotation || 0}deg)
      scale(${style.scaleX || 1}, ${style.scaleY || 1})
    `,
    opacity: style.opacity || 1,
    ...cropStyle,
  };
  
  if (!src) {
    return (
      <div style={{
        ...combinedStyle,
        backgroundColor: "#333",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#fff",
      }}>
        <span>No video</span>
      </div>
    );
  }
  
  return (
    <Video
      src={src}
      style={combinedStyle}
      startFrom={videoStartFrame}
      endAt={element.endFrame - element.startFrame}
      volume={content.volume || 1}
      muted={content.muted || false}
    />
  );
};