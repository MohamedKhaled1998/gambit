import { Composition } from "remotion";
import { THE_CIPHER } from "../../src/content/library";
import { THE_CAVALCADE, THE_PAGEANT } from "../../src/content/pageant";
import { THE_LANTERNS } from "../../src/content/lanterns";
import { THE_MASKED_HAND, THE_MASKED_TABLE } from "../../src/content/masked-hand";
import { THE_QUADRILLE } from "../../src/content/quadrille";
import { THE_CANDLELIT_VIGIL, THE_VIGIL } from "../../src/content/vigil";
import { THE_WEAVE } from "../../src/content/weave";
import { THE_MURMUR } from "../../src/content/murmur";
import { THE_BRIM, THE_BRIMMING_TABLE } from "../../src/content/brim";
import { THE_FOLLIES, THE_FOLLY } from "../../src/content/folly";
import { BrimVideo, BrimmingTableVideo } from "./BrimVideo";
import { CipherVideo } from "./CipherVideo";
import { CavalcadeVideo, PageantVideo } from "./PageantVideo";
import { FolliesVideo, FollyVideo } from "./FollyVideo";
import { LanternsVideo } from "./LanternsVideo";
import { MaskedHandVideo } from "./MaskedHandVideo";
import { MaskedTableVideo } from "./MaskedTableVideo";
import { MurmurVideo } from "./MurmurVideo";
import { QuadrilleVideo } from "./QuadrilleVideo";
import { CandlelitVigilVideo } from "./CandlelitVigilVideo";
import { VigilVideo } from "./VigilVideo";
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
      <Composition
        id="vigil"
        component={VigilVideo}
        durationInFrames={THE_VIGIL.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
      <Composition
        id="masked-hand"
        component={MaskedHandVideo}
        durationInFrames={THE_MASKED_HAND.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
      <Composition
        id="masked-table"
        component={MaskedTableVideo}
        durationInFrames={THE_MASKED_TABLE.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
      <Composition
        id="candlelit-vigil"
        component={CandlelitVigilVideo}
        durationInFrames={THE_CANDLELIT_VIGIL.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
      <Composition
        id="pageant"
        component={PageantVideo}
        durationInFrames={THE_PAGEANT.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
      <Composition
        id="cavalcade"
        component={CavalcadeVideo}
        durationInFrames={THE_CAVALCADE.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
      <Composition
        id="lanterns"
        component={LanternsVideo}
        durationInFrames={THE_LANTERNS.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
      <Composition
        id="murmur"
        component={MurmurVideo}
        durationInFrames={THE_MURMUR.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
      <Composition
        id="brim"
        component={BrimVideo}
        durationInFrames={THE_BRIM.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
      <Composition
        id="brimming-table"
        component={BrimmingTableVideo}
        durationInFrames={THE_BRIMMING_TABLE.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
      <Composition
        id="folly"
        component={FollyVideo}
        durationInFrames={THE_FOLLY.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
      <Composition
        id="follies"
        component={FolliesVideo}
        durationInFrames={THE_FOLLIES.explainer.durationSeconds * FPS}
        fps={FPS}
        width={1280}
        height={720}
      />
    </>
  );
};
