# Running and deploying FarmTracer

Needs Node 20.19 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # type-checks, then writes dist/
```

The app talks to Supabase and has working defaults. To use another project, copy `.env.example`
to `.env.local` and change the two values. Only ever use the publishable key there.

## Vercel

Import the repository and press Deploy. `vercel.json` already sets the build command, the output
folder and the security headers. Environment variables are optional.

## GitHub Pages

1. Open **Settings > Pages** and set **Source** to **GitHub Actions**.
2. Push to `main`, or run the **Deploy to GitHub Pages** workflow from the Actions tab.

## After the first deploy

In Supabase, open **Authentication > URL Configuration** and add the live address to the redirect
URLs. Without it, password-reset emails link to the wrong place.

The camera scanner, location button and offline mode need HTTPS. Both hosts provide it.
