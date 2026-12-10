import { ImageResponse } from "next/og";

export const size = {
  width: 64,
  height: 64,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #064e3b 0%, #070b0f 100%)",
          borderRadius: "16px",
          border: "3px solid #10b981",
        }}
      >
        <div
          style={{
            width: "34px",
            height: "34px",
            borderRadius: "9999px",
            background: "rgba(16, 185, 129, 0.25)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: "2px solid #34d399",
          }}
        >
          <div
            style={{
              width: "14px",
              height: "14px",
              borderRadius: "9999px",
              background: "#34d399",
            }}
          />
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
