import React from 'react';
import { Audio, Sequence, staticFile } from 'remotion';
import { loadFont as loadFraunces } from '@remotion/google-fonts/Fraunces';
import { loadFont as loadInter } from '@remotion/google-fonts/Inter';
import timing from '../public/audio/timing.json';
import { Scene1Hook } from './scenes/Scene1Hook';
import { Scene2Problem } from './scenes/Scene2Problem';
import { Scene3Demo } from './scenes/Scene3Demo';
import { Scene4CTA } from './scenes/Scene4CTA';

loadFraunces('normal', { weights: ['500', '600'], subsets: ['latin'] });
loadInter('normal', { weights: ['400', '500', '600', '700', '800'], subsets: ['latin'] });

export const FPS = 30;
// Tight editorial pacing summing to exactly 60.0s (1800 frames) with zero dead air
// Scene 1 speech = 5.66s -> 6.50s (195f)
// Scene 2 speech = 13.44s -> 14.00s (420f)
// Scene 3 speech = 23.86s -> 24.50s (735f)
// Scene 4 speech = 10.70s -> 15.00s (450f, generous closing card hold)
export const SCENE_FRAMES = {
  s1: 195,
  s2: 420,
  s3: 735,
  s4: 450,
} as const;

export const TOTAL_FRAMES =
  SCENE_FRAMES.s1 + SCENE_FRAMES.s2 + SCENE_FRAMES.s3 + SCENE_FRAMES.s4; // 1800 frames = 60.0s

const S1 = timing.scenes.find((s) => s.id === 'scene1')!;
const S2 = timing.scenes.find((s) => s.id === 'scene2')!;
const S3 = timing.scenes.find((s) => s.id === 'scene3')!;
const S4 = timing.scenes.find((s) => s.id === 'scene4')!;

export const FounderDemo: React.FC = () => {
  const s1From = 0;
  const s2From = s1From + SCENE_FRAMES.s1;
  const s3From = s2From + SCENE_FRAMES.s2;
  const s4From = s3From + SCENE_FRAMES.s3;

  return (
    <>
      <Sequence from={s1From} durationInFrames={SCENE_FRAMES.s1} name="Scene 1 - Hook">
        <Audio src={staticFile(S1.file)} />
        <Scene1Hook words={S1.words} durationInFrames={SCENE_FRAMES.s1} />
      </Sequence>

      <Sequence from={s2From} durationInFrames={SCENE_FRAMES.s2} name="Scene 2 - Problem & Conflict">
        <Audio src={staticFile(S2.file)} />
        <Scene2Problem words={S2.words} durationInFrames={SCENE_FRAMES.s2} />
      </Sequence>

      <Sequence from={s3From} durationInFrames={SCENE_FRAMES.s3} name="Scene 3 - Real BSC Testnet Demo">
        <Audio src={staticFile(S3.file)} />
        <Scene3Demo words={S3.words} durationInFrames={SCENE_FRAMES.s3} />
      </Sequence>

      <Sequence from={s4From} durationInFrames={SCENE_FRAMES.s4} name="Scene 4 - Sheet & CTA">
        <Audio src={staticFile(S4.file)} />
        <Scene4CTA words={S4.words} durationInFrames={SCENE_FRAMES.s4} />
      </Sequence>
    </>
  );
};
