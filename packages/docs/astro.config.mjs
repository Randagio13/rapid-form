import react from '@astrojs/react';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightLlmsTxt from 'starlight-llms-txt';

// https://astro.build/config
export default defineConfig({
  site: 'https://randagio13.github.io',
  base: 'rapid-form',
  vite: {
    // The live demo imports rapid-form's source (@rapid-form): use one React.
    resolve: { dedupe: ['react', 'react-dom'] }
  },
  integrations: [
    react(),
    starlight({
      title: 'Rapid Form',
      customCss: ['./src/styles/custom.css'],
      // /llms.txt, /llms-full.txt and /llms-small.txt, built from these pages,
      // so AI assistants write rapid-form code from the current API.
      plugins: [
        starlightLlmsTxt({
          projectName: 'rapid-form',
          description:
            'rapid-form is a ~2 kB React hook (React 18+) that validates forms with the browser’s own HTML constraints, on uncontrolled inputs.',
          details: [
            '- Install `rapid-form`; import `useRapidForm` from it. Zod and Yup adapters: `zodResolver` from `rapid-form/resolvers/zod`, `yupResolver` from `rapid-form/resolvers/yup`.',
            '- `const { refValidation, values, errors, isValid, numberOfRequiredFields } = useRapidForm();` then `<form ref={(ref) => refValidation(ref, config)}>`.',
            '- Fields are plain uncontrolled inputs keyed by their `name` attribute; rules come from HTML attributes (`required`, `type`, `pattern`, `minlength`…). No `value`/`onChange` wiring.',
            '- `config`: `eventType` (`input` default, `blur`, `change`), `validations` (per field `{ validation({ value, formElements }) => boolean, message, eventType }`), `resolver`, `resetOnSubmit` (default `true`), `trackUnvalidatedFields`.',
            '- A failing rule blocks the submit and focuses the first invalid field; works with `onSubmit` and React 19 form actions.',
            '- It is not react-hook-form: there is no `register`, `handleSubmit` or `Controller`.'
          ].join('\n'),
          promote: ['getting-started/**', 'reference/api-reference'],
          demote: ['reference/migration-*'],
          exclude: ['reference/migration-*'],
          // The page source: the plugin can't render the React live demo.
          rawContent: true
        })
      ],
      favicon: '/favicon.svg',
      // The link preview on Slack, X, LinkedIn…: the same image as the repo's.
      head: [
        {
          tag: 'meta',
          attrs: {
            property: 'og:image',
            content:
              'https://randagio13.github.io/rapid-form/social-preview.png'
          }
        },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1280' } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '640' } },
        {
          tag: 'meta',
          attrs: {
            property: 'og:image:alt',
            content:
              'rapid-form: form validation for React, from the HTML you already write. ~2 kB, 0 dependencies, React 18+.'
          }
        }
      ],
      logo: {
        src: './src/assets/logo.svg',
        alt: 'Rapid Form'
      },
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/Randagio13/rapid-form'
        }
      ],
      sidebar: [
        { label: 'Why Rapid Form?', slug: 'why-rapid-form' },
        {
          label: 'Getting Started',
          items: [
            { label: 'Installation', slug: 'getting-started/installation' },
            { label: 'Quick Start', slug: 'getting-started/quick-start' }
          ]
        },
        {
          label: 'Guides',
          items: [
            { label: 'Customization', slug: 'guides/customization' },
            { label: 'Custom Validation', slug: 'guides/custom-validation' },
            { label: 'Schema Validation', slug: 'guides/schema-validation' },
            { label: 'Dynamic Fields', slug: 'guides/dynamic-fields' },
            { label: 'TypeScript', slug: 'guides/typescript' },
            { label: 'React 19 & Next.js', slug: 'guides/react-19-and-nextjs' },
            { label: 'Styling Errors', slug: 'guides/styling-errors' }
          ]
        },
        {
          label: 'Examples',
          items: [
            { label: 'Login Form', slug: 'examples/login-form' },
            { label: 'Registration Form', slug: 'examples/registration-form' },
            { label: 'Multi-Field Form', slug: 'examples/multi-field' }
          ]
        },
        {
          label: 'Reference',
          items: [
            { label: 'API Reference', slug: 'reference/api-reference' },
            { label: 'Validation Rules', slug: 'reference/validation-rules' },
            {
              label: 'Migration v2 → v3',
              slug: 'reference/migration-from-v2-to-v3'
            },
            {
              label: 'Migration v4 → v5',
              slug: 'reference/migration-from-v4-to-v5'
            },
            {
              label: 'Migration v5 → v6',
              slug: 'reference/migration-from-v5-to-v6'
            }
          ]
        }
      ]
    })
  ]
});
