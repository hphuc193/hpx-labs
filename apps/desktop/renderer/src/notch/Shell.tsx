import React from 'react';
import { NotchSettings, notchVars } from './config';

interface Props {
  cfg: NotchSettings;
  open: boolean;
  width: number;
  height: number;
  near?: boolean;
  tucked?: boolean;
  progress?: number | null;
  children: React.ReactNode;
  innerRef?: React.Ref<HTMLDivElement>;
  onClick?: () => void;
}

/** The shape itself: used by the real notch and by the preview in the settings. */
export const Shell: React.FC<Props> = ({ cfg, open, width, height, near, tucked, progress, children, innerRef, onClick }) => (
  <div
    ref={innerRef}
    onClick={onClick}
    className={`notch shape-${cfg.shape} motion-${cfg.motion} ${open ? 'open' : ''} ${near ? 'near' : ''} ${tucked ? 'tucked' : ''} ${cfg.border ? 'edge' : ''} ${cfg.shadow ? 'lift' : ''}`}
    style={{ ...notchVars(cfg), width, height }}
  >
    <i className="ear left" />
    <i className="ear right" />
    <div className="notch-body">{children}</div>
    {progress !== null && progress !== undefined && <span className="notch-progress" style={{ transform: `scaleX(${Math.max(0.02, progress / 100)})` }} />}
  </div>
);
