"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

const STATS = [
  { label: "Settled volume (demo)", value: 214_000_000, prefix: "₹", suffix: "+" },
  { label: "Avg settlement", value: 24, prefix: "", suffix: "hr" },
  { label: "Uptime target", value: 99.9, prefix: "", suffix: "%", decimals: 1 },
];

function formatCompact(n: number) {
  if (n >= 10_000_000) return (n / 10_000_000).toFixed(1) + "Cr";
  if (n >= 100_000) return (n / 100_000).toFixed(1) + "L";
  return n.toLocaleString("en-IN");
}

export default function Hero() {
  const rootRef = useRef<HTMLDivElement>(null);
  const counterRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".hero-eyebrow, .hero-title, .hero-sub, .hero-ctas, .hero-stat",
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.7, ease: "power3.out", stagger: 0.08 }
      );

      counterRefs.current.forEach((el, i) => {
        if (!el) return;
        const stat = STATS[i];
        const obj = { v: 0 };
        gsap.to(obj, {
          v: stat.value,
          duration: 1.6,
          delay: 0.3 + i * 0.1,
          ease: "power2.out",
          onUpdate: () => {
            if (!el) return;
            const val = stat.decimals ? obj.v.toFixed(stat.decimals) : formatCompact(Math.round(obj.v));
            el.textContent = `${stat.prefix}${val}${stat.suffix}`;
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div className="hero" ref={rootRef}>
      <div className="hero-glow hero-glow-a" />
      <div className="hero-glow hero-glow-b" />

      <div className="hero-content">
        <div className="hero-eyebrow">NON-CUSTODIAL · ZK-KYC · MULTI-CHAIN</div>
        <h1 className="hero-title">
          The institutional-grade
          <br />
          <span className="hero-title-accent">crypto ⇄ fiat</span> settlement desk
        </h1>
        <p className="hero-sub">
          Trade USDC against INR directly with the desk — transparent rates, escrow-backed
          settlement, and payout in under 24 hours. Built for traders who expect exchange-grade
          infrastructure, not a spreadsheet with a UPI QR code.
        </p>

        <div className="hero-ctas">
          <a href="#trade" className="btn-primary hero-cta">Start trading</a>
          <a href="#rates" className="hero-cta-ghost">View today's rates →</a>
        </div>

        <div className="hero-stats">
          {STATS.map((s, i) => (
            <div className="hero-stat" key={s.label}>
              <span
                className="hero-stat-value"
                ref={(el) => {
                  counterRefs.current[i] = el;
                }}
              >
                {s.prefix}0{s.suffix}
              </span>
              <span className="hero-stat-label">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
