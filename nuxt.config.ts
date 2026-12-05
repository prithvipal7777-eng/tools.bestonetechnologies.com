export default defineNuxtConfig({
  compatibilityDate: '2025-06-01',
  devtools: { enabled: false },
  css: ['bootstrap/dist/css/bootstrap.min.css', '~/assets/css/main.css'],
  runtimeConfig: {
    public: {
      apiBase: process.env.NUXT_PUBLIC_API_BASE || '/api/v1',
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'https://tools.bestonetechnologies.com'
    }
  },
  vite: {
    server: {
      proxy: {
        '/api': {
          target: process.env.NUXT_API_PROXY || 'http://127.0.0.1:8000',
          changeOrigin: true
        }
      }
    }
  },
  app: {
    head: {
      titleTemplate: '%s | BestOne Developer Tools',
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#f5f7fb' },
        { name: 'description', content: 'Free, fast developer utilities that run privately in your browser.' }
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
      script: [
        {
          innerHTML: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-0GV53JG4ST');`
        },
        {
          src: 'https://www.googletagmanager.com/gtag/js?id=G-0GV53JG4ST',
          async: true
        },
        {
          src: 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1111585210271810',
          async: true,
          crossorigin: 'anonymous'
        }
      ]
    }
  },
  nitro: {
    prerender: {
      routes: [
        '/tools', '/json-formatter', '/json-validator', '/regex-tester', '/jwt-decoder', '/base64-encoder-decoder',
        '/url-encoder-decoder', '/sql-formatter', '/xml-formatter',
        '/unix-timestamp-converter', '/uuid-generator', '/password-generator',
        '/text-diff-checker', '/privacy', '/terms', '/about', '/contact', '/admin'
      ]
    }
  },
  typescript: { strict: true }
})
