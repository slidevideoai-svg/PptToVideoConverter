import { Composition } from "@remotion/core";
import { MainComposition } from "./compositions/MainComposition";
import { SceneComposition } from "./compositions/SceneComposition";
import { AnimatedText } from "./components/AnimatedText";
import { ImageElement } from "./components/ImageElement";
import { ShapeElement } from "./components/ShapeElement";
import { VideoElement } from "./components/VideoElement";

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="Main"
        component={MainComposition}
        durationInFrames={30 * 60} // Default 60 seconds at 30fps
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          projectId: "",
          projectName: "Untitled Project",
          timeline: null,
          renderSettings: {
            fps: 30,
            width: 1920,
            height: 1080,
            quality: "high",
          },
        }}
      />
      
      <Composition
        id="Scene"
        component={SceneComposition}
        durationInFrames={30 * 5} // 5 seconds default
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          scene: null,
          renderSettings: {
            fps: 30,
            width: 1920,
            height: 1080,
          },
        }}
      />
      
      <Composition
        id="AnimatedText"
        component={AnimatedText}
        durationInFrames={30 * 2}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          text: "Sample Text",
          animation: "fadeIn",
          style: {},
        }}
      />
      
      <Composition
        id="ImageElement"
        component={ImageElement}
        durationInFrames={30 * 2}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          src: "",
          style: {},
        }}
      />
      
      <Composition
        id="ShapeElement"
        component={ShapeElement}
        durationInFrames={30 * 2}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          type: "rectangle",
          style: {},
        }}
      />
      
      <Composition
        id="VideoElement"
        component={VideoElement}
        durationInFrames={30 * 5}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          src: "",
          style: {},
        }}
      />
    </>
  );
};