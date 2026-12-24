import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: 'Homeless Tweaks',
    description: 'Tweaks for Roblox for my benefit or something',
    permissions: ['storage'],
    host_permissions: ['https://*.roblox.com/*'],
    browser_specific_settings: {
      gecko: { 
        id: 'HomelessTweaks@BoiledSoup.tech', 
        data_collection_permissions: { required: ['none'] }
      }
    }
  },
});

