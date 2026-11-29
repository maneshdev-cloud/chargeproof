"use client";

import React from "react";

interface Props {
  brand?: string | null;
  size?: number;
  showLabel?: boolean;
}

interface BrandMeta {
  short: string;
  ring: string;
  bg: string;
  text: string;
  renderSvg: (s: number) => React.ReactNode;
}

function resolveBrandKey(brand?: string | null): string {
  const raw = (brand ?? "").trim().toLowerCase();
  if (!raw) return "default";
  if (raw.includes("tata")) return "tata";
  if (raw.includes("mahindra")) return "mahindra";
  if (raw === "mg" || raw.startsWith("mg ")) return "mg";
  if (raw.includes("hyundai")) return "hyundai";
  if (raw.includes("kia")) return "kia";
  if (raw.includes("byd")) return "byd";
  if (raw.includes("maruti") || raw.includes("suzuki")) return "suzuki";
  if (raw.includes("citroen")) return "citroen";
  if (raw.includes("vinfast")) return "vinfast";
  if (raw.includes("bmw")) return "bmw";
  if (raw.includes("mercedes")) return "mercedes";
  if (raw.includes("volvo")) return "volvo";
  if (raw.includes("audi")) return "audi";
  if (raw.includes("porsche")) return "porsche";
  if (raw.includes("mini")) return "mini";
  if (raw.includes("tesla")) return "tesla";
  return "default";
}

