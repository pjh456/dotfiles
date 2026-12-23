import {
  BOARD_COLUMNS,
  BOARD_ROWS,
  KEYBOARD_DECOR,
  KEY_GAP,
  type KeyDef,
} from "../model/layout";
import { resolveKeyIds } from "../model/tokens";

/** Top-down keycap rectangle in key-grid units (origin = key grid top-left). */
export interface FlatKeyRect {
  x: number;
  y: number;
  width: number;
  depth: number;
}

export function flatKeyRect(key: KeyDef): FlatKeyRect {
  const width = key.width - KEY_GAP;
  const depth = 1 - KEY_GAP;
  return {
    x: key.x + (key.width - width) / 2,
    y: key.row + (1 - depth) / 2,
    width,
    depth,
  };
}

export const FLAT_VIEW_PADDING = 1;

export interface FlatBoardMetrics {
  caseRect: { x: number; y: number; width: number; depth: number };
  keyField: { x: number; y: number; width: number; depth: number };
  viewBox: { x: number; y: number; width: number; depth: number };
}

/** Case, recessed key-field and viewBox bounds derived from the shared layout. */
export function flatBoardMetrics(): FlatBoardMetrics {
  const c = KEYBOARD_DECOR.case;
  const padding = c.keyAreaPadding;
  const viewBox = {
    x: -c.marginLeft - FLAT_VIEW_PADDING,
    y: -c.marginBack - FLAT_VIEW_PADDING,
    width:
      BOARD_COLUMNS + c.marginLeft + c.marginRight + 2 * FLAT_VIEW_PADDING,
    depth: BOARD_ROWS + c.marginBack + c.marginFront + 2 * FLAT_VIEW_PADDING,
  };
  return {
    caseRect: {
      x: -c.marginLeft,
      y: -c.marginBack,
      width: BOARD_COLUMNS + c.marginLeft + c.marginRight,
      depth: BOARD_ROWS + c.marginBack + c.marginFront,
    },
    keyField: {
      x: -padding,
      y: -padding,
      width: BOARD_COLUMNS + 2 * padding,
      depth: BOARD_ROWS + 2 * padding,
    },
    viewBox,
  };
}

/**
 * Resolve a set of tokens or physical key ids into visual key ids. Hidden
 * tokens such as media keys resolve to nothing because they have no keycap.
 */
export function resolveKeyIdSet(
  targets: ReadonlySet<string> | undefined,
): ReadonlySet<string> {
  const ids = new Set<string>();
  if (!targets) return ids;
  for (const target of targets) {
    for (const keyId of resolveKeyIds(target)) ids.add(keyId);
  }
  return ids;
}
