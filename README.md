<div align="center">

<!-- HERO BANNER -->
<a href="#features">
  <img src="assets/hero-banner.png" alt="MotoLog — Precision Vehicle Telemetry & Garage Cockpit" width="100%" />
</a>

<br />
<br />

<!-- TECH & STATUS BADGES -->
<p>
  <img src="https://img.shields.io/badge/Next.js-15-0C0F14?style=for-the-badge&logo=nextdotjs&logoColor=white&labelColor=11141B" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/React-19-0C0F14?style=for-the-badge&logo=react&logoColor=61DAFB&labelColor=11141B" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-0C0F14?style=for-the-badge&logo=typescript&logoColor=3178C6&labelColor=11141B" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-0C0F14?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8&labelColor=11141B" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Storage-Local--First_PWA-A855F7?style=for-the-badge&labelColor=11141B" alt="Local-First PWA" />
  <img src="https://img.shields.io/badge/Fleet-Bikes_%26_Cars-F5A623?style=for-the-badge&labelColor=11141B" alt="Bikes and Cars" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-34C38F?style=for-the-badge&labelColor=11141B" alt="MIT License" /></a>
</p>

<!-- TAGLINE -->
<h3><strong>Every kilometre. Every bill. Zero lock-in.</strong></h3>

<p>
  A matte obsidian vehicle telemetry cockpit for <strong>motorcycles and cars</strong> — built for enthusiasts who want honest fuel economy, multi-receipt service histories, live GPS routes, anomaly radar, same-model benchmarks, and a print-ready <strong>GitHub-style Vehicle Ownership Passport PDF</strong>.
</p>

<!-- QUICK JUMP NAV -->
<p>
  <a href="#features"><strong>Features</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="#showcase"><strong>Showcase</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="#passport-pdf"><strong>Passport PDF</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="#design-system"><strong>Livery System</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="#architecture"><strong>Architecture</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="#quick-start"><strong>Quick Start</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="#shortcuts"><strong>Shortcuts</strong></a>
</p>

</div>

<br />

<img src="assets/divider.svg" alt="" width="100%" />

## Why MotoLog?

Spreadsheets break the moment you log a partial tank or miss a receipt. Subscription apps lock years of maintenance history behind a cloud paywall.

**MotoLog** treats your garage like a precision instrument cluster:

- **Honest tank-to-tank telemetry** that handles partial fills, missed previous entries, fuel grades (`XP95`, `Power95`, `V-Power`, `Speed97`, `Diesel`, `E20`), and riding modes accurately.
- **Complete provenance for resale** — service invoices with multiple receipts, transport transfers, Insurance & Warranty coverage cards, and chronological RTO/ownership events compiled into a single **Passport PDF**.
- **Zero backend required** — everything runs locally in your browser as an installable PWA, with full JSON/CSV/GPX/ICS exports and optional least-privilege **Google Drive sync** (`drive.file`).

<br />

<img src="assets/cockpit-pillars.svg" alt="MotoLog 6 Integrated Workspaces: Logbook, Routes, Garage, Peers, Community, News" width="100%" />

<br />

<img src="assets/divider.svg" alt="" width="100%" />

<a id="showcase"></a>

## Product Showcase

Every screenshot below is captured directly from MotoLog's live **Next.js 15** production build — zero mockups, zero placeholders.

<div align="center">
  <img src="assets/showcase-grid.png" alt="MotoLog Showcase Grid: Analytics, Routes, Garage, and Peers" width="100%" />
</div>

<br />

<details>
  <summary><strong>Expand Mobile PWA, Service Logbook &amp; Community Screenshots</strong></summary>
  <br />
  <table>
    <tr>
      <th align="center" width="33%">Mobile PWA Cockpit</th>
      <th align="center" width="33%">Service, Receipts &amp; Intervals</th>
      <th align="center" width="33%">Enthusiast Feed &amp; Meetups</th>
    </tr>
    <tr>
      <td align="center"><img src="assets/shot-mobile.png" alt="MotoLog Mobile View" width="240" /></td>
      <td align="center"><img src="assets/shot-service.png" alt="MotoLog Service Logbook" width="100%" /></td>
      <td align="center"><img src="assets/shot-community.png" alt="MotoLog Community Feed" width="100%" /></td>
    </tr>
  </table>
</details>

<br />

<img src="assets/divider.svg" alt="" width="100%" />

<a id="features"></a>

