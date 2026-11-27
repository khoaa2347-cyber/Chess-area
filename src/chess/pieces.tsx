import React from 'react';
import type { Color, PieceType } from './types';

interface PieceSvgProps {
  color: Color;
  type: PieceType;
  className?: string;
}

export const ChessPieceSvg: React.FC<PieceSvgProps> = ({ color, type, className = 'w-full h-full' }) => {
  const isWhite = color === 'w';
  const fill = isWhite ? '#FAF8F4' : '#242220';
  const stroke = isWhite ? '#23201D' : '#141312';
  const detail = isWhite ? '#23201D' : '#D9D3C7';
  const highlight = isWhite ? '#E6E0D4' : '#433F3B';

  switch (type) {
    case 'p':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <path
            d="M 22.5,9 C 19.5,9 17.5,11.2 17.5,14 C 17.5,15.6 18.2,17 19.3,17.9 C 17.1,19.1 15.8,21.4 15.8,24 C 15.8,25.7 16.5,27.3 17.7,28.5 C 14.9,30.1 13,33.4 12.5,37.5 L 32.5,37.5 C 32,33.4 30.1,30.1 27.3,28.5 C 28.5,27.3 29.2,25.7 29.2,24 C 29.2,21.4 27.9,19.1 25.7,17.9 C 26.8,17 27.5,15.6 27.5,14 C 27.5,11.2 25.5,9 22.5,9 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="11" y="37" width="23" height="3.5" rx="1.4" fill={fill} stroke={stroke} strokeWidth="1.6" />
          <path d="M 16.5,35.2 L 28.5,35.2" stroke={detail} strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />
        </svg>
      );

    case 'r':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 11,14 L 11,9 L 15,9 L 15,12 L 20,12 L 20,9 L 25,9 L 25,12 L 30,12 L 30,9 L 34,9 L 34,14 L 31,17 L 31,29.5 L 34,32.5 L 34,36.5 L 11,36.5 L 11,32.5 L 14,29.5 L 14,17 Z" />
            <rect x="9.5" y="36.5" width="26" height="4" rx="1.3" />
          </g>
          <path d="M 14,17.2 L 31,17.2" stroke={detail} strokeWidth="1.4" />
          <path d="M 14,29.5 L 31,29.5" stroke={detail} strokeWidth="1.3" />
          <path d="M 12,32.8 L 33,32.8" stroke={detail} strokeWidth="1.2" opacity="0.7" />
        </svg>
      );

    case 'n':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 22,10 C 32.5,11 38.5,18 38,37 L 13,37 C 13,29 22,29.5 22.5,23 C 22.5,23 19.5,25 17,25.5 C 14.5,26 12,24.5 11.5,22.5 C 11,20.5 14,17 16,15 C 16.5,14.5 16.2,11 18,9.5 C 19.2,8.5 21,9.5 22,10 Z" />
            <rect x="10.5" y="36.5" width="29" height="4" rx="1.3" />
          </g>
          <circle cx="17.2" cy="15.8" r="1.35" fill={detail} />
          <path d="M 24.5,13.5 C 29,15 32.5,21 32.5,33" fill="none" stroke={highlight} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M 27.5,15 C 31.5,18 33.5,24 34,33" fill="none" stroke={detail} strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
        </svg>
      );

    case 'b':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="22.5" cy="8.5" r="2.6" />
            <path d="M 15,32 C 17.5,29 15.5,25 15,21 C 14.5,17 17.5,12.5 22.5,11.2 C 27.5,12.5 30.5,17 30,21 C 29.5,25 27.5,29 30,32 L 31.5,36.5 L 13.5,36.5 Z" />
            <rect x="10.5" y="36.5" width="24" height="4" rx="1.3" />
          </g>
          <path d="M 19,17 L 25,23" stroke={detail} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M 20.5,24.5 L 24.5,24.5 M 22.5,22.5 L 22.5,26.5" stroke={detail} strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
          <path d="M 15.5,32 L 29.5,32" stroke={detail} strokeWidth="1.3" />
        </svg>
      );

    case 'q':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g fill={fill} stroke={stroke} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="6.5" cy="14" r="2.2" />
            <circle cx="14" cy="10" r="2.2" />
            <circle cx="22.5" cy="8.5" r="2.3" />
            <circle cx="31" cy="10" r="2.2" />
            <circle cx="38.5" cy="14" r="2.2" />
            <path d="M 9,26 C 17.5,24.5 30,24.5 36,26 L 38.5,16 L 31,24 L 31,12.5 L 25.5,23.5 L 22.5,11 L 19.5,23.5 L 14,12.5 L 14,24 L 6.5,16 Z" />
            <path d="M 9,26 C 9,28.5 11,30.5 12,32.5 L 12,36.5 L 33,36.5 L 33,32.5 C 34,30.5 36,28.5 36,26 C 27.5,24.5 17.5,24.5 9,26 Z" />
            <rect x="10" y="36.5" width="25" height="4" rx="1.3" />
          </g>
          <path d="M 12.5,32.2 C 18,31 27,31 32.5,32.2" fill="none" stroke={detail} strokeWidth="1.3" />
        </svg>
      );

    case 'k':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <path d="M 22.5,6 L 22.5,13.5 M 19,9.5 L 26,9.5" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M 22.5,6.5 L 22.5,13 M 19.5,9.5 L 25.5,9.5" stroke={isWhite ? '#FAF8F4' : '#D9D3C7'} strokeWidth="1.1" strokeLinecap="round" />
          <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 22.5,24.5 C 22.5,24.5 27,17.5 25.5,14.5 C 25.5,14.5 24.5,12 22.5,12 C 20.5,12 19.5,14.5 19.5,14.5 C 18,17.5 22.5,24.5 22.5,24.5 Z" />
            <path d="M 11.5,36.5 C 17,39.5 28,39.5 33.5,36.5 L 33.5,30 C 33.5,30 42,25.5 39.5,19 C 36.5,13 26.5,16.5 22.5,24 L 22.5,26 L 22.5,24 C 18.5,16.5 8.5,13 5.5,19 C 3,25.5 11.5,30 11.5,30 Z" />
            <rect x="10" y="36.5" width="25" height="4" rx="1.3" />
          </g>
          <path d="M 12,30.5 C 18,28 27,28 33,30.5" fill="none" stroke={detail} strokeWidth="1.35" />
          <path d="M 12,33.5 C 18,31.2 27,31.2 33,33.5" fill="none" stroke={detail} strokeWidth="1.25" opacity="0.7" />
        </svg>
      );
  }
};
