import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'error' | 'outline' | 'accent' | 'monochrome';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  className = ''
}) => {
  const variantStyles = {
    default: 'bg-surface-active text-secondary border border-default',
    success: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25',
    warning: 'bg-amber-500/10 text-amber-400 border border-amber-500/25',
    danger: 'bg-red-500/10 text-red-400 border border-red-500/25',
    error: 'bg-red-500/10 text-red-400 border border-red-500/25',
    outline: 'bg-transparent text-secondary border border-default',
    accent: 'bg-primary/10 text-primary border border-primary/20',
    monochrome: 'bg-surface text-primary border border-default'
  }[variant];

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium tracking-tight ${variantStyles} ${className}`}>
      {children}
    </span>
  );
};
