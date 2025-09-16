import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "@remotion/core";
import { getTextAnimation } from "../utils/animations";

interface AnimatedTextProps {
  element: any;
  style: any;
  frame: number;
}

export const AnimatedText: React.FC<AnimatedTextProps> = ({ element, style, frame }) => {
  const { fps } = useVideoConfig();
  
  const content = element.content || {};
  const text = content.text || "";
  
  // Apply text animation using the passed frame (element-relative)
  const animation = getTextAnimation(
    element.animation?.type || "none",
    frame,
    fps
  );
  
  // Build CSS transform from computed keyframe values
  const transforms = [];
  if (style.x || style.y) {
    transforms.push(`translate(${style.x || 0}px, ${style.y || 0}px)`);
  }
  if (style.rotation) {
    transforms.push(`rotate(${style.rotation}deg)`);
  }
  if (style.scaleX !== undefined || style.scaleY !== undefined) {
    transforms.push(`scale(${style.scaleX || 1}, ${style.scaleY || 1})`);
  }
  
  // Combine transforms from animation and keyframes
  const animationTransform = animation.transform || "";
  const keyframeTransform = transforms.length > 0 ? transforms.join(" ") : "";
  const finalTransform = [animationTransform, keyframeTransform].filter(Boolean).join(" ");
  
  // Combine styles with proper CSS transforms
  const combinedStyle = {
    position: "absolute" as const,
    left: 0,
    top: 0,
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
    opacity: style.opacity !== undefined ? style.opacity : 1,
    transform: finalTransform || undefined,
    transformOrigin: "center center",
    // Apply animation styles but override transform to combine them
    ...animation,
    ...(finalTransform ? { transform: finalTransform } : {}),
  };
  
  return (
    <div style={combinedStyle}>
      {text}
    </div>
  );
};