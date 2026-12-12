export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export const BACKDROP_TRANSITION = {
  duration: 0.16,
  ease: "easeOut" as const,
};

export const MODAL_TRANSITION = {
  duration: 0.18,
  ease: EASE_OUT_EXPO,
};

export const DRAWER_TRANSITION = {
  duration: 0.22,
  ease: EASE_OUT_EXPO,
};

export const POPOVER_TRANSITION = {
  duration: 0.15,
  ease: EASE_OUT_EXPO,
};

export const VIEW_TRANSITION = {
  duration: 0.16,
  ease: EASE_OUT_EXPO,
};

export const TOAST_TRANSITION = {
  duration: 0.2,
  ease: EASE_OUT_EXPO,
};

export const CARD_LAYOUT_TRANSITION = {
  duration: 0.2,
  ease: EASE_OUT_EXPO,
};
