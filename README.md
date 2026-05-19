# Fitness Tracker POC

A single-user, local-only fitness activity tracker built with Next.js App Router, TypeScript, Tailwind, Prisma, Zod, and SQLite.

## Features

- Mobile-first dashboard, activity logging, history, and activity type management
- Flexible activity categories: `SPORT`, `LIFTING`, `ENDURANCE`, `CUSTOM`
- Manual optional calories field
- Lifting workout templates with exercises and planned sets
- Start a lifting session from a template, copy planned work into an editable log, enter actual reps/weight/failure/notes, and calculate whether target reps were hit

## Local Database

The app is configured to use:

```powershell
D:/fitness-tracker/data/fitness.db
```

The Prisma connection string lives in `.env`:

```env
DATABASE_URL="file:D:/fitness-tracker/data/fitness.db"
```

## Windows Setup

From this project folder:

```powershell
mkdir D:\fitness-tracker\data
npm install
npm run db:generate
npm run db:push
npm run dev
```

Open the app on the PC at:

```text
http://localhost:3000
```

## Local Phone Access Over Wi-Fi

1. Make sure the PC and phone are on the same Wi-Fi network.
2. Find the PC IPv4 address:

```powershell
ipconfig
```

Look for the `IPv4 Address` on the active Wi-Fi adapter, for example `192.168.1.25`.

3. Start Next.js bound to the network:

```powershell
npm run dev -- -H 0.0.0.0
```

4. On the phone, open:

```text
http://YOUR_PC_IPV4_ADDRESS:3000
```

Example:

```text
http://192.168.1.25:3000
```

If Windows Firewall prompts for Node.js access, allow it on private networks.

## Useful Commands

```powershell
npm run lint
npm run build
npm run db:studio
```

## POC Boundaries

This intentionally does not include PWA support, Docker, authentication, charts, or advanced analytics yet.
