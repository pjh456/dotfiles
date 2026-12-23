import * as THREE from "three";
import {
  BOARD_COLUMNS,
  BOARD_ROWS,
  KEYBOARD_DECOR,
  type KeyDef,
} from "../../model/layout";
import {
  CASE_BODY_HEIGHT,
  CASE_DECK_BOTTOM,
  CASE_DECK_HEIGHT,
  PLATE_TOP,
} from "./constants";
import { roundedSlabGeometry } from "./slab";

export interface BoardCaseGeometrySet {
  body: THREE.BufferGeometry;
  deck: THREE.BufferGeometry;
  plate: THREE.BufferGeometry;
  centerZ: number;
  width: number;
  depth: number;
}

let boardCaseCache: BoardCaseGeometrySet | null = null;

export function boardCaseGeometries(): BoardCaseGeometrySet {
  if (boardCaseCache) return boardCaseCache;
  const c = KEYBOARD_DECOR.case;
  const width = BOARD_COLUMNS + c.marginLeft + c.marginRight;
  const depth = BOARD_ROWS + c.marginBack + c.marginFront;
  const centerZ = (c.marginFront - c.marginBack) / 2;
  const deckInset = 0.05;
  const holeWidth = BOARD_COLUMNS + 2 * c.keyAreaPadding;
  const holeDepth = BOARD_ROWS + 2 * c.keyAreaPadding;

  const body = roundedSlabGeometry(width, depth, CASE_BODY_HEIGHT, {
    bevel: 0.1,
    radius: c.cornerRadius,
    bevelSegments: 3,
    curveSegments: 8,
  });
  const deck = roundedSlabGeometry(
    width - 2 * deckInset,
    depth - 2 * deckInset,
    CASE_DECK_HEIGHT,
    {
      bevel: 0.04,
      radius: c.cornerRadius - deckInset,
      bevelSegments: 2,
      curveSegments: 8,
      hole: {
        width: holeWidth,
        depth: holeDepth,
        radius: 0.12,
      },
    },
  );
  deck.translate(0, CASE_DECK_BOTTOM, 0);
  const plate = roundedSlabGeometry(holeWidth + 0.1, holeDepth + 0.1, 0.09, {
    bevel: 0.015,
    radius: 0.08,
    bevelSegments: 1,
    curveSegments: 4,
  });
  plate.translate(0, PLATE_TOP - 0.09, 0);

  body.translate(0, 0, centerZ);
  deck.translate(0, 0, centerZ);
  plate.translate(0, 0, centerZ);

  boardCaseCache = { body, deck, plate, centerZ, width, depth };
  return boardCaseCache;
}

export function boardKeyLocalCenter(key: KeyDef): { x: number; z: number } {
  return {
    x: key.x + key.width / 2 - BOARD_COLUMNS / 2,
    z: key.row + 0.5 - BOARD_ROWS / 2,
  };
}
