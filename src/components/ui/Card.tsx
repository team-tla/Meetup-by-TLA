import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';

export interface CardProps {
  children: React.ReactNode;
  className?: string;
  tilt?: boolean;
  onClick?: () => void;
}

export const Card: React.FC<CardProps> = ({ children, className = '', tilt = false, onClick }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState({ rotateX: 0, rotateY: 0, glowX: 50, glowY: 50 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!tilt || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setTransform({
      rotateX: (0.5 - y) * 7,
      rotateY: (x - 0.5) * 7,
      glowX: x * 100,
      glowY: y * 100,
    });
  };

  const reset = () => {
    setTransform({ rotateX: 0, rotateY: 0, glowX: 50, glowY: 50 });
  };

  return (
    <motion.div
      ref={ref}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={reset}
      style={
        tilt
          ? {
              transformPerspective: 1000,
              rotateX: transform.rotateX,
              rotateY: transform.rotateY,
            }
          : undefined
      }
      transition={{ type: 'spring', stiffness: 280, damping: 24 }}
      className={`tla-glass relative overflow-hidden rounded-3xl transition-shadow ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {tilt && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 transition-opacity duration-300"
          style={{
            background: `radial-gradient(280px circle at ${transform.glowX}% ${transform.glowY}%, rgba(255,255,255,0.09), transparent 70%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
};
