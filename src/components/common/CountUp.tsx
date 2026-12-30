import React, { useEffect, useRef } from 'react';
import { animate, useInView, useReducedMotion } from 'motion/react';

/** Counts to `value` the first time it is seen. Writes to the DOM directly, so it never re-renders. */
export const CountUp: React.FC<{ value: number; decimals?: number; duration?: number; className?: string }> = ({
  value,
  decimals = 0,
  duration = 1.4,
  className,
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  const inView = useInView(ref, { once: true });
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced) {
      el.textContent = value.toFixed(decimals);
      return;
    }
    if (!inView) return;
    const controls = animate(from.current, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        from.current = v;
        el.textContent = v.toFixed(decimals);
      },
    });
    return () => controls.stop();
  }, [value, decimals, duration, inView, reduced]);

  return (
    <span className={className}>
      <span aria-hidden="true" ref={ref} className="tabular-nums">
        {(0).toFixed(decimals)}
      </span>
      <span className="sr-only">{value.toFixed(decimals)}</span>
    </span>
  );
};
