import React from "react";
import { Composition } from "remotion";
import { GimliShort, GIMLI_FRAMES } from "./videos/gimli/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="GimliShort" component={GimliShort} durationInFrames={GIMLI_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
