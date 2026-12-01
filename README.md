# Nutri — AI-Powered Personalized Nutrition Platform

**Eat Smarter. Track Better. Live Healthier.**

Nutri is an AI-powered nutrition and fitness platform designed to make personalized nutrition easier and more accessible. It helps people understand their nutritional requirements, track daily food intake, monitor their progress, and work toward their health and fitness goals.

Whether someone wants to gain weight, lose weight, or build muscle, Nutri provides a personalized experience based on their body information, activity level, and individual goals.

Built for **Code for Change 2026 — HackathonForEveryone**.

## 🌐 Live Demo

**Website:** https://nutri-frontend-beta.vercel.app/

## ✨ Key Features

- **Personalized Dashboard:** View daily calorie targets, food intake, and remaining nutritional requirements.
- **Personalized Nutrition:** Get calorie and macronutrient targets based on individual information and fitness goals.
- **Food Diary:** Log daily meals and monitor nutritional intake.
- **AI Food Scanner:** Analyze food images and estimate nutritional information.
- **Meal Planner:** Organize meals according to nutritional goals.
- **Progress Tracking:** Monitor weight changes and track progress over time.
- **AI Nutrition Assistant:** Get AI-powered assistance with nutrition-related questions.
- **Multiple Fitness Goals:** Supports weight gain, weight loss, and muscle-building goals.
- **Authentication:** Secure user authentication through Supabase.

## 🛠️ Built With

| Technology | Purpose |
|---|---|
| Next.js 15 | Frontend framework |
| React | User interface |
| TypeScript | Type safety |
| Tailwind CSS v4 | Styling |
| Supabase Auth | Authentication |
| TanStack Query | API state management |
| Recharts | Data visualization |
| Cloudflare Workers | Backend API |
| Vercel | Frontend deployment |

## 🏗️ Architecture

Nutri uses a frontend-backend architecture.

- **Frontend:** Next.js 15 application responsible for the user interface, authentication flow, dashboard, and user interactions.
- **Backend:** Cloudflare Workers API handles backend operations.
- **Authentication:** Supabase manages user authentication.
- **AI Integration:** AI-related functionality is handled through the backend API rather than exposing sensitive API keys in the frontend.

No AI provider keys, USDA API keys, or Supabase service-role keys are stored in the frontend.

## 🚀 Getting Started

Follow these steps to run the frontend locally.

### Prerequisites

- Node.js
- npm
- A Supabase project
- A running Nutri backend API

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd YOUR_PROJECT_FOLDER
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file in the project root.

```env
NEXT_PUBLIC_API_BASE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_SITE_URL=
```

Fill in the values from your backend deployment and Supabase project.

### 4. Start the development server

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

## 🔐 Supabase Configuration

To enable authentication:

1. Open your Supabase project.
2. Navigate to Authentication → Providers.
3. Enable Email and Google authentication.
4. Configure your redirect URLs.
5. Add your local development URL and deployed Vercel domain.
6. Configure the authentication callback at `/auth/callback`.

Keep email confirmation enabled for account verification.

## 🧪 Testing and Build

Run the unit tests:

```bash
npm test
```

Check TypeScript:

```bash
npm run typecheck
```

Build the production application:

```bash
npm run build
```

## ☁️ Deployment

The frontend is deployed using Vercel.

To deploy your own instance:

1. Import the GitHub repository into Vercel.
2. Configure the required environment variables.
3. Deploy the application.
4. Configure your Cloudflare Worker CORS settings to allow your frontend origin.
5. Allow the required request headers: `Authorization`, `Content-Type`, and `X-Timezone`.

## 🕒 Time Zone Support

Nutri uses the user's local time zone for daily nutrition tracking.

- Dates are stored as local `YYYY-MM-DD` keys.
- The device time zone is used by default.
- Users can override the time zone in Settings.
- Daily tracking resets according to local midnight.
- Queries refresh when the local date changes.

For API details, see `docs/API_CONTRACT.md`.

## 🌱 Our Mission

We believe understanding nutrition should not be complicated or inaccessible.

Nutri aims to help people make more informed decisions about their daily food habits through personalized nutrition tracking and AI-powered assistance.

Our goal is to make healthier choices easier, more understandable, and more accessible to everyone.

## 👨‍💻 Built For

**Code for Change 2026**

A global student hackathon focused on building practical technology that creates positive change in communities.

**Nutri — Eat Smarter. Track Better. Live Healthier.**
