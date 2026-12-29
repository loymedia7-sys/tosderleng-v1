# តោះដើរលេង — TosDerLeng (Battambang Explorer)

A mobile-first, bilingual (Khmer & English) tourism discovery platform for Battambang Province, Cambodia.

## Features
- **Public Discovery Website**: Home, Explore with multi-filtering, Destinations directory, Categories & Districts pages, Destination Details with swipeable/zoomable Photo Lightbox, Sub-Locations (POIs inside major sites), Activities, Local Food & Stays directories, and Unified Bilingual Search.
- **Interactive Battambang Map**: Full-screen mobile map & desktop split-view powered by Leaflet + MarkerCluster with custom category pins, Standard & Satellite layers, GPS Near Me distance sorting, expandable sub-location pins, and one-tap Google Maps directions.
- **Travel Planner & Itineraries**: Curated Battambang routes plus an interactive multi-stop Trip Builder with live route map, road distance & time estimation, sharing, and Firestore persistence.
- **Visitor Accounts, Reviews & Cloudinary Uploads**: Firebase Google Sign-In, saved favorites, moderated 1-per-destination reviews (with category ratings, helpful votes, reporting, and photo attachments), and community visitor photo uploads via signed Cloudinary endpoint (`/api/cloudinary-sign`).
- **Protected Admin Dashboard (`/admin/*`)**: KPI overview, 9-tab Destination Editor with interactive map pin picker and Cloudinary uploader, full CRUD for activities, sub-locations, categories, districts, food, stays, itineraries, review & photo moderation, and user role management.
- **Installable PWA**: Custom TosDerLeng icons, web manifest, and service worker shell caching.

## Tech Stack
- React 19 + Vite 6 + TypeScript + Tailwind CSS v4
- Firebase Authentication (Google Sign-In) + Cloud Firestore Enterprise (`tosderleng-db`)
- Cloudinary (signed uploads via Vercel serverless function + responsive `f_auto,q_auto` delivery)
- Leaflet + OpenStreetMap + Esri World Imagery
- Vercel Hosting & Serverless Functions

## Local Development
```bash
bun install
bun run dev
```

## Production Build
```bash
bun run build
```
