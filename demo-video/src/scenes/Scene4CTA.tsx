import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BrowserFrame } from '../components/BrowserFrame';
import { Subtitles, type WordTiming } from '../components/Subtitles';

interface Scene4Props {
  words: WordTiming[];
  durationInFrames: number;
}

/**
 * Scene 4 (Risk-Free Offer & CTA):
 * Beat 1 (0 -> ~4.4s): Crisp "10 Early Web3 Founders" sandbox invite card.
 * Beat 2 (~4.4s -> ~10.4s): Real Google Sheets Stablecoin Invoice Tracker Dashboard tab.
 * Beat 3 (~10.4s -> 15.0s): Clean closing card with exact locked CTA copy.
 */
export const Scene4CTA: React.FC<Scene4Props> = ({ words, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Anchor sheet reveal directly to when voiceover says "Comment" / "TRACKER"
  const trackerWord = words.find((w) => w.text.toLowerCase().includes('tracker') || w.text.toLowerCase().includes('comment'));
  const sheetStartFrame = trackerWord ? Math.max(90, Math.round(trackerWord.start * fps) - 8) : Math.round(durationInFrames * 0.28);
  const ctaStartFrame = Math.min(durationInFrames - 120, Math.round(durationInFrames * 0.64));

  const showInvite = frame < sheetStartFrame;
  const showSheet = frame >= sheetStartFrame && frame < ctaStartFrame;

  const inviteIn = spring({ frame, fps, config: { damping: 22, stiffness: 130 } });

  const sheetLocal = Math.max(0, frame - sheetStartFrame);
  const sheetLen = Math.max(1, ctaStartFrame - sheetStartFrame);
  const sheetIn = spring({ frame: sheetLocal, fps, config: { damping: 22, stiffness: 130 } });
  const sheetZoom = interpolate(sheetLocal, [0, sheetLen], [1.0, 1.07], { extrapolateRight: 'clamp' });

  const ctaLocal = Math.max(0, frame - ctaStartFrame);
  const ctaIn = spring({ frame: ctaLocal, fps, config: { damping: 22, stiffness: 120 } });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0e0e11',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      {showInvite && (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            padding: '0 140px 100px 140px',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 24,
              opacity: inviteIn,
              transform: `translateY(${interpolate(inviteIn, [0, 1], [22, 0])}px)`,
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 18px',
                borderRadius: 999,
                backgroundColor: 'rgba(91, 108, 255, 0.16)',
                border: '1px solid rgba(91, 108, 255, 0.4)',
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 14,
                fontWeight: 700,
                letterSpacing: '0.1em',
                color: '#c4cbff',
                textTransform: 'uppercase',
              }}
            >
              Risk-Free Founder Beta · Fake Testnet Funds
            </div>

            <h2
              style={{
                margin: 0,
                fontFamily: 'Fraunces, Georgia, serif',
                fontSize: 92,
                fontWeight: 500,
                lineHeight: 1.05,
                letterSpacing: '-0.03em',
                color: '#f7f7fa',
              }}
            >
              10 Early Web3 Founders
            </h2>

            <p
              style={{
                margin: 0,
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 28,
                fontWeight: 400,
                color: '#a1a1aa',
                maxWidth: 900,
                lineHeight: 1.45,
              }}
            >
              Test the full workflow in 5 minutes with zero real capital at risk.
            </p>
          </div>
        </AbsoluteFill>
      )}

      {showSheet && (
        <>
          <div
            style={{
              position: 'absolute',
              top: 26,
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'center',
              opacity: sheetIn,
            }}
          >
            <span
              style={{
                padding: '6px 16px',
                borderRadius: 999,
                backgroundColor: 'rgba(34, 197, 94, 0.14)',
                border: '1px solid rgba(34, 197, 94, 0.36)',
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: '0.09em',
                color: '#86efac',
                textTransform: 'uppercase',
              }}
            >
              Free Bonus · Stablecoin Invoice Tracker Dashboard
            </span>
          </div>

          <div
            style={{
              transform: `translateY(-8px) scale(${interpolate(sheetIn, [0, 1], [0.96, 1])})`,
              opacity: sheetIn,
            }}
          >
            <BrowserFrame
              url="docs.google.com/spreadsheets/Stablecoin-Invoice-Tracker"
              badge="Free Sheet"
              badgeTone="green"
              theme="light"
              style={{ width: 1344, height: 802 }}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  transformOrigin: '48% 42%',
                  transform: `scale(${sheetZoom})`,
                }}
              >
                <Img
                  src={staticFile('captures/scene4-sheet-dashboard.png')}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'fill',
                  }}
                />
              </div>
            </BrowserFrame>
          </div>
        </>
      )}

      {!showInvite && !showSheet && (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            padding: '0 140px 80px 140px',
            backgroundColor: '#0e0e11',
          }}
        >
          {/* Seamless oversized circular radial halo (zero clipped edge!) */}
          <div
            style={{
              position: 'absolute',
              width: 1200,
              height: 1200,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(91,108,255,0.14) 0%, rgba(14,14,17,0) 62%)',
              pointerEvents: 'none',
            }}
          />

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 28,
              opacity: ctaIn,
              transform: `translateY(${interpolate(ctaIn, [0, 1], [20, 0])}px) scale(${interpolate(ctaIn, [0, 1], [0.97, 1])})`,
              position: 'relative',
              zIndex: 2,
            }}
          >
            {/* Brand Seal Mark (exact locked SealEscrow logo) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 999,
                  backgroundColor: '#17171b',
                  border: '1px solid rgba(255,255,255,0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                <svg viewBox="0 0 34 34" fill="none" stroke="#f7f7fa" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" width="52" height="52">
                  <path d="M19.2 34.5C15.2 32.8 11.4 30.2 10.1 25.8C9.2 22.8 10.1 20.6 12.2 20.4C13.5 20.3 14.5 21.1 15.6 21.8C18.2 22.9 21.2 21.8 21.9 19.3C22.6 16.9 20.8 15.1 17.5 14.3C14.1 13.5 12.3 11.8 12.8 9.2C13.3 6.7 15.7 5.3 18.2 5.9C19.8 6.3 20.9 7.3 21.3 8.8C21.8 10.4 23.2 10.5 24.4 9.1C25.9 7.2 26.8 3.6 27.1 -0.5" />
                </svg>
              </div>
              <span
                style={{
                  fontFamily: 'Fraunces, Georgia, serif',
                  fontSize: 30,
                  fontWeight: 500,
                  color: '#f7f7fa',
                  letterSpacing: '-0.015em',
                }}
              >
                SealEscrow
              </span>
            </div>

            {/* Locked Exact Closing CTA Copy */}
            <h1
              style={{
                margin: 0,
                fontFamily: 'Fraunces, Georgia, serif',
                fontSize: 82,
                fontWeight: 500,
                lineHeight: 1.08,
                letterSpacing: '-0.03em',
                color: '#ffffff',
              }}
            >
              Comment or DM{' '}
              <span
                style={{
                  color: '#96a4ff',
                  borderBottom: '4px solid #5b6cff',
                  paddingBottom: 2,
                }}
              >
                &lsquo;TRACKER&rsquo;
              </span>
            </h1>

            <p
              style={{
                margin: 0,
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 30,
                fontWeight: 500,
                color: '#d4d4d8',
                letterSpacing: '-0.01em',
                maxWidth: 1100,
                lineHeight: 1.4,
              }}
            >
              Free Invoice Sheet + 5-Min Testnet Sandbox (10 Founder Spots)
            </p>

            <div
              style={{
                marginTop: 8,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 22px',
                borderRadius: 999,
                backgroundColor: '#17171b',
                border: '1px solid rgba(255,255,255,0.1)',
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 18,
                fontWeight: 500,
                color: '#a1a1aa',
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: '#22c55e' }} />
              Live on BSC Testnet · sealescrow.vercel.app
            </div>
          </div>
        </AbsoluteFill>
      )}

      <Subtitles words={words} chunkSize={6} />
    </AbsoluteFill>
  );
};
