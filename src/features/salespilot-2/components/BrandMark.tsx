import Image from "next/image";
import { useId } from "react";

type BrandMarkProps = {
  size?: number;
  variant?: "symbol" | "full";
  width?: number;
  className?: string;
};

export function BrandMark({
  size = 40,
  variant = "symbol",
  width = 190,
  className = "",
}: BrandMarkProps) {
  const gradientId = useId().replace(/:/g, "");

  if (variant === "full") {
    const height = Math.round((width * 263) / 600);
    return (
      <Image
        src="/narwhal-logo.webp"
        width={width}
        height={height}
        alt="Narwhal — Automate, Organise, Grow"
        priority
        className={`block h-auto max-w-full object-contain ${className}`}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="8" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1688F8" />
          <stop offset="1" stopColor="#073B91" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="17" fill={`url(#${gradientId})`} />
      <path d="M9 39C4 26 11 13 25 8" stroke="#9AE8FF" strokeWidth="2.2" strokeLinecap="round" opacity=".9" />
      <path d="M10 38C13 28 23 21 35 21C44 21 50 27 52 34C54 41 48 47 39 49C28 52 17 46 11 40C10 40 9 39 10 38Z" fill="#FFFFFF" />
      <path d="M42 27L57 7L49 33" fill="#BDEEFF" stroke="#E7FAFF" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M15 39C22 43 31 45 39 43C44 42 48 39 51 35C49 43 41 48 32 49C25 49 19 45 15 39Z" fill="#66C9FF" />
      <path d="M13 36C9 32 8 28 10 23C14 27 17 30 18 35" fill="#D8F5FF" />
      <circle cx="43" cy="29.5" r="2" fill="#0A3475" />
      <rect x="8" y="13" width="4.5" height="4.5" rx="1.2" fill="#9AE8FF" opacity=".92" />
      <rect x="15" y="8" width="3.5" height="3.5" rx="1" fill="#D7F7FF" opacity=".8" />
      <rect x="8" y="21" width="3" height="3" rx=".8" fill="#77D8FF" opacity=".8" />
    </svg>
  );
}