const BRAND_SPECS: Record<string, BrandMeta> = {
  tata: {
    short: "Tata.ev",
    ring: "border-sky-400/60",
    bg: "bg-[#0a2346]",
    text: "text-sky-200",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <ellipse cx="16" cy="16" rx="13.5" ry="9.5" stroke="#38bdf8" strokeWidth="2.1" />
        <path
          d="M7.5 13.5C11 11.4 21 11.4 24.5 13.5"
          stroke="#e0f2fe"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M16 12.2V22.5" stroke="#e0f2fe" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    ),
  },
  mahindra: {
    short: "Mahindra",
    ring: "border-rose-400/60",
    bg: "bg-[#2a0b12]",
    text: "text-rose-200",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M5 22L10.5 9.5L16 16L21.5 9.5L27 22L22.5 22L20.5 15.8L16 21.5L11.5 15.8L9.5 22H5Z"
          fill="#f8fafc"
          stroke="#fb7185"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  mg: {
    short: "MG",
    ring: "border-red-400/60",
    bg: "bg-[#2e0c10]",
    text: "text-red-200",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <polygon
          points="11,3 21,3 29,11 29,21 21,29 11,29 3,21 3,11"
          stroke="#ef4444"
          strokeWidth="2.2"
          fill="#450a0a"
        />
        <path
          d="M7.5 20V12L11 16.5L14.5 12V20"
          stroke="#ffffff"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M24 13.2C23 12 21.2 12 19.6 12.8C17.8 13.8 17.5 16.5 18.6 18.5C19.6 20 22 20.3 23.8 19.2V16.6H21.2"
          stroke="#ffffff"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  hyundai: {
    short: "Hyundai",
    ring: "border-sky-300/60",
    bg: "bg-[#0c1b36]",
    text: "text-sky-100",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <ellipse cx="16" cy="16" rx="13" ry="8.5" stroke="#e2e8f0" strokeWidth="2" />
        <path
          d="M11.5 21L13.6 11M18.4 21L20.5 11M11.8 16.8C14.8 14.4 17.2 17.6 20.2 15.2"
          stroke="#f8fafc"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  kia: {
    short: "Kia",
    ring: "border-zinc-300/50",
    bg: "bg-[#151923]",
    text: "text-zinc-100",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M5 20.5V11.5M5 16L10.5 11.5M7 14.5L11.5 20.5M14.5 20.5V11.5M18 20.5L22.5 11.5L27 20.5"
          stroke="#ffffff"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  byd: {
    short: "BYD",
    ring: "border-rose-400/60",
    bg: "bg-[#310a15]",
    text: "text-rose-200",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <ellipse cx="16" cy="16" rx="13.5" ry="9" stroke="#fb7185" strokeWidth="2" />
        <text
          x="16"
          y="19"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="8.5"
          fontWeight="800"
          fontFamily="system-ui, sans-serif"
          letterSpacing="0.5"
        >
          BYD
        </text>
      </svg>
    ),
  },
  suzuki: {
    short: "Suzuki",
    ring: "border-blue-400/60",
    bg: "bg-[#0d1c3d]",
    text: "text-blue-200",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M16 4L24.5 11L12.5 16.5L24.5 21L16 28L7.5 21L19.5 15.5L7.5 11L16 4Z"
          fill="#ef4444"
          stroke="#93c5fd"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  citroen: {
    short: "Citroen",
    ring: "border-orange-400/60",
    bg: "bg-[#291409]",
    text: "text-orange-200",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <ellipse cx="16" cy="16" rx="11" ry="13" stroke="#fb923c" strokeWidth="1.8" />
        <path
          d="M10.5 15.5L16 9.5L21.5 15.5M10.5 21.5L16 15.5L21.5 21.5"
          stroke="#ffffff"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  vinfast: {
    short: "VinFast",
    ring: "border-cyan-400/60",
    bg: "bg-[#0a2233]",
    text: "text-cyan-200",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M6.5 9.5L16 24.5L25.5 9.5M11 9.5L16 17.5L21 9.5"
          stroke="#22d3ee"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  bmw: {
    short: "BMW",
    ring: "border-sky-400/70",
    bg: "bg-[#0a1324]",
    text: "text-sky-200",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="16" cy="16" r="13" stroke="#e2e8f0" strokeWidth="2.2" fill="#090e1a" />
        <path d="M16 6.5A9.5 9.5 0 0 0 6.5 16H16V6.5Z" fill="#0284c7" />
        <path d="M16 16H25.5A9.5 9.5 0 0 1 16 25.5V16Z" fill="#0284c7" />
        <path d="M16 6.5V16H25.5A9.5 9.5 0 0 0 16 6.5Z" fill="#f8fafc" />
        <path d="M6.5 16A9.5 9.5 0 0 0 16 25.5V16H6.5Z" fill="#f8fafc" />
      </svg>
    ),
  },
  mercedes: {
    short: "Mercedes",
    ring: "border-zinc-300/65",
    bg: "bg-[#111622]",
    text: "text-zinc-100",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="16" cy="16" r="12.5" stroke="#e2e8f0" strokeWidth="2" />
        <path
          d="M16 4V16M16 16L6 22.5M16 16L26 22.5"
          stroke="#ffffff"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  volvo: {
    short: "Volvo",
    ring: "border-sky-300/60",
    bg: "bg-[#0c1c35]",
    text: "text-sky-200",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="14.5" cy="17.5" r="8.5" stroke="#e2e8f0" strokeWidth="2.1" />
        <path d="M20.5 11.5L26.5 5.5M21.5 5.5H26.5V10.5" stroke="#38bdf8" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  audi: {
    short: "Audi",
    ring: "border-zinc-300/60",
    bg: "bg-[#121620]",
    text: "text-zinc-100",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 36 24" fill="none" aria-hidden="true">
        <circle cx="8" cy="12" r="4.8" stroke="#f8fafc" strokeWidth="1.8" />
        <circle cx="14.5" cy="12" r="4.8" stroke="#f8fafc" strokeWidth="1.8" />
        <circle cx="21" cy="12" r="4.8" stroke="#f8fafc" strokeWidth="1.8" />
        <circle cx="27.5" cy="12" r="4.8" stroke="#f8fafc" strokeWidth="1.8" />
      </svg>
    ),
  },
  porsche: {
    short: "Porsche",
    ring: "border-amber-400/65",
    bg: "bg-[#2b1a07]",
    text: "text-amber-200",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M7 6H25V17.5C25 23 16 27 16 27C16 27 7 23 7 17.5V6Z"
          stroke="#fbbf24"
          strokeWidth="2"
          fill="#1c1205"
        />
        <path d="M7 14H25M16 6V26" stroke="#ef4444" strokeWidth="1.6" />
      </svg>
    ),
  },
  mini: {
    short: "MINI",
    ring: "border-zinc-300/60",
    bg: "bg-[#141923]",
    text: "text-zinc-100",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M3 13H10M4 16H10M5 19H10M22 13H29M22 16H28M22 19H27" stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="16" cy="16" r="6" stroke="#ffffff" strokeWidth="2" />
      </svg>
    ),
  },
  tesla: {
    short: "Tesla",
    ring: "border-rose-500/65",
    bg: "bg-[#2c0910]",
    text: "text-rose-200",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path
          d="M6.5 9.5C11.5 7.4 20.5 7.4 25.5 9.5L23.5 11.5C20.5 10.4 17.5 10.4 16 11.2C14.5 10.4 11.5 10.4 8.5 11.5L6.5 9.5Z"
          fill="#ef4444"
        />
        <path d="M16 11.5L14 25.5H18L16 11.5Z" fill="#ef4444" />
      </svg>
    ),
  },
  default: {
    short: "EV Drive",
    ring: "border-emerald-400/55",
    bg: "bg-[#0a221c]",
    text: "text-emerald-200",
    renderSvg: (s) => (
      <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="16" cy="16" r="12.5" stroke="#34d399" strokeWidth="1.9" />
        <polygon points="17 7 10 17 16 17 15 25 22 15 16 15 17 7" fill="#34d399" />
      </svg>
    ),
  },
};

export function EvBrandLogo({ brand, size = 20, showLabel = true }: Props) {
  const key = resolveBrandKey(brand);
  const spec = BRAND_SPECS[key] ?? BRAND_SPECS.default;

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-0.5 ${spec.ring} ${spec.bg} shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]`}
      title={brand || spec.short}
    >
      <span className="flex items-center justify-center">{spec.renderSvg(size)}</span>
      {showLabel && (
        <span className={`text-[10px] font-bold tracking-tight ${spec.text}`}>
          {spec.short}
        </span>
      )}
    </span>
  );
}
