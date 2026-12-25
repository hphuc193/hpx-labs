import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'secondary',
  size = 'md',
  icon,
  loading = false,
  className = '',
  disabled,
  ...props
}) => {
  const sizeClasses = {
    sm: 'px-2.5 py-1 text-xs gap-1.5 h-7 rounded-md',
    md: 'px-3.5 py-1.5 text-xs gap-2 h-8 rounded-lg',
    lg: 'px-5 py-2.5 text-sm gap-2.5 h-10 rounded-lg'
  }[size];

  const variantClasses = {
    primary: 'btn-primary',
    secondary: 'btn-secondary',
    outline: 'bg-transparent border border-default text-primary hover:bg-surface-hover',
    ghost: 'bg-transparent text-secondary hover:text-primary hover:bg-surface-hover',
    danger: 'bg-[var(--danger-subtle)] border border-[var(--danger)]/40 text-[var(--danger)] hover:border-[var(--danger)]'
  }[variant];

  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-all select-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizeClasses} ${variantClasses} ${className}`}
      {...props}
    >
      {loading ? (
        <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" />
      ) : (
        icon && <span className="shrink-0">{icon}</span>
      )}
      {children && <span className="inline-flex items-center gap-1.5 whitespace-nowrap">{children}</span>}
    </button>
  );
};
