import React from 'react';
import { Award, Check, Coins, Gift, Shirt, Sparkles, X } from 'lucide-react';
import { BALL_VERSIONS, PITCH_THEMES, getPlayerVersion } from '../catalog/items';
import {
  getFo4Club,
  getFo4League,
  getFo4PlayerById,
  getFo4Season,
} from '../catalog/fo4Catalog';
import { Fo4PaperCard } from './Fo4PaperCard';

export interface BroadcastModalProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  accentHex?: string;
  maxWidthClass?: string;
  headerRight?: React.ReactNode;
  onClose: () => void;
  closeLabel?: string;
  zIndexClass?: string;
  children: React.ReactNode;
}

export const BroadcastModal: React.FC<BroadcastModalProps> = ({
  title,
  subtitle,
  icon,
  accentHex = '#38BDF8',
  maxWidthClass = 'max-w-4xl',
  headerRight,
  onClose,
  closeLabel = 'Đóng cửa sổ',
  zIndexClass = 'z-40',
  children,
}) => {
  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-end justify-center bg-[#04060A]/80 p-0 sm:items-center sm:p-5 backdrop-blur-sm`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`animate-modal-in relative flex max-h-[93dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl broadcast-glass`}
      >
        {/* Top stadium highlight bar */}
        <div
          className="pointer-events-none h-[2px] w-full shrink-0"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${accentHex} 50%, transparent 100%)`,
          }}
        />

        {/* Sticky Broadcast Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-white/10 bg-[#0D131F]/80 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {icon && (
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-[#141C2B] shadow-inner"
                style={{ boxShadow: `inset 0 1px 0 ${accentHex}33` }}
              >
                {icon}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-display text-2xl font-extrabold tracking-wide text-white leading-none sm:text-[26px]">
                {title}
              </h2>
              {subtitle && (
                <p className="mt-1 truncate text-xs text-slate-400">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-white/12 bg-[#141C2B] text-slate-300 transition-colors hover:border-white/25 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {children}
      </div>
    </div>
  );
};

export interface BroadcastTabOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badgeCount?: number;
}

interface BroadcastTabBarProps<T extends string> {
  tabs: BroadcastTabOption<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  rightSlot?: React.ReactNode;
}

export function BroadcastTabBar<T extends string>({
  tabs,
  activeTab,
  onChange,
  rightSlot,
}: BroadcastTabBarProps<T>) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0A0F1A]/90 px-4 py-2.5 sm:px-6">
      <div className="flex max-w-full items-center gap-1.5 overflow-x-auto scrollbar-none rounded-xl border border-white/10 bg-[#060910] p-1">
        {tabs.map((tab) => {
          const active = tab.id === activeTab;
          const hasBadge = (tab.badgeCount ?? 0) > 0;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              className={`flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-sky-600 text-white shadow-sm'
                  : hasBadge
                  ? 'bg-emerald-500/14 text-emerald-200 hover:bg-emerald-500/24'
                  : 'text-slate-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {hasBadge && (
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-sky-100' : 'text-emerald-300'
                  }`}
                >
                  ({tab.badgeCount})
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot}
    </div>
  );
}

export interface RewardRevealData {
  source: 'gift_box' | 'checkin' | 'event' | 'quest';
  title: string;
  summary: string;
  unlockedItemId?: string;
  unlockedItemKind?: 'player' | 'ball' | 'pitch';
}

interface RewardRevealOverlayProps {
  reward: RewardRevealData;
  onEquip?: (kind: 'player' | 'ball' | 'pitch', itemId: string) => void;
  onClose: () => void;
}

export const RewardRevealOverlay: React.FC<RewardRevealOverlayProps> = ({
  reward,
  onEquip,
  onClose,
}) => {
  const fo4 =
    reward.unlockedItemId ? getFo4PlayerById(reward.unlockedItemId) : undefined;
  const fo4Season = fo4 ? getFo4Season(fo4.seasonCode) : undefined;
  const fo4Club = fo4 ? getFo4Club(fo4.clubId) : undefined;
  const fo4League = fo4 ? getFo4League(fo4.leagueId) : undefined;

  const customPlayer =
    !fo4 && reward.unlockedItemKind === 'player' && reward.unlockedItemId
      ? getPlayerVersion(reward.unlockedItemId)
      : undefined;
  const unlockedBall =
    reward.unlockedItemKind === 'ball' && reward.unlockedItemId
      ? BALL_VERSIONS.find((b) => b.id === reward.unlockedItemId)
      : undefined;
  const unlockedPitch =
    reward.unlockedItemKind === 'pitch' && reward.unlockedItemId
      ? PITCH_THEMES.find((p) => p.id === reward.unlockedItemId)
      : undefined;

  const canEquip = Boolean(
    reward.unlockedItemId && reward.unlockedItemKind && onEquip
  );
  const accentHex =
    fo4Season?.borderHex ??
    (reward.source === 'gift_box'
      ? '#F59E0B'
      : reward.source === 'checkin'
      ? '#10B981'
      : '#38BDF8');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in relative w-full max-w-md overflow-hidden rounded-2xl border border-amber-400/35 bg-[#0C121E] p-6 text-center shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
      >
        {/* Rotating stadium radial light rays */}
        <div
          className="animate-reward-rays pointer-events-none absolute -top-28 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full opacity-25 blur-xl"
          style={{
            background: `conic-gradient(from 0deg, transparent 0deg, ${accentHex} 25deg, transparent 60deg, ${accentHex} 120deg, transparent 170deg, ${accentHex} 240deg, transparent 300deg)`,
          }}
        />

        <div className="relative z-10 flex flex-col items-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-amber-300">
            <Sparkles className="h-4 w-4" />
            <span>{reward.title}</span>
          </div>

          {/* Revealed Visual Showcase */}
          <div className="animate-reward-flip my-5 flex items-center justify-center">
            {fo4 && fo4Season && fo4Club && fo4League ? (
              <Fo4PaperCard
                showcase
                player={fo4}
                season={fo4Season}
                club={fo4Club}
                league={fo4League}
              />
            ) : customPlayer ? (
              <Fo4PaperCard
                showcase
                fallbackName={customPlayer.name}
                fallbackNumber={customPlayer.number}
                fallbackBadge={customPlayer.versionLabel.slice(0, 4).toUpperCase()}
                fallbackPrimary={customPlayer.primaryColor}
                fallbackSecondary={customPlayer.secondaryColor}
                fallbackAccent={customPlayer.accentColor}
                fallbackText={customPlayer.textColor ?? '#FFFFFF'}
              />
            ) : unlockedBall ? (
              <div
                className="flex h-28 w-28 items-center justify-center rounded-full border-4 shadow-[0_0_32px_rgba(245,158,11,0.45)]"
                style={{
                  backgroundColor: unlockedBall.primaryHex,
                  borderColor: unlockedBall.secondaryHex,
                }}
              >
                <span
                  className="h-9 w-9 rotate-12 rounded-md"
                  style={{ backgroundColor: unlockedBall.secondaryHex }}
                />
              </div>
            ) : unlockedPitch ? (
              <div
                className="flex h-28 w-36 flex-col overflow-hidden rounded-xl border-4 shadow-[0_0_32px_rgba(16,185,129,0.4)]"
                style={{ borderColor: unlockedPitch.borderMid }}
              >
                <div className="flex-1" style={{ backgroundColor: unlockedPitch.stripeDark }} />
                <div className="flex-1" style={{ backgroundColor: unlockedPitch.stripeLight }} />
                <div className="flex-1" style={{ backgroundColor: unlockedPitch.stripeDark }} />
              </div>
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-2xl border border-amber-400/45 bg-gradient-to-br from-amber-500/25 to-orange-500/10 text-amber-300 shadow-[0_0_34px_rgba(245,158,11,0.35)]">
                {reward.source === 'gift_box' ? (
                  <Gift className="h-12 w-12" />
                ) : reward.source === 'quest' ? (
                  <Award className="h-12 w-12" />
                ) : (
                  <Coins className="h-12 w-12" />
                )}
              </div>
            )}
          </div>

          <h3 className="font-display text-2xl font-extrabold tracking-wide text-white leading-tight">
            {fo4
              ? `${fo4.name} #${fo4.number}`
              : customPlayer
              ? `${customPlayer.name} #${customPlayer.number}`
              : unlockedBall
              ? unlockedBall.name
              : unlockedPitch
              ? unlockedPitch.name
              : 'Nhận Thưởng Thành Công!'}
          </h3>

          <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
            {reward.summary}
          </p>

          <div className="mt-6 flex w-full gap-2.5">
            {canEquip && (
              <button
                type="button"
                onClick={() => {
                  if (reward.unlockedItemKind && reward.unlockedItemId) {
                    onEquip?.(reward.unlockedItemKind, reward.unlockedItemId);
                  }
                  onClose();
                }}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-emerald-400 cursor-pointer"
              >
                <Shirt className="h-4 w-4" />
                <span>Trang bị ngay</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>Tuyệt vời</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
