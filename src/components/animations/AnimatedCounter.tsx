"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { DURATIONS } from "@/lib/animations/durations";
import { EASINGS } from "@/lib/animations/easings";
import { gsap } from "@/lib/animations/gsap";

interface AnimatedCounterProps {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function AnimatedCounter({ value, prefix = "", suffix = "", className }: AnimatedCounterProps) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }
    const obj = { val: prevRef.current };
    const tween = gsap.to(obj, {
      val: value,
      duration: DURATIONS.button * 1.8,
      ease: EASINGS.out,
      onUpdate: () => setDisplay(Math.round(obj.val)),
      onComplete: () => {
        prevRef.current = value;
      },
    });
    return () => {
      tween.kill();
    };
  }, [value, reduced]);

  return (
    <span className={className}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}
