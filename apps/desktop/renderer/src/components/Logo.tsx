import React from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { LOGO_BLACK_BASE64, LOGO_WHITE_BASE64 } from '../assets/logoData';

interface LogoProps {
  className?: string;
  size?: number;
  variant?: 'adaptive' | 'light' | 'dark';
}

export const Logo: React.FC<LogoProps> = ({
  className = '',
  size = 24,
  variant = 'adaptive'
}) => {
  const { actualTheme } = useTheme();

  // When adaptive, react directly to actualTheme ('dark' | 'light')
  const isDark = variant === 'dark' ? true : variant === 'light' ? false : actualTheme === 'dark';
  const logoSrc = isDark ? LOGO_WHITE_BASE64 : LOGO_BLACK_BASE64;

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 relative aspect-square ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src={logoSrc}
        alt="HPX labs"
        className="w-full h-full object-contain select-none pointer-events-none"
        draggable={false}
      />
    </div>
  );
};
