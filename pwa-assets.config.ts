import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#E67E9D' } },
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#E67E9D' } },
  },
  images: ['public/icon.svg'],
});
