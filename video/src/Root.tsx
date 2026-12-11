import { Composition } from "remotion";
import { THE_CIPHER } from "../../src/content/library";
import { THE_QUADRILLE } from "../../src/content/quadrille";
import { THE_WEAVE } from "../../src/content/weave";
import { CipherVideo } from "./CipherVideo";
import { QuadrilleVideo } from "./QuadrilleVideo";
import { WeaveVideo } from "./WeaveVideo";

const FPS = 30;

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="cipher"
        component={CipherVideo}
        durationInFrames={THE_CIPHER.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
      <Composition
        id="weave"
        component={WeaveVideo}
        durationInFrames={THE_WEAVE.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
      <Composition
        id="quadrille"
        component={QuadrilleVideo}
        durationInFrames={THE_QUADRILLE.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
    </>
  );
};
