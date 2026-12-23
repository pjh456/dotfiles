import rawBundle from "../generated/desktop.json";
import type { DesktopBundle } from "./types";
import { validateDesktopBundle } from "./validate";

export const bundle: DesktopBundle = validateDesktopBundle(rawBundle);
