'use client';

import { motion, type HTMLMotionProps } from 'framer-motion';
import type { ReactNode } from 'react';

export const SPRING_TRANSITION = {
  type: 'spring' as const,
  stiffness: 120,
  damping: 20,
};

export const SPRING_TACTILE = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 26,
};

export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

interface RevealProps extends HTMLMotionProps<'div'> {
  children: ReactNode;
  delay?: number;
  y?: number;
}

export function MotionReveal({
  children,
  delay = 0,
  y = 16,
  className,
  ...props
}: RevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.54,
        delay,
        ease: EASE_OUT_EXPO,
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function MotionStaggerGrid({
  children,
  className,
  stagger = 0.12,
}: {
  children: ReactNode;
  className?: string;
  stagger?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: stagger,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function MotionStaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 16 },
        visible: {
          opacity: 1,
          y: 0,
          transition: {
            ...SPRING_TRANSITION,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function MotionTapCard({
  children,
  className,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <motion.div
      whileHover={{ scale: 1.03, y: -4, transition: { duration: 0.2 } }}
      whileTap={{ scale: 0.985, transition: { duration: 0.12 } }}
      onClick={onClick}
      className={className}
    >
      {children}
    </motion.div>
  );
}
