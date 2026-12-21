# BlessYou

BlessYou is a simple sneeze tracker that works on your phone and computer. You can host it for free as a static website using **GitHub Pages**.

---

## How to Publish on GitHub Pages (Step by Step)

### Step 1: Put your code on GitHub
1. Go to [github.com](https://github.com) and sign in (or make a free account).
2. Click the **+** button in the top-right corner and choose **New repository**.
3. Name it `blessyou` (or any name you like).
4. Set it to **Public** and click **Create repository**.
5. Upload/push all the files from this project into the **`main`** branch of that repository.

### Step 2: Turn on GitHub Pages
1. Open your repository on GitHub.
2. Click **Settings** (top menu bar).
3. In the left sidebar, click **Pages**.
4. Under **Build and deployment → Source**, change the dropdown to **GitHub Actions**.
5. Wait 1–2 minutes. GitHub will automatically run the included workflow (`.github/workflows/deploy.yml`) and build your website.
6. Refresh the **Pages** page — your live website link will appear at the top (it looks like `https://YOUR-USERNAME.github.io/blessyou/`).

> **If you already pushed the files before turning on GitHub Pages:**
> Click the **Actions** tab at the top of your repo, click **Deploy BlessYou to GitHub Pages**, and press **Run workflow**.

### Step 3: Allow Google Sign-In on your GitHub Pages link
So your sneezes sync safely across your phone and computer:
1. Open the [Firebase Console](https://console.firebase.google.com/) and pick your project.
2. In the left menu, click **Authentication**, then click the **Settings** tab.
3. Scroll to **Authorized domains** and click **Add domain**.
4. Paste **`YOUR-USERNAME.github.io`** (just the domain — no `https://` and no `/blessyou/`) and click **Add**.

You are done! Open your GitHub Pages link on your phone and computer and sign in with Google.

---

## Good to Know
- **Works directly on GitHub Pages:** One-tap sneeze logging, daily log editing, backdating, automatic Saturday Shabbat mode, manual Chag/holiday dates, yesterday's check-in popup, all Trends charts, CSV export, and cross-device cloud sync.
- **Needs a backend server:** The AI **Sneeze Wrapped** and **Settings → Display** buttons need the optional Node.js server (`server.ts`) running with a `GEMINI_API_KEY`. On GitHub Pages alone, those two buttons will simply show a short note explaining this while everything else works normally.
- **Making updates later:** Every time you push changes to the `main` branch on GitHub, your live site updates automatically in about 1 minute.
