// Fonts are bundled with the app (no request to a font CDN). Only the Latin subsets (latin and latin-ext, for
// every Portuguese accent) and the weights the UI uses; each @font-face uses `font-display: swap`.
// Fredoka 700: the brand and headings. Nunito Sans 400/700: body and controls. JetBrains Mono 400: code.
import '@fontsource/fredoka/latin-700.css';
import '@fontsource/fredoka/latin-ext-700.css';
import '@fontsource/nunito-sans/latin-400.css';
import '@fontsource/nunito-sans/latin-ext-400.css';
import '@fontsource/nunito-sans/latin-700.css';
import '@fontsource/nunito-sans/latin-ext-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-ext-400.css';
