# YouTube AI Autopilot

A multi-agent workspace for managing authorized YouTube content workflows: source imports, AI-assisted Shorts and long-form production, SEO, scheduling, publishing, and analytics.

## Current foundation
- React + Vite dashboard
- Supabase project integration
- Separate agent/workflow architecture
- Safe-by-default publishing: new uploads should remain private drafts until explicitly approved
- Existing videos may only be reused when owned by you or properly licensed/authorized

## Run locally
1. Install Node.js 20+
2. Copy `.env.example` to `.env`
3. Add your Supabase URL and publishable key
4. Run `npm install` then `npm run dev`

## Important
Never commit OAuth client secrets, refresh tokens, service-role keys, or AI provider secrets. Store these in server-side environment variables / Supabase secrets. Video generation providers may have usage costs.

## Planned agents
Research, Script, Video Production, Thumbnail, SEO, Publishing, Analytics, coordinated by a Controller Agent.
