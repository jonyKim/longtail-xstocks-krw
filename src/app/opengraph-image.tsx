import { ImageResponse } from "next/og";

export const alt = "Bamjang: US stocks after the bell, in won";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const mark = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><mask id="m"><rect width="64" height="64" fill="#fff"/><circle cx="34" cy="23" r="15" fill="#000"/></mask><circle cx="25" cy="33" r="18" fill="#ffd166" mask="url(#m)"/><rect x="50.25" y="25" width="1.5" height="28" rx=".75" fill="#ef4444"/><rect x="47.5" y="30" width="7" height="16" rx="1.5" fill="#ef4444"/></svg>',
)}`;

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          color: "#e8ecf6",
          background: "radial-gradient(circle at 80% 0%, #1c2a55 0%, #0b1020 60%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mark} width={84} height={84} alt="" />
          <div style={{ fontSize: 56, fontWeight: 800 }}>Bamjang</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05 }}>US stocks after the bell, in won.</div>
          <div style={{ fontSize: 30, color: "#8d98b5" }}>
            Tokenized US stocks on Solana, priced in KRW, with the best place to buy.
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "#8d98b5" }}>
          <div>Data by CoinGecko API · Quotes by Jupiter</div>
          <div style={{ color: "#ffd166" }}>longtail-xstocks-krw.vercel.app</div>
        </div>
      </div>
    ),
    size,
  );
}
