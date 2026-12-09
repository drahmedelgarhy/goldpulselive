import React from 'react';
import * as Icons from 'lucide-react';

interface DynamicIconProps {
  name?: string;
  className?: string;
  style?: React.CSSProperties;
  fallback?: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}

export const DynamicIcon: React.FC<DynamicIconProps> = ({
  name,
  className = 'w-5 h-5',
  style,
  fallback: Fallback = Icons.Layers,
}) => {
  if (!name) {
    return <Fallback className={className} style={style} />;
  }

  // Normalize name string to Lucide icon key (e.g., 'line-chart' -> 'LineChart', 'calculator' -> 'Calculator')
  const formattedName = name
    .trim()
    .split(/[-_\s]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');

  if (['Sparkles', 'Sparkle', 'Wand', 'Wand2', 'WandSparkles'].includes(formattedName)) {
    return <Icons.Layers className={className} style={style} />;
  }

  // Check if valid icon in Lucide
  const IconComponent = (Icons as Record<string, any>)[formattedName] || (Icons as Record<string, any>)[name];

  if ((IconComponent && typeof IconComponent === 'object') || typeof IconComponent === 'function') {
    const Component = IconComponent as React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
    return <Component className={className} style={style} />;
  }

  return <Fallback className={className} style={style} />;
};

export const POPULAR_LUCIDE_ICONS = [
  'Activity',
  'BarChart3',
  'Bot',
  'Calculator',
  'CheckCircle2',
  'Clock',
  'Coins',
  'Cpu',
  'DollarSign',
  'Flame',
  'Globe',
  'GraduationCap',
  'HelpCircle',
  'Layers',
  'LineChart',
  'Lock',
  'MessageCircle',
  'MessageSquare',
  'Newspaper',
  'PieChart',
  'Radio',
  'Scale',
  'Shield',
  'ShieldCheck',
  'Smartphone',
  'Star',
  'TrendingUp',
  'Users',
  'Zap',
];
