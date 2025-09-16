import { AbsoluteFill, Sequence, Audio, useVideoConfig, useCurrentFrame } from "@remotion/core";
import { SceneComposition } from "./SceneComposition";
import { calculateSceneFrames } from "../utils/timing";
import { useEffect, useState } from "react";

interface MainCompositionProps {
  projectId: string;
  projectName: string;
  timeline: any;
  renderSettings: {
    fps: number;
    width: number;
    height: number;
    quality: string;
  };
  startFrame?: number;
  endFrame?: number;
}

export const MainComposition: React.FC<MainCompositionProps> = ({
  projectId,
  projectName,
  timeline,
  renderSettings,
  startFrame = 0,
  endFrame,
}) => {
  const { fps, durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();
  const [totalDuration, setTotalDuration] = useState(0);

  useEffect(() => {
    if (timeline?.scenes) {
      const duration = timeline.scenes.reduce(
        (acc: number, scene: any) => acc + (scene.duration || 0),
        0
      );
      setTotalDuration(duration);
    }
  }, [timeline]);

  if (!timeline || !timeline.scenes) {
    return (
      <AbsoluteFill
        style={{
          backgroundColor: "#000",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ color: "white", fontSize: 48 }}>No timeline data</div>
      </AbsoluteFill>
    );
  }

  const actualEndFrame = endFrame || totalDuration;
  const renderRange = {
    start: startFrame,
    end: actualEndFrame,
  };

  return (
    <AbsoluteFill style={{ backgroundColor: timeline.backgroundColor || "#000" }}>
      {/* Render scenes sequentially */}
      {timeline.scenes.map((scene: any, index: number) => {
        const sceneStartFrame = calculateSceneFrames(
          timeline.scenes.slice(0, index),
          fps
        );
        const sceneDuration = scene.duration || fps * 5; // Default 5 seconds

        // Skip scenes outside render range
        if (
          sceneStartFrame + sceneDuration < renderRange.start ||
          sceneStartFrame > renderRange.end
        ) {
          return null;
        }

        return (
          <Sequence
            key={scene.id}
            from={sceneStartFrame}
            durationInFrames={sceneDuration}
            name={scene.name || `Scene ${index + 1}`}
          >
            <SceneComposition
              scene={scene}
              renderSettings={renderSettings}
              startFrame={Math.max(0, renderRange.start - sceneStartFrame)}
              endFrame={Math.min(
                sceneDuration,
                renderRange.end - sceneStartFrame
              )}
            />
          </Sequence>
        );
      })}

      {/* Global audio tracks */}
      {timeline.globalAudioTracks?.map((track: any) => {
        const trackStartFrame = track.startFrame || 0;
        const trackDuration = (track.endFrame || totalDuration) - trackStartFrame;
        
        // Skip tracks outside render range
        if (
          trackStartFrame + trackDuration < renderRange.start ||
          trackStartFrame > renderRange.end
        ) {
          return null;
        }
        
        return (
          <Sequence
            key={track.id}
            from={trackStartFrame}
            durationInFrames={trackDuration}
            name={`Audio Track ${track.id}`}
          >
            <Audio
              src={track.url}
              volume={track.volume || 1}
              startFrom={track.trimStart || 0}
              endAt={track.trimEnd}
            />
          </Sequence>
        );
      })}

      {/* Watermark or branding if needed */}
      {projectName && (
        <AbsoluteFill
          style={{
            justifyContent: "flex-end",
            alignItems: "flex-end",
            padding: 20,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              color: "rgba(255, 255, 255, 0.3)",
              fontSize: 12,
              fontFamily: "Arial",
            }}
          >
            Created with Video Editor
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};