import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BrowserFrame } from '../components/BrowserFrame';
import { Subtitles, type WordTiming } from '../components/Subtitles';

interface Scene3Props {
  words: WordTiming[];
  durationInFrames: number;
}

interface Beat {
  id: string;
  step: string;
  title: string;
  url: string;
  badge: string;
  badgeTone: 'accent' | 'green' | 'neutral';
  theme: 'dark' | 'light';
  img: string;
  zoomFrom: number;
  zoomTo: number;
  origin: string;
  highlight?: {
    left: string;
    top: string;
    width: string;
    height: string;
    label: string;
    color: string;
    labelLeft?: string;
    labelTop?: string;
  };
  startFrac: number;
  endFrac: number;
}

/**
 * Scene 3 (Real Product Demo on BSC Testnet): 4 tightly cut real screenshots
 * of the live SealEscrow app + real BSCTrace Testnet TX + real Auditor lookup.
 * Zero dead air, zero fake UI, zero crypto jargon in overlays.
 */
export const Scene3Demo: React.FC<Scene3Props> = ({ words, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Anchor beat cuts to spoken cues inside Scene 3
  const findFrac = (keyword: string, fallback: number) => {
    const w = words.find((item) => item.text.toLowerCase().includes(keyword));
    if (!w) return fallback;
    const total = words[words.length - 1]?.end || 24;
    return Math.min(0.95, Math.max(0.05, w.start / total));
  };

  const fExplorer = findFrac('explorer', 0.25);
  const fSecond = findFrac('second', 0.50);
  const fThird = findFrac('third', 0.72);

  const beats: Beat[] = [
    {
      id: 'lock',
      step: 'STEP 01',
      title: 'Lock Milestone Funds in Encrypted cUSDC',
      url: 'sealescrow.vercel.app · Client → New Deal',
      badge: 'Live App',
      badgeTone: 'accent',
      theme: 'dark',
      img: 'captures/scene3-app-newdeal.png',
      zoomFrom: 1.0,
      zoomTo: 1.24,
      origin: '44% 63%',
      highlight: {
        left: '31.2%',
        top: '59.4%',
        width: '18.2%',
        height: '6.2%',
        label: 'ENCRYPTED AMOUNT',
        color: '#5b6cff',
      },
      startFrac: 0,
      endFrac: fExplorer,
    },
    {
      id: 'explorer',
      step: 'STEP 01 · ON-CHAIN PROOF',
      title: 'Public Sees Transaction — Amount Stays Hidden',
      url: 'testnet.bsctrace.com/tx/0xd8b3b628...6d37df9',
      badge: 'Amount Hidden',
      badgeTone: 'green',
      theme: 'light',
      img: 'captures/scene3-bsctrace.png',
      zoomFrom: 1.0,
      zoomTo: 1.24,
      origin: '32% 73%',
      highlight: {
        left: '26.6%',
        top: '72.0%',
        width: '10.6%',
        height: '4.3%',
        label: 'NO AMOUNT EXPOSED',
        color: '#16a34a',
        labelLeft: '38.2%',
        labelTop: '72.8%',
      },
      startFrac: fExplorer,
      endFrac: fSecond,
    },
    {
      id: 'vendor',
      step: 'STEP 02',
      title: 'Contractor Verifies Funds Are Actually Locked',
      url: 'sealescrow.vercel.app · Live BSC Testnet Deal #1',
      badge: 'Verified On-Chain',
      badgeTone: 'green',
      theme: 'dark',
      img: 'captures/scene3-app-auditor.png',
      zoomFrom: 1.0,
      zoomTo: 1.24,
      origin: '50% 88%',
      highlight: {
        left: '31.1%',
        top: '79.6%',
        width: '37.8%',
        height: '9.4%',
        label: 'LIVE DEAL #1 · SEALED',
        color: '#22c55e',
      },
      startFrac: fSecond,
      endFrac: fThird,
    },
    {
      id: 'acl',
      step: 'STEP 03',
      title: 'Delegate Read-Only Tax Access — Revoke Anytime',
      url: 'sealescrow.vercel.app · Client → Accountant Access',
      badge: 'Revocable Access',
      badgeTone: 'accent',
      theme: 'dark',
      img: 'captures/scene3-app-acl.png',
      zoomFrom: 1.0,
      zoomTo: 1.22,
      origin: '50% 72%',
      highlight: {
        left: '31.0%',
        top: '65.8%',
        width: '38.0%',
        height: '16.2%',
        label: 'EXPIRY + DELEGATE / REVOKE',
        color: '#5b6cff',
      },
      startFrac: fThird,
      endFrac: 1,
    },
  ];

  const frac = frame / durationInFrames;
  const activeBeat = beats.find((b) => frac >= b.startFrac && frac < b.endFrac) || beats[beats.length - 1];
  const beatStartFrame = Math.floor(activeBeat.startFrac * durationInFrames);
  const beatEndFrame = Math.floor(activeBeat.endFrac * durationInFrames);
  const localFrame = Math.max(0, frame - beatStartFrame);
  const beatLen = Math.max(1, beatEndFrame - beatStartFrame);

  const beatIn = spring({ frame: localFrame, fps, config: { damping: 24, stiffness: 150, mass: 0.9 } });
  const zoomP = interpolate(localFrame, [0, beatLen], [0, 1], { extrapolateRight: 'clamp' });
  const imgScale = interpolate(zoomP, [0, 1], [activeBeat.zoomFrom, activeBeat.zoomTo]);
  const hlOpacity = spring({ frame: Math.max(0, localFrame - 14), fps, config: { damping: 18, stiffness: 160 } });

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
      {/* Top Step Pill */}
      <div
        style={{
          position: 'absolute',
          top: 28,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <span
          style={{
            padding: '6px 14px',
            borderRadius: 999,
            backgroundColor: 'rgba(91, 108, 255, 0.2)',
            border: '1px solid rgba(91, 108, 255, 0.42)',
            fontFamily: 'Inter, system-ui, sans-serif',
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: '0.09em',
            color: '#c4cbff',
            textTransform: 'uppercase',
          }}
        >
          {activeBeat.step}
        </span>
        <span
          style={{
            fontFamily: 'Inter, system-ui, sans-serif',
            fontSize: 20,
            fontWeight: 600,
            color: '#f4f4f5',
            letterSpacing: '-0.015em',
          }}
        >
          {activeBeat.title}
        </span>
      </div>

      {/* Real App / Explorer Frame */}
      <div
        key={activeBeat.id}
        style={{
          transform: `translateY(-4px) scale(${interpolate(beatIn, [0, 1], [0.975, 1])})`,
          opacity: interpolate(beatIn, [0, 1], [0.35, 1]),
        }}
      >
        <BrowserFrame
          url={activeBeat.url}
          badge={activeBeat.badge}
          badgeTone={activeBeat.badgeTone}
          theme={activeBeat.theme}
          style={{ width: 1344, height: 802 }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transformOrigin: activeBeat.origin,
              transform: `scale(${imgScale})`,
            }}
          >
            <Img
              src={staticFile(activeBeat.img)}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'fill',
              }}
            />
            {activeBeat.highlight && (
              <>
                <div
                  style={{
                    position: 'absolute',
                    left: activeBeat.highlight.left,
                    top: activeBeat.highlight.top,
                    width: activeBeat.highlight.width,
                    height: activeBeat.highlight.height,
                    borderRadius: 10,
                    border: `3px solid ${activeBeat.highlight.color}`,
                    backgroundColor: `${activeBeat.highlight.color}18`,
                    boxShadow: `0 0 0 4px ${activeBeat.highlight.color}24`,
                    opacity: hlOpacity,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: activeBeat.highlight.labelLeft ?? activeBeat.highlight.left,
                    top: activeBeat.highlight.labelTop ?? `calc(${activeBeat.highlight.top} - 28px)`,
                    padding: '3px 10px',
                    borderRadius: 6,
                    backgroundColor: activeBeat.highlight.color,
                    color: '#ffffff',
                    fontFamily: 'Inter, system-ui, sans-serif',
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: '0.07em',
                    textTransform: 'uppercase',
                    opacity: hlOpacity,
                  }}
                >
                  {activeBeat.highlight.label}
                </div>
              </>
            )}
          </div>
        </BrowserFrame>
      </div>

      {/* Clean step progress dots moved safely into the top header row — zero UI overlap */}
      <div
        style={{
          position: 'absolute',
          top: 40,
          right: 64,
          display: 'flex',
          gap: 7,
        }}
      >
        {beats.map((b) => {
          const active = b.id === activeBeat.id;
          const done = frac >= b.endFrac;
          return (
            <div
              key={b.id}
              style={{
                width: active ? 32 : 12,
                height: 4,
                borderRadius: 999,
                backgroundColor: active ? '#5b6cff' : done ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.16)',
              }}
            />
          );
        })}
      </div>

      <Subtitles words={words} chunkSize={6} />
    </AbsoluteFill>
  );
};
