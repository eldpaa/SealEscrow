import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Subtitles, type WordTiming } from '../components/Subtitles';

interface Scene2Props {
  words: WordTiming[];
  durationInFrames: number;
}

/**
 * Scene 2 (Problem & Conflict): Crisp minimalist split-screen motion graphics
 * contrasting "Public Wallet = Exposed Rates" vs "Privacy Mixer = Accountant Audit Blocked".
 */
export const Scene2Problem: React.FC<Scene2Props> = ({ words, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Trigger right panel right as voiceover reaches "Hide everything..." (~62% through scene)
  const mixerTriggerWord = words.find((w) => w.text.toLowerCase().includes('hide'));
  const mixerStartFrame = mixerTriggerWord ? Math.round(mixerTriggerWord.start * fps) - 4 : Math.round(durationInFrames * 0.6);

  const leftEnter = spring({ frame, fps, config: { damping: 22, stiffness: 130 } });
  const leverageEnter = spring({
    frame: Math.max(0, frame - Math.round(durationInFrames * 0.25)),
    fps,
    config: { damping: 20, stiffness: 120 },
  });
  const rightEnter = spring({
    frame: Math.max(0, frame - mixerStartFrame),
    fps,
    config: { damping: 22, stiffness: 130 },
  });
  const dividerHeight = interpolate(frame, [0, 18], [0, 100], { extrapolateRight: 'clamp' });

  const exitOpacity = interpolate(frame, [durationInFrames - 8, durationInFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0e0e11',
        opacity: exitOpacity,
      }}
    >
      {/* Top quiet eyebrow */}
      <div
        style={{
          position: 'absolute',
          top: 52,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontFamily: 'Inter, system-ui, sans-serif',
          fontSize: 15,
          fontWeight: 600,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: '#71717a',
        }}
      >
        The Founder&apos;s Privacy Dilemma
      </div>

      {/* Split Screen Container */}
      <div
        style={{
          position: 'absolute',
          inset: '132px 96px 190px 96px',
          display: 'grid',
          gridTemplateColumns: '1fr 1px 1fr',
          gap: 52,
          alignItems: 'center',
        }}
      >
        {/* LEFT SIDE: Public Wallet = Exposed Rates */}
        <div
          style={{
            height: 620,
            borderRadius: 28,
            backgroundColor: '#16161b',
            border: '1px solid rgba(239, 68, 68, 0.28)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 30px 70px -20px rgba(0,0,0,0.6)',
            padding: '50px 48px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: leftEnter,
            transform: `translateY(${interpolate(leftEnter, [0, 1], [28, 0])}px)`,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              style={{
                display: 'inline-flex',
                alignSelf: 'flex-start',
                alignItems: 'center',
                gap: 8,
                padding: '7px 14px',
                borderRadius: 999,
                backgroundColor: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#fca5a5',
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              Option 1 · Public Wallet
            </div>
            <h2
              style={{
                margin: 0,
                fontFamily: 'Fraunces, Georgia, serif',
                fontSize: 66,
                fontWeight: 500,
                lineHeight: 1.05,
                letterSpacing: '-0.025em',
                color: '#f7f7fa',
              }}
            >
              Exposed
              <br />
              Rates
            </h2>
            <p
              style={{
                margin: 0,
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 20,
                lineHeight: 1.5,
                color: '#a1a1aa',
              }}
            >
              Every competitor, vendor, and contractor sees what you pay — permanently.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              style={{
                borderRadius: 16,
                backgroundColor: '#101014',
                border: '1px solid rgba(255,255,255,0.07)',
                padding: '22px 26px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 14, color: '#8b8b96', fontWeight: 500 }}>
                  Solidity Dev Payment
                </div>
                <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 34, fontWeight: 700, color: '#f7f7fa', marginTop: 4, letterSpacing: '-0.02em' }}>
                  $4,000.00
                </div>
              </div>
              <span
                style={{
                  fontFamily: 'Inter, sans-serif',
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  color: '#fca5a5',
                  backgroundColor: 'rgba(239,68,68,0.16)',
                  padding: '6px 12px',
                  borderRadius: 999,
                }}
              >
                PUBLIC
              </span>
            </div>

            <div
              style={{
                opacity: leverageEnter,
                transform: `translateY(${interpolate(leverageEnter, [0, 1], [12, 0])}px)`,
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 22,
                lineHeight: 1.45,
                color: '#d4d4d8',
              }}
            >
              <strong style={{ color: '#fca5a5' }}>2 hours later:</strong> next vendor checks your wallet history &amp; uses it as leverage.
            </div>
          </div>
        </div>

        {/* Center Crisp Divider */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 540 }}>
          <div
            style={{
              width: 1,
              height: `${dividerHeight}%`,
              backgroundColor: 'rgba(255,255,255,0.1)',
            }}
          />
        </div>

        {/* RIGHT SIDE: Privacy Mixer = Accountant Audit Blocked */}
        <div
          style={{
            height: 620,
            borderRadius: 28,
            backgroundColor: '#16161b',
            border: '1px solid rgba(245, 158, 11, 0.30)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 30px 70px -20px rgba(0,0,0,0.6)',
            padding: '50px 48px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: interpolate(rightEnter, [0, 1], [0.22, 1]),
            transform: `translateY(${interpolate(rightEnter, [0, 1], [24, 0])}px)`,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              style={{
                display: 'inline-flex',
                alignSelf: 'flex-start',
                alignItems: 'center',
                gap: 8,
                padding: '7px 14px',
                borderRadius: 999,
                backgroundColor: 'rgba(245, 158, 11, 0.14)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                color: '#fcd34d',
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              Option 2 · Privacy Mixer
            </div>
            <h2
              style={{
                margin: 0,
                fontFamily: 'Fraunces, Georgia, serif',
                fontSize: 66,
                fontWeight: 500,
                lineHeight: 1.05,
                letterSpacing: '-0.025em',
                color: '#f7f7fa',
              }}
            >
              Accountant
              <br />
              Audit Blocked
            </h2>
            <p
              style={{
                margin: 0,
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 20,
                lineHeight: 1.5,
                color: '#a1a1aa',
              }}
            >
              Mixers break your books — you can&apos;t hand clean proof to your CPA.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              style={{
                borderRadius: 16,
                backgroundColor: '#101014',
                border: '1px solid rgba(255,255,255,0.07)',
                padding: '22px 26px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 14, color: '#8b8b96', fontWeight: 500 }}>
                  Tax Season Paper Trail
                </div>
                <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 34, fontWeight: 700, color: '#f7f7fa', marginTop: 4, letterSpacing: '-0.02em' }}>
                  No Access
                </div>
              </div>
              <span
                style={{
                  fontFamily: 'Inter, sans-serif',
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  color: '#fcd34d',
                  backgroundColor: 'rgba(245,158,11,0.16)',
                  padding: '6px 12px',
                  borderRadius: 999,
                }}
              >
                BLOCKED
              </span>
            </div>

            <div
              style={{
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 22,
                lineHeight: 1.45,
                color: '#d4d4d8',
              }}
            >
              <strong style={{ color: '#fcd34d' }}>Zero compliance:</strong> hides everything with no clean audit trail for accountants.
            </div>
          </div>
        </div>
      </div>

      <Subtitles words={words} chunkSize={6} />
    </AbsoluteFill>
  );
};
