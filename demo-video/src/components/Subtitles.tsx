import React, { useMemo } from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

export interface WordTiming {
  text: string;
  start: number;
  end: number;
}

interface SubtitlesProps {
  words: WordTiming[];
  sceneOffsetSec?: number;
  chunkSize?: number;
}

/**
 * High-contrast, word-by-word synced English captions engineered for muted
 * autoplay feeds (X, Reddit, Discord). Zero distracting bounce; crisp opacity & color focus.
 */
export const Subtitles: React.FC<SubtitlesProps> = ({ words, sceneOffsetSec = 0, chunkSize = 6 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps - sceneOffsetSec;

  const chunks = useMemo(() => {
    const out: WordTiming[][] = [];
    let current: WordTiming[] = [];

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      current.push(w);
      const endsSentence = /[.?!,;:]/.test(w.text);
      const isLongEnough = current.length >= chunkSize;
      const isShortAndPunct = current.length >= 3 && endsSentence;
      if (isLongEnough || isShortAndPunct || i === words.length - 1) {
        out.push(current);
        current = [];
      }
    }
    return out;
  }, [words, chunkSize]);

  if (chunks.length === 0 || currentSec < -0.15) return null;

  let activeChunkIdx = -1;
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const start = c[0].start - 0.1;
    const nextStart = i < chunks.length - 1 ? chunks[i + 1][0].start - 0.08 : c[c.length - 1].end + 0.55;
    if (currentSec >= start && currentSec < nextStart) {
      activeChunkIdx = i;
      break;
    }
  }

  if (activeChunkIdx === -1) return null;
  const activeChunk = chunks[activeChunkIdx];
  const chunkStartSec = activeChunk[0].start;
  const entryOpacity = interpolate(currentSec, [chunkStartSec - 0.12, chunkStartSec + 0.04], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 32,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        padding: '0 80px',
        pointerEvents: 'none',
        zIndex: 50,
        opacity: entryOpacity,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          columnGap: 14,
          rowGap: 6,
          padding: '14px 28px',
          borderRadius: 18,
          backgroundColor: 'rgba(10, 10, 13, 0.86)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: '0 18px 40px -10px rgba(0, 0, 0, 0.72)',
          backdropFilter: 'blur(12px)',
          maxWidth: 1500,
        }}
      >
        {activeChunk.map((word, idx) => {
          const isSpoken = currentSec >= word.start - 0.04 && currentSec <= word.end + 0.08;
          const isPast = currentSec > word.end + 0.08;
          return (
            <span
              key={`${word.text}-${idx}-${activeChunkIdx}`}
              style={{
                fontFamily: 'Inter, system-ui, sans-serif',
                fontSize: 40,
                fontWeight: 700,
                lineHeight: 1.18,
                letterSpacing: '-0.02em',
                color: isSpoken ? '#ffffff' : isPast ? '#d4d4d8' : 'rgba(255,255,255,0.42)',
                backgroundColor: isSpoken ? 'rgba(91, 108, 255, 0.28)' : 'transparent',
                padding: '2px 6px',
                margin: '0 -4px',
                borderRadius: 8,
              }}
            >
              {word.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
