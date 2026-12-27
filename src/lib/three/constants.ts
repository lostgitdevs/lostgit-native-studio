export const DEVICE_DIMENSIONS = {
  android: {
    width: 0.78,
    height: 1.66,
    depth: 0.082,
    cornerRadius: 0.085,
    bezel: 0.032,
    screenWidth: 0.716,
    screenHeight: 1.596,
    screenCorner: 0.055,
  },
  ios: {
    width: 0.76,
    height: 1.62,
    depth: 0.078,
    cornerRadius: 0.11,
    bezel: 0.03,
    screenWidth: 0.7,
    screenHeight: 1.56,
    screenCorner: 0.08,
  },
} as const;

export const SCREEN_TEX_SIZE = {
  ultra: { w: 720, h: 1440 },
  high: { w: 540, h: 1080 },
  medium: { w: 420, h: 840 },
  low: { w: 360, h: 720 },
} as const;
