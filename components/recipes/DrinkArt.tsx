import { useId } from "react";
import type { DrinkLayer, Vessel } from "@/lib/recipes/drink";

/* Màu ở đây là màu của món nước (hình minh họa), không phải màu giao diện nên không theo bảng màu POS. */

const SHAPES = {
  glass: { path: "M44 46H156L143 208Q141 220 129 220H71Q59 220 57 208Z", top: 66, bottom: 220 },
  jar: { path: "M50 78Q50 62 66 62H134Q150 62 150 78V204Q150 220 134 220H66Q50 220 50 204Z", top: 84, bottom: 220 },
  foam: { path: "M36 118H164L154 204Q152 220 136 220H64Q48 220 46 204Z", top: 118, bottom: 220 },
} as const;

/** Ly nước minh họa. `active`: nguyên liệu đang rê chuột, các lớp khác mờ đi. */
export function DrinkArt({
  vessel,
  layers,
  garnish,
  active,
  className,
}: {
  vessel: Vessel;
  layers: DrinkLayer[];
  garnish?: string | null;
  active?: number | null;
  className?: string;
}) {
  const id = useId();
  const main = layers[0]?.color ?? "#cfe6e6";

  if (vessel === "jelly") {
    return (
      <svg viewBox="0 0 200 240" className={className} aria-hidden="true">
        <ellipse cx="100" cy="221" rx="82" ry="6" fill="#0d3b42" opacity=".1" />
        {[
          [22, 148, 0],
          [104, 146, 4],
          [62, 78, -7],
        ].map(([x, y, turn]) => (
          <g key={x} transform={`rotate(${turn} ${x + 36} ${y + 36})`}>
            <rect x={x} y={y} width="74" height="72" rx="15" fill={main} opacity=".82" />
            <rect x={x + 7} y={y + 7} width="60" height="20" rx="9" fill="#fff" opacity=".42" />
            <circle cx={x + 24} cy={y + 48} r="4" fill="#fff" opacity=".5" />
            <circle cx={x + 50} cy={y + 41} r="2.5" fill="#fff" opacity=".5" />
          </g>
        ))}
      </svg>
    );
  }

  const shape = SHAPES[vessel];
  const height = shape.bottom - shape.top;
  const bands = layers.map((layer, index) => {
    const below = layers.slice(0, index).reduce((sum, item) => sum + item.share, 0);
    return { ...layer, y: shape.bottom - (below + layer.share) * height, h: layer.share * height };
  });
  // Lớp trên loang xuống lớp dưới một đoạn ngắn như nước thật
  const blend = 14;

  return (
    <svg viewBox="0 0 200 240" className={className} aria-hidden="true">
      <defs>
        <clipPath id={`${id}-cup`}>
          <path d={shape.path} />
        </clipPath>
        {bands.map((band, index) => (
          <linearGradient key={index} id={`${id}-${index}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={band.color} />
            <stop offset={band.h / (band.h + blend)} stopColor={band.color} />
            <stop offset="1" stopColor={band.color} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      <ellipse cx="100" cy="221" rx="58" ry="6" fill="#0d3b42" opacity=".12" />
      {vessel === "jar" && <path d="M150 104H164Q180 104 180 120V160Q180 176 164 176H150" fill="none" stroke="#b9d3d6" strokeWidth="9" />}
      {vessel === "glass" && <path d="M112 200 134 14" stroke="#00818f" strokeWidth="8" strokeLinecap="round" />}
      <path d={shape.path} fill="#fff" opacity=".7" />
      <g clipPath={`url(#${id}-cup)`}>
        {bands.map((band, index) => (
          <rect
            key={index}
            x="20"
            y={band.y}
            width="160"
            height={band.h + (index ? blend : 0)}
            fill={index ? `url(#${id}-${index})` : band.color}
            opacity={active != null && band.source !== active ? 0.22 : 1}
            style={{ transition: "opacity .18s ease" }}
          />
        ))}
        {vessel === "glass" &&
          [
            [60, 72, -12],
            [94, 80, 14],
            [120, 68, -6],
            [78, 108, 24],
          ].map(([x, y, turn]) => (
            <rect key={x} x={x} y={y} width="28" height="28" rx="6" fill="#fff" opacity=".4" stroke="#fff" strokeWidth="1.5" transform={`rotate(${turn} ${x + 14} ${y + 14})`} />
          ))}
        <path d={`M${vessel === "glass" ? 58 : 60} ${shape.top + 6}L${vessel === "glass" ? 68 : 60} 204`} stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".45" />
      </g>
      <path d={shape.path} fill="none" stroke="#b9d3d6" strokeWidth="3" />
      {vessel === "jar" && <rect x="58" y="44" width="84" height="20" rx="7" fill="#1a5f6a" />}
      {vessel === "foam" && (
        <path d="M34 122Q28 96 56 94Q58 70 84 76Q94 52 116 68Q142 62 144 90Q174 94 166 122Z" fill="#fffdf7" stroke="#e8dfc9" strokeWidth="3" strokeLinejoin="round" />
      )}
      {vessel === "glass" && garnish && (
        <g transform="translate(48 46)">
          <circle r="21" fill={garnish} />
          <circle r="17" fill="#fffbea" />
          <circle r="14.5" fill={garnish} opacity=".8" />
          {[0, 60, 120].map((turn) => (
            <path key={turn} d="M-15 0H15" stroke="#fffbea" strokeWidth="2.4" transform={`rotate(${turn})`} />
          ))}
        </g>
      )}
    </svg>
  );
}
