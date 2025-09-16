import { interpolate, Easing } from "@remotion/core";

interface Keyframe {
  frame: number;
  property: string;
  value: any;
  easing?: string;
}

export const applyKeyframes = (
  element: any,
  currentFrame: number,
  fps: number
): React.CSSProperties => {
  const keyframes = element.keyframes || [];
  const style: React.CSSProperties = {
    x: element.style?.x || 0,
    y: element.style?.y || 0,
    width: element.style?.width || 100,
    height: element.style?.height || 100,
    opacity: element.style?.opacity || 1,
    rotation: element.style?.rotation || 0,
    scaleX: element.style?.scaleX || 1,
    scaleY: element.style?.scaleY || 1,
    fill: element.style?.fill || "#000000",
    stroke: element.style?.stroke || "transparent",
    strokeWidth: element.style?.strokeWidth || 0,
  };

  // Group keyframes by property
  const keyframesByProperty: { [key: string]: Keyframe[] } = {};
  keyframes.forEach((kf: Keyframe) => {
    if (!keyframesByProperty[kf.property]) {
      keyframesByProperty[kf.property] = [];
    }
    keyframesByProperty[kf.property].push(kf);
  });

  // Apply interpolation for each property
  Object.entries(keyframesByProperty).forEach(([property, kfs]) => {
    if (kfs.length === 0) return;

    // Sort keyframes by frame
    kfs.sort((a, b) => a.frame - b.frame);

    // Find the two keyframes to interpolate between
    let prevKf: Keyframe | null = null;
    let nextKf: Keyframe | null = null;

    for (let i = 0; i < kfs.length; i++) {
      if (kfs[i].frame <= currentFrame) {
        prevKf = kfs[i];
      }
      if (kfs[i].frame >= currentFrame && !nextKf) {
        nextKf = kfs[i];
        break;
      }
    }

    // Apply interpolation
    if (prevKf && nextKf && prevKf !== nextKf) {
      const progress = interpolate(
        currentFrame,
        [prevKf.frame, nextKf.frame],
        [0, 1],
        {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: getEasingFunction(nextKf.easing),
        }
      );

      // Interpolate based on property type
      if (typeof prevKf.value === "number" && typeof nextKf.value === "number") {
        (style as any)[property] = interpolate(
          progress,
          [0, 1],
          [prevKf.value, nextKf.value]
        );
      } else if (property === "fill" || property === "stroke") {
        // Color interpolation (simplified)
        (style as any)[property] = prevKf.value; // TODO: Implement color interpolation
      } else {
        (style as any)[property] = progress > 0.5 ? nextKf.value : prevKf.value;
      }
    } else if (prevKf) {
      // Use the previous keyframe value
      (style as any)[property] = prevKf.value;
    } else if (nextKf) {
      // Use the next keyframe value if we're before all keyframes
      (style as any)[property] = nextKf.value;
    }
  });

  return style;
};

const getEasingFunction = (easingName?: string): ((t: number) => number) => {
  switch (easingName) {
    case "linear":
      return Easing.linear;
    case "ease-in":
      return Easing.in(Easing.quad);
    case "ease-out":
      return Easing.out(Easing.quad);
    case "ease-in-out":
      return Easing.inOut(Easing.quad);
    case "cubic-in":
      return Easing.in(Easing.cubic);
    case "cubic-out":
      return Easing.out(Easing.cubic);
    case "cubic-in-out":
      return Easing.inOut(Easing.cubic);
    case "bounce":
      return Easing.bounce;
    case "elastic":
      return Easing.elastic(1);
    default:
      return Easing.linear;
  }
};

export const interpolateColor = (
  progress: number,
  color1: string,
  color2: string
): string => {
  // Simple RGB interpolation (can be improved with better color space conversion)
  const rgb1 = hexToRgb(color1);
  const rgb2 = hexToRgb(color2);
  
  if (!rgb1 || !rgb2) return color1;
  
  const r = Math.round(rgb1.r + (rgb2.r - rgb1.r) * progress);
  const g = Math.round(rgb1.g + (rgb2.g - rgb1.g) * progress);
  const b = Math.round(rgb1.b + (rgb2.b - rgb1.b) * progress);
  
  return `rgb(${r}, ${g}, ${b})`;
};

const hexToRgb = (hex: string): { r: number; g: number; b: number } | null => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : null;
};