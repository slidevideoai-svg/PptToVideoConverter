export const calculateSceneFrames = (scenes: any[], fps: number): number => {
  return scenes.reduce((acc, scene) => {
    return acc + (scene.duration || fps * 5); // Default 5 seconds per scene
  }, 0);
};

export const framesToTime = (frames: number, fps: number): string => {
  const totalSeconds = frames / fps;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const milliseconds = Math.floor(((totalSeconds % 1) * 1000) / 10); // Show centiseconds
  
  return `${minutes.toString().padStart(2, "0")}:${seconds
    .toString()
    .padStart(2, "0")}.${milliseconds.toString().padStart(2, "0")}`;
};

export const timeToFrames = (time: string, fps: number): number => {
  const parts = time.split(":");
  let seconds = 0;
  
  if (parts.length === 2) {
    // MM:SS or MM:SS.ms
    const [minutes, secondsPart] = parts;
    const [secs, ms = "0"] = secondsPart.split(".");
    seconds = parseInt(minutes) * 60 + parseInt(secs) + parseInt(ms) / 100;
  } else if (parts.length === 1) {
    // SS or SS.ms
    const [secs, ms = "0"] = parts[0].split(".");
    seconds = parseInt(secs) + parseInt(ms) / 100;
  }
  
  return Math.floor(seconds * fps);
};

export const getFrameAtTime = (
  time: number, // in seconds
  fps: number
): number => {
  return Math.floor(time * fps);
};

export const getTimeAtFrame = (
  frame: number,
  fps: number
): number => {
  return frame / fps;
};

export const calculateElementTiming = (
  element: any,
  sceneStartFrame: number,
  fps: number
): { absoluteStart: number; absoluteEnd: number; duration: number } => {
  const elementStart = element.startFrame || 0;
  const elementEnd = element.endFrame || element.duration || fps * 2; // Default 2 seconds
  
  return {
    absoluteStart: sceneStartFrame + elementStart,
    absoluteEnd: sceneStartFrame + elementEnd,
    duration: elementEnd - elementStart,
  };
};

export const isFrameInRange = (
  frame: number,
  startFrame: number,
  endFrame: number
): boolean => {
  return frame >= startFrame && frame <= endFrame;
};