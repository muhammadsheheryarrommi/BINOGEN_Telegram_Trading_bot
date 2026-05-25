BINOGEN Phase 2 Mini App

**Production deploy (Contabo + https://binogen.com):** see [DEPLOY_BINOGEN_COM.md](./DEPLOY_BINOGEN_COM.md)

This delivery is the Phase 2 foundation: a web interface that matches how the product will look and feel inside Telegram. You can review almost everything in a normal desktop browser without setting up a database or a backend server.

What we built in Phase 2

Screens: Trading desk, Statistics, Friends, Support, and Profile, with a fixed bottom navigation bar and a top header (balance and tokens).

Languages: Main copy is available in English and French (language follows Telegram when you use the real Mini App later; in the browser it defaults to English).

Trading desk: List of pairs, category tabs, chart area, practice balance card, strategy cards, recent activity list, and a trade panel flow when you enter trading mode.

Support: FAQ blocks, tutorial rows, and action buttons (some actions are placeholders until a later phase).

Profile: Layout for name, username, Telegram ID, and tokens (real values appear when the app runs with Telegram and a connected backend).

Important: Phase 2 is UI and product flow, not live trading, not real money, and not in-app payments. Buttons may show coming soon or similar where work is planned for a later phase.

What you need on your computer

1. Node.js version 18 or newer (LTS is fine).
   Check: open a terminal and run node -v. If you see a number below 18, install a newer Node from the official Node.js site and try again.

2. npm (it ships with Node.js).
   Check: run npm -v. If the command is not found, Node was not installed correctly.

3. The project folder unzipped or copied to your machine. You should see three main folders inside it: frontend, backend, and bot.

You do not need MongoDB, API keys, or .env files only to preview the interface in a browser (see below).

Where to run commands (avoid the wrong folder)

All steps in the next section assume you open a terminal inside the project folder (the same level where you see frontend, backend, and bot).

Windows: In File Explorer, open the project folder, click the address bar, type cmd or powershell, press Enter. That terminal starts in the correct place.

If your project path contains spaces, and a command fails when you cd into frontend, use quotes around the path. Example pattern: first cd to the project root, then cd frontend on a new line (once you are already in the project root, cd frontend is enough).

How to run the project and see the UI (recommended path)

Follow the steps in order.

Step 1 — Go into the frontend folder

In the terminal, type cd frontend and press Enter.
If you see an error like cannot find path, you are not in the project root. Go up to the folder that contains frontend, then run cd frontend again.

Step 2 — Install dependencies

Type npm install and press Enter. Wait until it finishes.
You only need this again if you delete node_modules or receive an updated project.

Step 3 — Start the development server

Type npm run dev and press Enter.

Step 4 — Open the app in your browser

The terminal will print a Local URL. It is usually http://localhost:3000. Copy it or click it, and open it in Chrome, Edge, or Firefox.

What you should see

The app loads without asking for Telegram on your phone.

You get a local preview user (for example Trader) so you can open every tab and screen.

Use the bottom bar to switch between Trading, Statistics, Friends, and Support. Open the menu or profile entry from the header if your layout includes it.

That is enough for a Phase 2 UI review.

If something goes wrong (common fixes)

npm is not recognized or node is not recognized
Node.js is missing or not on your PATH. Reinstall Node from the official website, close all terminals, open a new terminal, and run node -v again.

Cannot find module or install errors during npm install
Make sure you are inside the frontend folder. Delete the frontend/node_modules folder if it exists, then run npm install again.

Port 3000 is already in use
Another program is using port 3000. Close the other app, or stop the other Vite or React project, then run npm run dev again.

Blank page or errors in the browser
Hard-refresh the page (Ctrl+F5 on Windows). If you changed branches or files, stop the server (Ctrl+C in the terminal), then run npm run dev again.

You opened a file directly from disk (file://)
That will not work. You must use the URL printed by npm run dev (http://localhost:3000 or the port Vite shows).

Browser preview vs Telegram Mini App

Browser (this README): No Telegram login. No backend required for the preview user. Best for layout, copy, and flow review.

Telegram Mini App (later): Telegram injects login data. The app will then try to reach your backend for real sign-in. If the backend is not running or not configured, you may see an error screen. That is expected until your team completes server and hosting setup. For Phase 2 UI sign-off, use the browser steps above.

Optional: install all packages from the repository root

If you want one command to install dependencies for frontend, backend, and bot together:

1. Open a terminal in the project root (where package.json sits next to frontend).
2. Run npm run install:all and wait until it finishes.

You still start the UI the same way: cd frontend, then npm run dev, then open the local URL in your browser.

What is not part of this Phase 2 README

Connecting the Mini App inside Telegram, HTTPS tunnels, database setup, and production hosting are deployment tasks. They are documented separately for your technical team when you move past UI-only review.

If you only need to run and review the interface, follow How to run the project and see the UI and If something goes wrong above.
