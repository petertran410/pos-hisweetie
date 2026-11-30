"use client";

import dynamic from "next/dynamic";

/** TrackAsiaMap chỉ chạy phía client (TrackAsia GL đụng `window` / WebGL) → nạp động, không SSR. */
export const TrackingMap = dynamic(
  () => import("./TrackAsiaMap").then((m) => m.TrackAsiaMap),
  {
    ssr: false,
    loading: () => <div className="dt-sk h-full w-full" />,
  },
);
export type {
  LatLng,
  MapLine,
  MapStop,
  MapVehicle,
  TrackAsiaMapProps,
} from "./TrackAsiaMap";