## Built Like a Telemetry Rig

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Fuel &amp; Cost Telemetry</h3>
      <ul>
        <li>Full &amp; partial tank-to-tank mileage calculation</li>
        <li>Handles <strong>missed previous fill</strong> flags without skewing averages</li>
        <li>Tracks fuel grades: <code>Regular</code>, <code>XP95</code>, <code>Power95</code>, <code>V-Power</code>, <code>Speed97</code>, <code>Diesel</code>, <code>E20</code></li>
        <li>Riding mode split: <code>City</code>, <code>Highway</code>, <code>Mixed</code>, <code>Off-road</code></li>
        <li>Interactive Recharts views for economy trend, monthly spend &amp; fuel price spikes</li>
        <li>Extra expense ledger: Tolls, Parking, Fines, Detailing, Gear &amp; Safety, Road Tax</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Service, Receipts &amp; Provenance</h3>
      <ul>
        <li>Itemized <strong>parts vs labor</strong> cost breakdown per work order</li>
        <li>Tracks authorized vs independent workshops across 9 service categories</li>
        <li>Attach <strong>multiple receipts</strong> per service entry (compressed images or PDFs)</li>
        <li><strong>Transport log</strong>: Relocation, Touring Ship-Out, Breakdown/Tow, Track Day across Enclosed Truck, Flatbed, Train &amp; Carrier</li>
        <li><strong>Ownership &amp; RTO events</strong>: Owner change, RC update, hypothecation removal/addition, NOC, plate change, mod endorsement &amp; fitness renewal</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Anomaly &amp; Health Radar</h3>
      <ul>
        <li>Automatic <strong>economy drop detection</strong> (&ge;10% warning, &ge;18% critical)</li>
        <li>Highlights peak efficiency runs (+10% above prior rolling average)</li>
        <li>Flags <strong>fuel price spikes</strong> (&ge; &#8377;4/L above your average)</li>
        <li>Alerts on overdue km/time service intervals</li>
        <li>Warns on expired or soon-expiring documents (&le;14 days)</li>
        <li>Detects <strong>service bill spikes</strong> (+25% vs same-model peer average)</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Routes, Live GPS &amp; GPX</h3>
      <ul>
        <li><strong>Live recorder</strong> powered by browser Geolocation or Demo Sim mode</li>
        <li>Haversine distance tracking, elapsed time, avg/peak speed &amp; elevation gain</li>
        <li>Filter runs by <code>Mountain</code>, <code>Twisty</code>, <code>Off-road</code>, <code>Highway</code>, <code>Coastal</code> &amp; <code>City Loop</code></li>
        <li>Interactive speed &amp; elevation telemetry AreaCharts per route</li>
        <li>Compare against community best time &amp; average speed</li>
        <li>One-click <strong>GPX export</strong> for GPS devices and mapping apps</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Document Vault &amp; Calendar Alerts</h3>
      <ul>
        <li>Store <code>Insurance</code>, <code>RC</code>, <code>PUC</code>, <code>Driving License</code>, <code>Warranty</code> &amp; <code>Road Tax</code></li>
        <li>Live validity pills (<code>Valid</code>, <code>Expiring</code>, <code>Expired</code>) tied to sidebar badges</li>
        <li>Dual-trigger service reminders by <strong>odometer (km)</strong> or <strong>calendar (months)</strong></li>
        <li>One-click <strong><code>.ics</code> calendar export</strong> for Google, Apple &amp; Outlook Calendar</li>
        <li>Owner profile card with nametag, city &amp; garage overview tag</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Peers, Accessories &amp; Community</h3>
      <ul>
        <li>Same-model benchmarks: avg, city, highway &amp; top-10% economy + cost/km</li>
        <li>Common platform issues tracked with rider-affected percentages</li>
        <li><strong>Problem-solving accessories</strong> catalog with Budget/Mid/Premium tiers, pros, cons &amp; DIY install difficulty</li>
        <li>Verified authorized &amp; independent <strong>workshop directory</strong> with avg bills</li>
        <li>Enthusiast feed (<code>Trip</code>, <code>Build</code>, <code>Economy</code>, <code>Help</code>, <code>Service</code>) &amp; local meetups</li>
      </ul>
    </td>
  </tr>
</table>

<br />

<img src="assets/divider.svg" alt="" width="100%" />

<a id="passport-pdf"></a>

## Resale Trust: Vehicle Ownership Passport (PDF)

When it is time to sell or transfer your machine, don't hand over a messy folder of screenshots. Click **Passport PDF** inside any vehicle logbook to generate a crisp, print-ready **GitHub-style Vehicle Ownership Passport** — ready to save straight to PDF from your browser.

<div align="center">
  <img src="assets/passport-preview.svg" alt="GitHub-Style Vehicle Ownership Passport PDF Preview" width="100%" />
</div>

<br />

<img src="assets/news-spotlight.png" alt="Auto-Matched Recall Alerts and Enthusiast News Feed" width="100%" />

<br />

<img src="assets/divider.svg" alt="" width="100%" />

<a id="design-system"></a>

## Two-Tone Cockpit Design System

MotoLog uses a disciplined **flat matte obsidian** interface (`#08090C` canvas, `#11141B` panels, hairline borders, tabular monospace telemetry) with **zero gradient clutter**. A fixed global purple anchors system navigation and actions, while the vehicle accent shifts live as you switch machines in your garage.

<div align="center">
  <img src="assets/livery-system.svg" alt="MotoLog Two-Tone Cockpit Color System: Electric Purple plus 5 Dynamic Liveries" width="100%" />
</div>

<br />

### Pre-Configured Vehicle Catalog

Start with realistic benchmarks for popular motorcycles and cars — or add any **custom bike or car** in seconds.

| Category | Model | Engine | Fuel | Transmission | Tank | Default Livery |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Motorcycle** | **Royal Enfield Himalayan 450** | `452 cc` | Petrol | `6-spd MT` | `17 L` | Signal Amber `#F5A623` |
| **Motorcycle** | **KTM 390 Duke** | `398 cc` | Petrol | `6-spd QS` | `15 L` | Racing Red `#F04438` |
| **Motorcycle** | **Triumph Speed 400** | `398 cc` | Petrol | `6-spd MT` | `13 L` | British Green `#34C38F` |
| **Motorcycle** | **Honda H'ness CB350** | `348 cc` | E20 | `5-spd MT` | `15 L` | Titanium `#CBD5E1` |
| **Car** | **Volkswagen Virtus GT** | `1.5L TSI` | Petrol | `7-spd DSG` | `45 L` | Rally Blue `#3B9EFF` |
| **Car** | **Mahindra Thar Roxx** | `2.2L mHawk` | Diesel | `6-spd AT` | `57 L` | British Green `#34C38F` |
| **Car** | **Hyundai i20 N Line** | `1.0L Turbo` | Petrol | `6-spd MT` | `37 L` | Racing Red `#F04438` |
| **Custom** | **Any Bike or Car** | Custom | Petrol / Diesel / E20 / CNG | Custom | Custom | Any of 5 liveries |

<br />

<img src="assets/divider.svg" alt="" width="100%" />

<a id="architecture"></a>

## Local-First Architecture &amp; Zero Lock-In

Your maintenance history, documents, and receipts belong to **you**. MotoLog runs entirely in the browser with no mandatory database, no account wall, and clean open-format exports.

<div align="center">
  <img src="assets/architecture.svg" alt="MotoLog Local-First Architecture and Export Flow" width="100%" />
</div>

<br />

| Export / Sync | Format | What It Includes |
| :--- | :--- | :--- |
| **Ownership Passport** | Print-ready PDF | Service changelog, Insurance & Warranty cards, RTO & transport trail, installed mods |
| **Fuel & Service Ledgers** | `.csv` | Spreadsheet-ready sorted logs with odometer, fuel grades, parts & labor |
| **Route Tracks** | `.gpx` | GPS track export compatible with mapping & navigation tools |
| **Service Reminders** | `.ics` | Calendar events for Google Calendar, Apple Calendar & Outlook |
| **Full Garage Backup** | `.json` | Complete multi-vehicle state backup & one-click restore |
| **Google Drive Sync** *(Optional)* | `motolog-data.json` | Client-side OAuth 2.0 using least-privilege `drive.file` scope only |

<br />

<img src="assets/divider.svg" alt="" width="100%" />

<a id="quick-start"></a>

## Quick Start

Run MotoLog locally in under a minute — no database, Docker, or API keys needed.

```bash
# 1. Clone the repository
git clone https://github.com/anksax/motolog.git
cd motolog

# 2. Install dependencies
npm install

# 3. Launch the cockpit
npm run dev
```

Open **`http://localhost:3000`** — MotoLog loads with a rich multi-vehicle demo garage (Himalayan 450, 390 Duke, Virtus GT) so you can explore every telemetry chart, route, receipt, and benchmark immediately.

### Optional: Enable Google Drive Sync

1. Create an OAuth 2.0 Web Client ID in Google Cloud Console with the **Google Drive API** enabled.
2. Add your local/deployed origin (e.g. `http://localhost:3000`) to **Authorized JavaScript origins**.
3. Either paste the Client ID directly inside **Garage &rarr; Drive Sync &rarr; OAuth Config**, or create `.env.local`:

```env
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

### Production Build

```bash
npm run build
npm run start
```

<a id="shortcuts"></a>

## Keyboard Shortcuts &amp; Power UX

| Shortcut | Action |
| :--- | :--- |
| <kbd>Cmd</kbd> / <kbd>Ctrl</kbd> + <kbd>K</kbd> | Open Quick Command Palette (jump tabs or log fuel/service/doc/reminder/route) |
| <kbd>Cmd</kbd> / <kbd>Ctrl</kbd> + <kbd>B</kbd> | Collapse or expand the cockpit sidebar |
| **Mobile PWA** | Install directly to your home screen via `public/manifest.json` |

<br />

<details>
  <summary><strong>Project Structure</strong></summary>

```text
motolog/
├── public/
│   ├── icon.svg               # MotoLog vector app mark
│   └── manifest.json          # Installable PWA manifest
├── src/
│   ├── app/
│   │   ├── globals.css        # Matte obsidian design tokens & two-tone system
│   │   ├── layout.tsx         # Fonts (Inter, Space Grotesk, JetBrains Mono) & metadata
│   │   └── page.tsx           # Tab router & quick-action wiring
│   ├── components/
│   │   ├── AppShell.tsx       # Collapsible sidebar, Cmd+K palette, livery switcher
│   │   ├── TrackerView.tsx    # Fuel, service, docs, transport, RTO & overview
│   │   ├── AnalyticsView.tsx  # Recharts economy, monthly spend & fuel price trends
│   │   ├── RoutesView.tsx     # Live GPS / Demo Sim recorder & GPX export
│   │   ├── GarageView.tsx     # Multi-vehicle fleet, livery cards & backups
│   │   ├── DriveSyncPanel.tsx # Optional client-side Google Drive sync UI
│   │   ├── PeersView.tsx      # Same-model benchmarks & verified workshops
│   │   ├── AccessoriesView.tsx# Problem-solving mods catalog
│   │   ├── CommunityView.tsx  # Enthusiast feed, comments & local meetups
│   │   ├── NewsView.tsx       # Auto-matched recalls & favourite publications
│   │   ├── ProfileCard.tsx    # Owner profile & edit modal
│   │   └── AttachmentModal.tsx# Multi-receipt & document viewer/picker
│   └── lib/
│       ├── types.ts           # Core TypeScript domain models
│       ├── store.tsx          # Local-first React state & persistence
│       ├── metrics.ts         # Tank-to-tank mileage, spend & reminder math
│       ├── intelligence.ts    # Anomaly & health alert detection
│       ├── passport.ts        # Print-ready GitHub-style Ownership Passport PDF
│       ├── export.ts          # CSV, JSON, GPX & ICS exporters + Haversine helper
│       ├── google-drive.ts    # GIS OAuth2 + drive.file sync helper
│       ├── files.ts           # Document expiry & multi-receipt helpers
│       ├── news.ts            # Garage-to-article recall matching
│       └── seed-data.ts       # Vehicle catalog, liveries, benchmarks & seed garage
└── assets/                    # README banners, screenshots & architectural SVGs
```

</details>

<br />

## Contributing &amp; Security

- **Contributions:** Check out [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, design principles, and PR checks.
- **Bug Reports &amp; Ideas:** Use the structured templates in [`.github/ISSUE_TEMPLATE/`](.github/ISSUE_TEMPLATE).
- **Security &amp; Privacy:** Read [SECURITY.md](SECURITY.md) for details on local-first storage, Drive OAuth scope, and vulnerability reporting.
- **License:** Distributed under the [MIT License](LICENSE).

<br />

<img src="assets/divider.svg" alt="" width="100%" />

<div align="center">
  <br />
  <img src="public/icon.svg" alt="MotoLog Logo" width="44" height="44" />
  <p><strong>Built for riders and drivers who keep every receipt.</strong></p>
  <p>
    <a href="https://github.com/anksax/motolog/issues">Report Bug</a>
    &nbsp;&middot;&nbsp;
    <a href="https://github.com/anksax/motolog/issues">Request Feature</a>
    &nbsp;&middot;&nbsp;
    <a href="CONTRIBUTING.md">Contribute</a>
  </p>
  <br />
</div>
