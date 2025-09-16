import { AbsoluteFill, Sequence, Audio, useCurrentFrame, interpolate } from "@remotion/core";
import { AnimatedText } from "../components/AnimatedText";
import { ImageElement } from "../components/ImageElement";
import { ShapeElement } from "../components/ShapeElement";
import { VideoElement } from "../components/VideoElement";
import { applyKeyframes } from "../utils/keyframes";
import { applyLayerEffects } from "../utils/effects";

interface SceneCompositionProps {
  scene: any;
  renderSettings: {
    fps: number;
    width: number;
    height: number;
  };
  startFrame?: number;
  endFrame?: number;
}

export const SceneComposition: React.FC<SceneCompositionProps> = ({
  scene,
  renderSettings,
  startFrame = 0,
  endFrame,
}) => {
  const frame = useCurrentFrame();
  
  if (!scene || !scene.layers) {
    return (
      <AbsoluteFill style={{ backgroundColor: "transparent" }}>
        <div>No scene data</div>
      </AbsoluteFill>
    );
  }

  // Sort layers by z-index
  const sortedLayers = [...scene.layers].sort((a, b) => 
    (a.zIndex || 0) - (b.zIndex || 0)
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: scene.backgroundColor || "transparent",
        overflow: "hidden",
      }}
    >
      {/* Render each layer */}
      {sortedLayers.map((layer: any) => {
        // Check if layer is visible
        if (!layer.isVisible) return null;

        // Apply layer opacity
        const layerOpacity = layer.opacity || 1;
        
        // Apply layer transform
        const transform = layer.transform || {};
        
        return (
          <AbsoluteFill
            key={layer.id}
            style={{
              opacity: layerOpacity,
              transform: `
                translate(${transform.x || 0}px, ${transform.y || 0}px)
                scale(${transform.scaleX || 1}, ${transform.scaleY || 1})
                rotate(${transform.rotation || 0}deg)
                skew(${transform.skewX || 0}deg, ${transform.skewY || 0}deg)
              `,
              transformOrigin: "center center",
              mixBlendMode: layer.blendMode || "normal",
              filter: applyLayerEffects(layer),
            }}
          >
            {/* Render visual elements in the layer */}
            {layer.visualElements?.map((element: any) => {
              // Check if element is within its timeline
              if (
                frame < (element.startFrame || 0) ||
                frame > (element.endFrame || scene.duration)
              ) {
                return null;
              }

              // Apply keyframe animations
              const animatedStyle = applyKeyframes(
                element,
                frame,
                renderSettings.fps
              );

              // Render based on element type
              switch (element.elementType) {
                case "text":
                  return (
                    <AnimatedText
                      key={element.id}
                      element={element}
                      style={animatedStyle}
                      frame={frame}
                    />
                  );
                  
                case "image":
                  return (
                    <ImageElement
                      key={element.id}
                      element={element}
                      style={animatedStyle}
                      frame={frame}
                    />
                  );
                  
                case "shape":
                  return (
                    <ShapeElement
                      key={element.id}
                      element={element}
                      style={animatedStyle}
                      frame={frame}
                    />
                  );
                  
                case "video":
                  return (
                    <VideoElement
                      key={element.id}
                      element={element}
                      style={animatedStyle}
                      frame={frame}
                      startFrame={element.startFrame || 0}
                    />
                  );
                  
                default:
                  return null;
              }
            })}
          </AbsoluteFill>
        );
      })}

      {/* Scene audio tracks */}
      {scene.audioTracks?.map((track: any) => {
        // Apply fade in/out
        const trackFrame = frame - (track.startFrame || 0);
        const trackDuration = (track.endFrame || scene.duration) - (track.startFrame || 0);
        
        let volume = track.volume || 1;
        
        // Apply fade in
        if (track.fadeIn && trackFrame < track.fadeIn) {
          volume *= interpolate(
            trackFrame,
            [0, track.fadeIn],
            [0, 1],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          );
        }
        
        // Apply fade out
        if (track.fadeOut && trackFrame > trackDuration - track.fadeOut) {
          volume *= interpolate(
            trackFrame,
            [trackDuration - track.fadeOut, trackDuration],
            [1, 0],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          );
        }
        
        return (
          <Audio
            key={track.id}
            src={track.url}
            volume={volume}
            startFrom={track.startFrame || 0}
            endAt={track.endFrame}
          />
        );
      })}
    </AbsoluteFill>
  );
};