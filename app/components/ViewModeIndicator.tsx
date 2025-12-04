'use client';

type ViewMode = 'scoring' | 'layout' | 'cropped';

interface ViewModeIndicatorProps {
  mode: ViewMode;
}

const modeConfig: Record<ViewMode, { label: string; icon: string; color: string; bgColor: string }> = {
  scoring: {
    label: '採点モード',
    icon: '✓',
    color: 'text-[#4ade80]',
    bgColor: 'bg-[#1a2a1a] border-[#4ade80]',
  },
  layout: {
    label: 'レイアウト編集',
    icon: '✏️',
    color: 'text-[#60a5fa]',
    bgColor: 'bg-[#1a1a2a] border-[#60a5fa]',
  },
  cropped: {
    label: '切り出し採点',
    icon: '✂️',
    color: 'text-[#fbbf24]',
    bgColor: 'bg-[#2a1a1a] border-[#fbbf24]',
  },
};

export function ViewModeIndicator({ mode }: ViewModeIndicatorProps) {
  const config = modeConfig[mode];
  
  if (!config) return null;
  
  return (
    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border ${config.bgColor}`}>
      <span className="text-xs">{config.icon}</span>
      <span className={`text-xs font-semibold ${config.color}`}>
        {config.label}
      </span>
    </div>
  );
}


