import { spring, interpolate } from "@remotion/core";

export const getTextAnimation = (
  type: string,
  frame: number,
  fps: number
): React.CSSProperties => {
  const duration = fps * 0.5; // 0.5 second animations
  
  switch (type) {
    case "fadeIn":
      return {
        opacity: interpolate(frame, [0, duration], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
      };
      
    case "slideInLeft":
      return {
        transform: `translateX(${interpolate(
          frame,
          [0, duration],
          [-100, 0],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }
        )}px)`,
        opacity: interpolate(frame, [0, duration / 2], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
      };
      
    case "slideInRight":
      return {
        transform: `translateX(${interpolate(
          frame,
          [0, duration],
          [100, 0],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }
        )}px)`,
        opacity: interpolate(frame, [0, duration / 2], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
      };
      
    case "slideInTop":
      return {
        transform: `translateY(${interpolate(
          frame,
          [0, duration],
          [-100, 0],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }
        )}px)`,
        opacity: interpolate(frame, [0, duration / 2], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
      };
      
    case "slideInBottom":
      return {
        transform: `translateY(${interpolate(
          frame,
          [0, duration],
          [100, 0],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }
        )}px)`,
        opacity: interpolate(frame, [0, duration / 2], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
      };
      
    case "zoomIn":
      const zoomScale = spring({
        frame,
        fps,
        config: {
          damping: 200,
        },
      });
      return {
        transform: `scale(${0.5 + zoomScale * 0.5})`,
        opacity: interpolate(frame, [0, duration / 3], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
      };
      
    case "rotate":
      return {
        transform: `rotate(${interpolate(
          frame,
          [0, duration],
          [0, 360],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "identity",
          }
        )}deg)`,
      };
      
    case "bounce":
      const bounce = spring({
        frame,
        fps,
        config: {
          damping: 10,
          mass: 0.5,
          stiffness: 100,
        },
      });
      return {
        transform: `translateY(${-bounce * 20}px)`,
      };
      
    case "typewriter":
      // This would need to be implemented differently for actual typewriter effect
      return {
        clipPath: `inset(0 ${100 - interpolate(
          frame,
          [0, duration * 2],
          [0, 100],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }
        )}% 0 0)`,
      };
      
    default:
      return {};
  }
};

export const getTransitionAnimation = (
  type: string,
  frame: number,
  duration: number,
  fps: number
): React.CSSProperties => {
  switch (type) {
    case "fade":
      return {
        opacity: interpolate(
          frame,
          [0, duration / 2, duration],
          [0, 1, 0],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }
        ),
      };
      
    case "wipe":
      return {
        clipPath: `inset(0 ${100 - interpolate(
          frame,
          [0, duration],
          [0, 100],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }
        )}% 0 0)`,
      };
      
    case "slide":
      return {
        transform: `translateX(${interpolate(
          frame,
          [0, duration],
          [0, -100],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }
        )}%)`,
      };
      
    default:
      return {};
  }
};