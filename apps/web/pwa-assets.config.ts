import { defineConfig, type Preset } from '@vite-pwa/assets-generator/config';

// Icons for the installed app, generated from the favicon (`npm run generate:icons -w @lume/web`).
// The PNGs are committed, so a normal build doesn't need the image toolchain.
const background = '#12100e';

const preset: Preset = {
  transparent: { sizes: [64, 192, 512], padding: 0, favicons: [[48, 'favicon.ico']] },
  maskable: { sizes: [512], padding: 0.3, resizeOptions: { background } },
  apple: { sizes: [180], padding: 0.2, resizeOptions: { background } },
};

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset,
  images: ['public/favicon.svg'],
});
