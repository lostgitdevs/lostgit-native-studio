import { ECOMMERCE_SCREENS } from "@/stores/experienceStore";
import type { Platform } from "@/types";

export interface ScreenRenderParams {
  platform: Platform;
  screenIndex: number;
  mode: "dark" | "light";
  title: string;
  accent: string;
  radius: number;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function renderAppScreenToCanvas(
  canvas: HTMLCanvasElement,
  params: ScreenRenderParams,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;
  const scale = W / 360;
  ctx.save();
  ctx.scale(scale, scale);

  const isIos = params.platform === "ios";
  const dark = params.mode === "dark";
  const bg = dark ? "#0D0D11" : "#FAFAFC";
  const surface = dark ? "#18181E" : "#FFFFFF";
  const border = dark ? "#2A2A34" : "#E4E4EA";
  const fg = dark ? "#FAFAFA" : "#111114";
  const muted = dark ? "#9A9AA6" : "#6B6B76";
  const accent = params.accent;
  const btnRadius = params.radius;
  const screenName = ECOMMERCE_SCREENS[params.screenIndex] ?? "Home";

  // Background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 360, 720);

  // Status bar
  ctx.fillStyle = fg;
  ctx.font = "600 12px Inter, system-ui, sans-serif";
  ctx.fillText("9:41", 22, 24);
  if (isIos) {
    // Dynamic island pill
    ctx.fillStyle = "#000000";
    roundRect(ctx, 132, 10, 96, 22, 11);
    ctx.fill();
  } else {
    // Punch-hole cutout
    ctx.fillStyle = "#000000";
    ctx.beginPath();
    ctx.arc(180, 20, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Signal / battery indicators
  ctx.fillStyle = muted;
  ctx.font = "500 11px monospace";
  ctx.fillText("5G  88%", 286, 24);

  // Header bar (Material 3 vs iOS)
  if (params.screenIndex !== 0) {
    ctx.fillStyle = surface;
    ctx.fillRect(0, 40, 360, 52);
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 92);
    ctx.lineTo(360, 92);
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.font = "700 16px Inter, system-ui, sans-serif";
    if (isIos) {
      ctx.textAlign = "center";
      ctx.fillText(screenName === "Home" ? params.title : screenName, 180, 72);
      ctx.textAlign = "left";
    } else {
      ctx.fillText("☰  " + (screenName === "Home" ? params.title : screenName), 20, 72);
    }
  }

  // Screen Body by index (0..9)
  const cardRadius = isIos ? 18 : 14;
  const drawButton = (x: number, y: number, w: number, h: number, label: string, filled = true) => {
    ctx.fillStyle = filled ? accent : surface;
    roundRect(ctx, x, y, w, h, btnRadius);
    ctx.fill();
    if (!filled) {
      ctx.strokeStyle = border;
      ctx.stroke();
    }
    ctx.fillStyle = filled ? "#FFFFFF" : fg;
    ctx.font = "600 14px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, x + w / 2, y + h / 2 + 5);
    ctx.textAlign = "left";
  };

  if (params.screenIndex === 0) {
    // Splash
    ctx.fillStyle = accent;
    roundRect(ctx, 136, 230, 88, 88, isIos ? 24 : 20);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 28px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LG", 180, 284);
    ctx.fillStyle = fg;
    ctx.font = "700 24px Inter, system-ui, sans-serif";
    ctx.fillText(params.title, 180, 355);
    ctx.fillStyle = muted;
    ctx.font = "400 13px Inter, system-ui, sans-serif";
    ctx.fillText(isIos ? "Built for SwiftUI" : "Built for Jetpack Compose", 180, 380);
    ctx.textAlign = "left";
  } else if (params.screenIndex === 1) {
    // Authentication
    ctx.fillStyle = fg;
    ctx.font = "700 24px Inter, system-ui, sans-serif";
    ctx.fillText("Welcome back", 24, 140);
    ctx.fillStyle = muted;
    ctx.font = "400 13px Inter, system-ui, sans-serif";
    ctx.fillText("Sign in to your account", 24, 164);

    [195, 260].forEach((y, i) => {
      ctx.fillStyle = surface;
      roundRect(ctx, 24, y, 312, 50, isIos ? 12 : 8);
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.stroke();
      ctx.fillStyle = muted;
      ctx.font = "400 13px Inter, system-ui, sans-serif";
      ctx.fillText(i === 0 ? "riya@example.com" : "••••••••••••", 38, y + 30);
    });

    drawButton(24, 336, 312, 48, "Sign in", true);
    drawButton(24, 400, 312, 48, isIos ? "Continue with Apple" : "Continue with Google", false);
  } else if (params.screenIndex === 2 || params.screenIndex === 3) {
    // Home or Product Listing
    ctx.fillStyle = surface;
    roundRect(ctx, 20, 110, 320, 40, isIos ? 12 : 20);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.stroke();
    ctx.fillStyle = muted;
    ctx.font = "400 13px Inter, system-ui, sans-serif";
    ctx.fillText("Search products...", 36, 135);

    if (params.screenIndex === 2) {
      // Promo Hero Card
      ctx.fillStyle = accent;
      roundRect(ctx, 20, 166, 320, 144, cardRadius);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 20px Inter, system-ui, sans-serif";
      ctx.fillText("Winter Collection", 36, 204);
      ctx.font = "400 13px Inter, system-ui, sans-serif";
      ctx.fillText("New arrivals · Free express shipping", 36, 228);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      roundRect(ctx, 36, 250, 112, 36, btnRadius);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "600 12px Inter, system-ui, sans-serif";
      ctx.fillText("Shop now →", 54, 273);
    }

    const startY = params.screenIndex === 2 ? 330 : 170;
    const products = [
      { name: "Wool Overshirt", price: "$128" },
      { name: "Merino Beanie", price: "$38" },
      { name: "Canvas Tote", price: "$54" },
      { name: "Leather Cardholder", price: "$46" },
    ];
    products.slice(0, params.screenIndex === 2 ? 2 : 4).forEach((p, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const px = 20 + col * 166;
      const py = startY + row * 195;
      ctx.fillStyle = surface;
      roundRect(ctx, px, py, 154, 180, cardRadius);
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.stroke();

      ctx.fillStyle = dark ? "#24242E" : "#EFEFF5";
      roundRect(ctx, px + 10, py + 10, 134, 102, 10);
      ctx.fill();

      ctx.fillStyle = fg;
      ctx.font = "600 13px Inter, system-ui, sans-serif";
      ctx.fillText(p.name, px + 12, py + 136);
      ctx.fillStyle = accent;
      ctx.font = "700 13px monospace";
      ctx.fillText(p.price, px + 12, py + 158);
    });
  } else if (params.screenIndex === 4) {
    // Product Details
    ctx.fillStyle = dark ? "#22222D" : "#ECECF3";
    roundRect(ctx, 20, 110, 320, 230, cardRadius);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.font = "700 22px Inter, system-ui, sans-serif";
    ctx.fillText("Wool Overshirt", 24, 376);
    ctx.fillStyle = accent;
    ctx.font = "700 18px monospace";
    ctx.fillText("$128.00", 24, 404);
    ctx.fillStyle = muted;
    ctx.font = "400 13px Inter, system-ui, sans-serif";
    ctx.fillText("Heavyweight Italian brushed wool with", 24, 434);
    ctx.fillText("corozo buttons and relaxed tailoring.", 24, 454);
    drawButton(24, 548, 312, 50, "Add to bag", true);
  } else if (params.screenIndex === 5 || params.screenIndex === 6) {
    // Shopping Cart or Checkout
    const rows = [
      { name: "Wool Overshirt · M", price: "$128" },
      { name: "Merino Beanie · Charcoal", price: "$38" },
    ];
    rows.forEach((r, i) => {
      const y = 114 + i * 86;
      ctx.fillStyle = surface;
      roundRect(ctx, 20, y, 320, 74, cardRadius);
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.font = "600 14px Inter, system-ui, sans-serif";
      ctx.fillText(r.name, 36, y + 32);
      ctx.fillStyle = muted;
      ctx.font = "500 13px monospace";
      ctx.fillText(r.price, 36, y + 54);
    });

    ctx.fillStyle = surface;
    roundRect(ctx, 20, 310, 320, 120, cardRadius);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.stroke();
    ctx.fillStyle = muted;
    ctx.font = "400 13px Inter, system-ui, sans-serif";
    ctx.fillText("Subtotal", 36, 344);
    ctx.fillText("Shipping", 36, 372);
    ctx.fillStyle = fg;
    ctx.font = "700 15px Inter, system-ui, sans-serif";
    ctx.fillText("Total: $166.00", 36, 408);

    const cta = params.screenIndex === 5 ? "Proceed to checkout" : isIos ? "Pay with Apple Pay" : "Pay with Google Pay";
    drawButton(20, 546, 320, 52, cta, true);
  } else if (params.screenIndex === 7) {
    // Order Confirmation
    ctx.fillStyle = "#22C55E";
    ctx.beginPath();
    ctx.arc(180, 230, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 32px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✓", 180, 242);
    ctx.fillStyle = fg;
    ctx.font = "700 22px Inter, system-ui, sans-serif";
    ctx.fillText("Order confirmed", 180, 304);
    ctx.fillStyle = muted;
    ctx.font = "400 13px monospace";
    ctx.fillText("#LG-2026-8412 · Arriving Friday", 180, 330);
    ctx.textAlign = "left";
    drawButton(24, 546, 312, 50, "Track order", true);
  } else {
    // Profile (8) or Settings (9)
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(64, 152, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.font = "700 18px Inter, system-ui, sans-serif";
    ctx.fillText("Riya Kapoor", 108, 148);
    ctx.fillStyle = muted;
    ctx.font = "400 13px Inter, system-ui, sans-serif";
    ctx.fillText("riya@example.com", 108, 168);

    const rows =
      params.screenIndex === 8
        ? ["Saved addresses", "Payment methods", "Order history", "Support"]
        : ["Push notifications", "Biometric sign-in", "Dark appearance", "Privacy"];
    rows.forEach((label, i) => {
      const y = 210 + i * 62;
      ctx.fillStyle = surface;
      roundRect(ctx, 20, y, 320, 52, cardRadius);
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.font = "500 13px Inter, system-ui, sans-serif";
      ctx.fillText(label, 36, y + 31);
      if (params.screenIndex === 9 && i < 3) {
        ctx.fillStyle = accent;
        roundRect(ctx, 284, y + 14, 42, 24, 12);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(314, y + 26, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  // Bottom Navigation / Tab Bar
  if (params.screenIndex !== 0) {
    ctx.fillStyle = surface;
    ctx.fillRect(0, 646, 360, 74);
    ctx.strokeStyle = border;
    ctx.beginPath();
    ctx.moveTo(0, 646);
    ctx.lineTo(360, 646);
    ctx.stroke();

    const tabs = ["Home", "Shop", "Bag", "Profile"];
    tabs.forEach((t, i) => {
      const tx = 45 + i * 90;
      const active =
        (i === 0 && params.screenIndex === 2) ||
        (i === 1 && (params.screenIndex === 3 || params.screenIndex === 4)) ||
        (i === 2 && (params.screenIndex === 5 || params.screenIndex === 6)) ||
        (i === 3 && (params.screenIndex === 8 || params.screenIndex === 9));

      if (!isIos && active) {
        ctx.fillStyle = accent + "28";
        roundRect(ctx, tx - 22, 654, 44, 24, 12);
        ctx.fill();
      }

      ctx.fillStyle = active ? accent : muted;
      ctx.font = "600 11px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(t, tx, 694);
    });
    ctx.textAlign = "left";

    if (isIos) {
      ctx.fillStyle = muted;
      roundRect(ctx, 118, 706, 124, 4, 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
