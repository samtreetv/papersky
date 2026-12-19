import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { ApertureLightPalette, PlayingCardSuit, isRedSuit } from './playingCardThemes';

export interface ApertureWindowProps {
  rank: string;
  suit: PlayingCardSuit;
  title: string;
  subtitle?: string;
  tier: 'primary' | 'flank';
  perspectiveTilt?: 'none' | 'floor' | 'right-wing';
  light: ApertureLightPalette;
  headerRight?: React.ReactNode;
  onPromote?: () => void;
  className?: string;
  children: React.ReactNode;
}

export const ApertureWindow: React.FC<ApertureWindowProps> = ({
  rank,
  suit,
  title,
  subtitle,
  tier,
  perspectiveTilt = 'none',
  light,
  headerRight,
  onPromote,
  className = '',
  children,
}) => {
  const redSuit = isRedSuit(suit);
  const suitColor = redSuit ? '#ff7c7c' : light.rimHex;

  const tiltTransform =
    tier === 'primary' || perspectiveTilt === 'none'
      ? 'none'
      : perspectiveTilt === 'floor'
        ? 'rotateX(3.2deg)'
        : 'rotateY(-3.2deg)';

  return (
    <section
      style={{
        ['--aperture-rim' as string]: light.rimHex,
        ['--aperture-glow' as string]: light.primaryGlow,
        ['--aperture-glow-2' as string]: light.secondaryGlow,
        ['--aperture-accent' as string]: light.accentHex,
        transform: tiltTransform,
        transformOrigin: perspectiveTilt === 'floor' ? '50% 0%' : '0% 50%',
      }}
      className={`sylva-aperture-frame ${
        tier === 'primary' ? 'sylva-aperture-primary' : 'sylva-aperture-flank'
      } flex flex-col min-h-0 overflow-hidden text-[#f5f3ec] ${className}`}
    >
      {/* Subtle Recessed Turrell Chromatic Rim Wash */}
      <div
        aria-hidden="true"
        style={{
          background:
            tier === 'primary'
              ? `radial-gradient(85% 42% at 50% 0%, ${light.primaryGlow}, transparent 70%)`
              : `radial-gradient(70% 40% at 50% 0%, ${light.secondaryGlow}, transparent 72%)`,
        }}
        className="pointer-events-none absolute inset-0 opacity-45"
      />

      {/* Double-Hairline Inner Architectural Frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[5px] rounded-[3px] border border-white/[0.07] z-[1]"
      />

      {/* Header with Subtle Playing-Card Corner Index & Clear Editorial Title */}
      <header className="relative z-[3] flex items-start justify-between gap-3 px-4 sm:px-5 pt-3.5 pb-3 border-b border-white/[0.10] shrink-0">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="flex flex-col items-center justify-center leading-none pt-0.5 min-w-[20px] shrink-0 select-none"
            style={{ color: suitColor }}
            aria-hidden="true"
          >
            <span className="font-mono text-[13px] font-semibold tracking-tight">{rank}</span>
            <span className="text-[12px] -mt-0.5">{suit}</span>
          </div>

          <div className="min-w-0">
            <h2
              className={`font-display font-medium tracking-tight leading-snug text-[#faf8f2] truncate ${
                tier === 'primary' ? 'text-[19px] sm:text-[21px]' : 'text-[15px] sm:text-[16px]'
              }`}
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-[12px] leading-snug text-white/62 line-clamp-1">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {headerRight}
          {tier === 'flank' && onPromote && (
            <button
              type="button"
              onClick={onPromote}
              className="px-2.5 py-1.5 rounded-[4px] border border-white/20 bg-white/[0.06] hover:bg-white/[0.15] text-[11px] font-medium text-white/90 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>Focus</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Generous Scrollable Workspace Body */}
      <div
        className={`relative z-[3] flex-1 min-h-0 overflow-y-auto sylva-scroll ${
          tier === 'primary' ? 'p-4 sm:p-5' : 'px-4 sm:px-5 py-3.5'
        }`}
      >
        {children}
      </div>

      {/* Inverted Playing-Card Corner Index (Bottom-Right Quiet Anchor) */}
      <div
        aria-hidden="true"
        style={{ color: suitColor }}
        className="pointer-events-none absolute bottom-2 right-3 z-[2] flex items-center gap-0.5 leading-none rotate-180 opacity-45 select-none"
      >
        <span className="font-mono text-[10px] font-semibold">{rank}</span>
        <span className="text-[10px]">{suit}</span>
      </div>
    </section>
  );
};
