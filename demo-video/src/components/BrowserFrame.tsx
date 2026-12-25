import React from 'react';
import { AbsoluteFill } from 'remotion';

interface BrowserFrameProps {
  url: string;
  badge?: string;
  badgeTone?: 'red' | 'green' | 'accent' | 'neutral';
  theme?: 'dark' | 'light';
  children: React.ReactNode;
  style?: React.CSSProperties;
}

const BADGE_COLORS = {
  red: { bg: 'rgba(239, 68, 68, 0.16)', text: '#fca5a5', border: 'rgba(239, 68, 68, 0.4)' },
  green: { bg: 'rgba(34, 197, 94, 0.16)', text: '#86efac', border: 'rgba(34, 197, 94, 0.4)' },
  accent: { bg: 'rgba(91, 108, 255, 0.18)', text: '#b8c0ff', border: 'rgba(91, 108, 255, 0.42)' },
  neutral: { bg: 'rgba(255, 255, 255, 0.08)', text: '#d4d4d8', border: 'rgba(255, 255, 255, 0.14)' },
};

export const BrowserFrame: React.FC<BrowserFrameProps> = ({
  url,
  badge,
  badgeTone = 'neutral',
  theme = 'dark',
  children,
  style,
}) => {
  const isLight = theme === 'light';
  const b = BADGE_COLORS[badgeTone];

  return (
    <div
      style={{
        width: 1344,
        height: 802,
        borderRadius: 20,
        overflow: 'hidden',
        backgroundColor: isLight ? '#ffffff' : '#141418',
        border: isLight ? '1px solid rgba(15, 23, 42, 0.14)' : '1px solid rgba(255, 255, 255, 0.1)',
        boxShadow: '0 40px 100px -20px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255,255,255,0.04)',
        display: 'flex',
        flexDirection: 'column',
        ...style,
      }}
    >
      {/* Minimal Chrome Bar */}
      <div
        style={{
          height: 46,
          flexShrink: 0,
          backgroundColor: isLight ? '#f4f4f6' : '#1b1b21',
          borderBottom: isLight ? '1px solid rgba(15,23,42,0.08)' : '1px solid rgba(255,255,255,0.07)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 18px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: 120 }}>
          <span style={{ width: 11, height: 11, borderRadius: 999, backgroundColor: '#ef4444', opacity: 0.85 }} />
          <span style={{ width: 11, height: 11, borderRadius: 999, backgroundColor: '#f59e0b', opacity: 0.85 }} />
          <span style={{ width: 11, height: 11, borderRadius: 999, backgroundColor: '#22c55e', opacity: 0.85 }} />
        </div>

        <div
          style={{
            padding: '5px 16px',
            borderRadius: 999,
            backgroundColor: isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.06)',
            color: isLight ? '#3f3f46' : '#a1a1aa',
            fontFamily: 'Inter, system-ui, sans-serif',
            fontSize: 14,
            fontWeight: 500,
            letterSpacing: '0.01em',
            maxWidth: 780,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {url}
        </div>

        <div style={{ width: 160, display: 'flex', justifyContent: 'flex-end' }}>
          {badge && (
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                fontFamily: 'Inter, system-ui, sans-serif',
                backgroundColor: b.bg,
                color: isLight && badgeTone === 'red' ? '#dc2626' : b.text,
                border: `1px solid ${b.border}`,
              }}
            >
              {badge}
            </span>
          )}
        </div>
      </div>

      {/* Viewport */}
      <div style={{ position: 'relative', flex: 1, overflow: 'hidden', backgroundColor: isLight ? '#fff' : '#0e0e11' }}>
        <AbsoluteFill>{children}</AbsoluteFill>
      </div>
    </div>
  );
};
