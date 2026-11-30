# ASTRA Companion (Supabase + Bridge API + Expo Android App)

Cross-platform Android companion and chat-history sync stack for the **ASTRA** desktop pet (`PersonalVPet`).

## Repository Structure
- `supabase/migrations/` — Phase 1 Postgres schema (`conversations`, `messages`), owner-scoped Row Level Security (RLS), `updated_at` triggers, soft-delete columns (`deleted_at`), and Supabase Realtime publication.
- `bridge/` — Phase 2 Fastify Bridge API (`/health`, `/ingest`, `/chat`) with Supabase Bearer JWT verification and Google Gemini integration.
- `mobile/` — Phase 3 React Native (Expo) Android companion app (Email + Password Auth, Conversation List, Chat View, Settings, Realtime subscriptions, soft deletes, client-generated UUIDs).

## Quick Start

### 1. Supabase (Phase 1)
Applied to Supabase project **ASTRA AI** (`gxdmsepbyidaakrmrhrw`). To push manually via CLI:
```powershell
.\push-supabase.bat
```

### 2. Bridge API (Phase 2)
Copy `bridge/.env.example` to `bridge/.env` and fill in `GEMINI_API_KEY`:
```powershell
cd bridge
npm install
npm test
npm run dev
```

### 3. Android App (Phase 3)
Copy `mobile/.env.example` to `mobile/.env` (uses only public Supabase keys, never `service_role`):
```powershell
cd mobile
npm install
npx expo start --android
```
