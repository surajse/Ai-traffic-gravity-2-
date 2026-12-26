import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

export default defineConfig({
  site: 'https://aitrafficgravity.com',
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    starlight({
      title: 'AI Traffic Gravity Docs',
      description:
        'Open-source edge AI bot verification, referral attribution, and agentic policy control documentation.',
      social: {
        github: 'https://github.com/aitrafficgravity/ai-traffic-gravity',
      },
      customCss: ['./src/styles/global.css'],
      sidebar: [
        {
          label: 'Getting Started',
          items: [
            { label: 'Overview', link: '/docs/' },
            { label: 'SDK Quickstart', link: '/docs/sdks/quickstart/' },
          ],
        },
        {
          label: 'Reference',
          items: [
            { label: 'Bot Registry (15 Crawlers)', link: '/bots/' },
            { label: 'Policy & RSL Studio', link: 'https://app.aitrafficgravity.com' },
          ],
        },
      ],
    }),
  ],
});
