import { Composition } from "remotion";
import { DUREE_HISTOIRE, DUREE_RYTHME, Histoire, Rythme } from "./Film";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Kadra" component={Histoire} durationInFrames={DUREE_HISTOIRE} fps={30} width={1920} height={1080} />
    <Composition id="KadraRythme" component={Rythme} durationInFrames={DUREE_RYTHME} fps={30} width={1920} height={1080} />
  </>
);
