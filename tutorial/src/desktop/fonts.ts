import regularUrl from "../assets/fonts/JetBrainsMonoNerdFontMono-Regular.subset.woff2?url";
import boldUrl from "../assets/fonts/JetBrainsMonoNerdFontMono-Bold.subset.woff2?url";

export const fontFaceCss = `@font-face {
  font-family: "JetBrainsMono Nerd Font";
  src: url("${regularUrl}") format("woff2");
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "JetBrainsMono Nerd Font";
  src: url("${boldUrl}") format("woff2");
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}`;
