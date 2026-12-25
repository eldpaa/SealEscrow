import React from 'react';
import { Composition } from 'remotion';
import { FPS, FounderDemo, TOTAL_FRAMES } from './FounderDemo';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="SealEscrowFounderDemo"
      component={FounderDemo}
      durationInFrames={TOTAL_FRAMES}
      fps={FPS}
      width={1920}
      height={1080}
    />
  );
};
