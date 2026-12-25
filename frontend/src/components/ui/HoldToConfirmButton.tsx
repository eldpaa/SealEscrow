import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function ShieldSlashIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('size-4 shrink-0', className)}
      aria-hidden="true"
    >
      {/* Shield outline stays neutral currentColor */}
      <path
        d="M5 5a1 1 0 0 0-1 1v7c0 5 3.5 7.5 7.67 8.94a1 1 0 0 0 .67.01c2.35-.82 4.48-1.97 5.9-3.71"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M9.309 3.652A12.252 12.252 0 0 0 11.24 2.28a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1v7a9.784 9.784 0 0 1-.08 1.264"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      {/* Only the diagonal slash carries the red warning cue */}
      <path
        d="m2 2 20 20"
        strokeWidth="1.8"
        className="stroke-[#dc2626] dark:stroke-[#f87171]"
      />
    </svg>
  );
}

interface HoldToConfirmButtonProps {
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  holdMs?: number;
  className?: string;
  children: ReactNode;
  holdingLabel?: string;
  icon?: ReactNode;
  size?: 'default' | 'sm';
  title?: string;
}

export function HoldToConfirmButton({
  onConfirm,
  disabled = false,
  holdMs = 1500,
  className,
  children,
  holdingLabel = 'Hold to confirm...',
  icon,
  size = 'default',
  title,
}: HoldToConfirmButtonProps) {
  const [isHolding, setIsHolding] = useState(false);
  const timerRef = useRef<number | null>(null);
  const firedRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cancelHold = useCallback(() => {
    clearTimer();
    setIsHolding(false);
  }, [clearTimer]);

  const startHold = useCallback(() => {
    if (disabled || isHolding) return;
    firedRef.current = false;
    setIsHolding(true);
    timerRef.current = window.setTimeout(() => {
      firedRef.current = true;
      setIsHolding(false);
      timerRef.current = null;
      void onConfirm();
    }, holdMs);
  }, [disabled, holdMs, isHolding, onConfirm]);

  useEffect(() => cancelHold, [cancelHold]);

  useEffect(() => {
    if (disabled) cancelHold();
  }, [disabled, cancelHold]);

  return (
    <button
      type="button"
      disabled={disabled}
      title={title ?? `Hold for ${(holdMs / 1000).toFixed(1)}s to confirm`}
      aria-label={title ?? `Hold for ${(holdMs / 1000).toFixed(1)}s to confirm`}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          cancelHold();
        }
      }}
      onBlur={cancelHold}
      className={cn(
        'relative inline-flex select-none touch-none items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-[8px] bg-[var(--surface-2)] font-medium text-[var(--text-primary)] transition-[transform,background-color,color,opacity,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[var(--surface-3)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] disabled:pointer-events-none disabled:opacity-45',
        isHolding && 'scale-[0.97] duration-100',
        size === 'sm' ? 'h-9 px-3 text-xs' : 'h-11 px-4 text-sm',
        className,
      )}
    >
      {/* Asymmetric GPU-accelerated clip-path progress fill: slow linear on hold, snappy ease-out on release */}
      <span
        aria-hidden="true"
        style={{
          clipPath: isHolding ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)',
          transitionProperty: 'clip-path',
          transitionDuration: isHolding ? `${holdMs}ms` : '200ms',
          transitionTimingFunction: isHolding ? 'linear' : 'cubic-bezier(0.23, 1, 0.32, 1)',
        }}
        className="pointer-events-none absolute inset-0 bg-[rgba(220,38,38,0.14)] dark:bg-[rgba(248,113,113,0.18)]"
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {icon}
        {isHolding ? (
          <span className="inline-flex items-center" aria-label={holdingLabel}>
            {Array.from(holdingLabel).map((char, i) => (
              <span
                key={`${i}-${char}`}
                aria-hidden="true"
                className="sealescrow-boil-char"
                style={{
                  animationDuration: `${460 + (i % 4) * 65}ms`,
                  animationDelay: `-${(i * 97) % 460}ms`,
                }}
              >
                {char === ' ' ? '\u00A0' : char}
              </span>
            ))}
          </span>
        ) : (
          <span>{children}</span>
        )}
      </span>
    </button>
  );
}
