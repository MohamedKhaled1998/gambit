import { Composition } from "remotion";
import { CipherVideo } from "./CipherVideo";
import { QuadrilleVideo } from "./QuadrilleVideo";
import { WeaveVideo } from "./WeaveVideo";

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="cipher"
        component={CipherVideo}
        durationInFrames={48 * 30}
        fps={30}
        width={1280}
        height={720}
      />
      <Composition
        id="weave"
        component={WeaveVideo}
        durationInFrames={52 * 30}
        fps={30}
        width={1280}
        height={720}
      />
      <Composition
        id="quadrille"
        component={QuadrilleVideo}
        durationInFrames={54 * 30}
        fps={30}
        width={1280}
        height={720}
      />
    </>
  );
};
