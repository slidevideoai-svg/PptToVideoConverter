import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "@remotion/core";
import { getTextAnimation } from "../utils/animations";

interface AnimatedTextProps {
  element: any;
  style: any;
  frame: number;
}

export const AnimatedText: React.FC<AnimatedTextProps> = ({ element, style, frame }) => {
  const { fps } = useVideoConfig();
  const currentFrame = useCurrentFrame();
  
  const content = element.content || {};
  const text = content.text || "";
  
  // Apply text animation
  const animation = getTextAnimation(
    element.animation?.type || "none",
    currentFrame - (element.startFrame || 0),
    fps
  );
  
  // Combine styles
  const combinedStyle = {
    ...style,
    position: "absolute" as const,
    left: style.x || 0,
    top: style.y || 0,
    width: style.width || "auto",
    height: style.height || "auto",
    fontSize: content.fontSize || 24,
    fontFamily: content.fontFamily || "Arial",
    fontWeight: content.fontWeight || "normal",
    fontStyle: content.fontStyle || "normal",
    textAlign: content.textAlign || "left",
    lineHeight: content.lineHeight || 1.2,
    letterSpacing: content.letterSpacing || 0,
    color: style.fill || "#000000",
    ...animation,
  };
  
  return (
    <div style={combinedStyle}>
      {text}
    </div>
  );
};