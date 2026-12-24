/**
 * Physical dimensions (1 unit = 10 cm) matching G2 Blu-ray SteelBook
 * and standard 120 mm optical Blu-ray disc specifications.
 */
export const CASE_WIDTH = 1.35
export const CASE_HEIGHT = 1.71
export const CASE_DEPTH = 0.164
export const CORNER_RADIUS = 0.064
export const CASE_BEVEL = 0.015

export const BACK_PLATE_THICKNESS = 0.026
export const BACK_RIM_HEIGHT = 0.078
export const BACK_TOTAL_DEPTH = BACK_PLATE_THICKNESS + BACK_RIM_HEIGHT

export const FRONT_PLATE_THICKNESS = 0.024
export const FRONT_RIM_HEIGHT = 0.036
export const FRONT_TOTAL_DEPTH = FRONT_PLATE_THICKNESS + FRONT_RIM_HEIGHT

export const RIM_WALL_WIDTH = 0.032

// Spine geometry
export const SPINE_THICKNESS = 0.020
export const SPINE_HEIGHT = CASE_HEIGHT - 0.014

// Opening kinematics (radians) — 172 deg realistic SteelBook opening
export const MAX_OPEN_ANGLE = (172 * Math.PI) / 180

// Standard 120 mm Blu-ray disc proportions
export const DISC_OUTER_RADIUS = 0.595
export const DISC_INNER_HOLE_RADIUS = 0.075
export const DISC_CLEAR_HUB_OUTER_RADIUS = 0.155
export const DISC_MIRROR_RING_OUTER_RADIUS = 0.180
export const DISC_ART_INNER_RADIUS = 0.180
export const DISC_ART_OUTER_RADIUS = 0.580
export const DISC_THICKNESS = 0.012

// Tray & Spindle Z positions relative to Back Shell center
export const BACK_Z_OUTER = -CASE_DEPTH / 2
export const BACK_Z_FLOOR = BACK_Z_OUTER + BACK_PLATE_THICKNESS
export const TRAY_WELL_Z = BACK_Z_FLOOR + 0.010
export const DISC_SEATED_Z = TRAY_WELL_Z + 0.015
export const DISC_HOVER_OFFSET_Z = 0.038

// Inspection stage offset when disc is removed from holder
export const DISC_INSPECT_POSITION = [0, 0.03, 0.72]
export const CASE_RECEDE_OFFSET = [0, 0.02, -0.68]

// Palette
export const PALETTE = {
  background: '#080808',
  text: '#F2F0E9',
  accent: '#B91C1C',
  steelBright: '#727A86',
  steelMid: '#565D68',
  steelDark: '#262A31',
  trayPlastic: '#1C1F26',
}
