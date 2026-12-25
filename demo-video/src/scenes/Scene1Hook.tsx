import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BrowserFrame } from '../components/BrowserFrame';
import { Subtitles, type WordTiming } from '../components/Subtitles';

interface Scene1Props {
  words: WordTiming[];
  durationInFrames: number;
}

/**
 * Scene 1 (Hook): Real public Blockscout transfer of 4,000 USDC.
 * Crisp spring zoom onto the exposed amount with a clean red highlight box.
 */
export const Scene1Hook: React.FC<Scene1Props> = ({ words, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 20, stiffness: 120, mass: 0.9 } });
  const zoomProgress = spring({
    frame: Math.max(0, frame - 26),
    fps,
    config: { damping: 24, stiffness: 95, mass: 1 },
  });
  const redBoxProgress = spring({
    frame: Math.max(0, frame - 40),
    fps,
    config: { damping: 18, stiffness: 180, mass: 0.8 },
  });

  const frameScale = interpolate(enter, [0, 1], [0.95, 1]);
  const frameOpacity = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: 'clamp' });
  const imgScale = interpolate(zoomProgress, [0, 1], [1.0, 1.95]);
  // Pan cleanly so "Transfer 4,000 USDC" stays dead-center inside the 16:9 frame
  const panX = 0;
  const panY = 0;

  const exitOpacity = interpolate(frame, [durationInFrames - 8, durationInFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0e0e11',
        justifyContent: 'center',
        alignItems: 'center',
        opacity: exitOpacity,
      }}
    >
      {/* Subtle top label */}
      <div
        style={{
          position: 'absolute',
          top: 30,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          opacity: frameOpacity,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '7px 16px',
            borderRadius: 999,
            backgroundColor: 'rgba(239, 68, 68, 0.14)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            fontFamily: 'Inter, system-ui, sans-serif',
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: '0.09em',
            color: '#fca5a5',
            textTransform: 'uppercase',
          }}
        >
          <span style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: '#ef4444' }} />
          Real Public Blockchain Transfer · Anyone Can Read This
        </div>
      </div>

      {/* Real Blockscout capture inside crisp frame */}
      <div
        style={{
          transform: `translateY(-4px) scale(${frameScale})`,
          opacity: frameOpacity,
        }}
      >
        <BrowserFrame
          url="eth.blockscout.com/tx/0x7e30561b...435bffac"
          badge="Public USDC"
          badgeTone="red"
          theme="light"
          style={{ width: 1344, height: 802 }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transformOrigin: '31% 36%',
              transform: `scale(${imgScale}) translate(${panX}px, ${panY}px)`,
            }}
          >
            <Img
              src={staticFile('captures/scene1-blockscout.png')}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'fill',
              }}
            />
            {/* Clean red highlight box locked directly onto "4,000 USDC" */}
            <div
              style={{
                position: 'absolute',
                left: '26.0%',
                top: '34.6%',
                width: '10.1%',
                height: '4.2%',
                borderRadius: 8,
                border: '3px solid #ef4444',
                backgroundColor: 'rgba(239, 68, 68, 0.14)',
                boxShadow: '0 0 0 4px rgba(239, 68, 68, 0.18), 0 8px 24px rgba(239, 68, 68, 0.35)',
                opacity: redBoxProgress,
                transform: `scale(${interpolate(redBoxProgress, [0, 1], [1.18, 1])})`,
              }}
            />
            {/* Clean callout pill */}
            <div
              style={{
                position: 'absolute',
                left: '26.0%',
                top: '30.2%',
                padding: '3px 10px',
                borderRadius: 6,
                backgroundColor: '#ef4444',
                color: '#ffffff',
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                opacity: redBoxProgress,
                transform: `translateY(${interpolate(redBoxProgress, [0, 1], [6, 0])}px)`,
                boxShadow: '0 6px 16px rgba(239, 68, 68, 0.4)',
              }}
            >
              EXPOSED RATE: $4,000
            </div>
          </div>
        </BrowserFrame>
      </div>

      <Subtitles words={words} chunkSize={6} />
    </AbsoluteFill>
  );
};
