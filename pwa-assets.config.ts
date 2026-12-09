import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#8F1563' } },
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#8F1563' } },
  },
  images: ['public/icon.svg'],
});
