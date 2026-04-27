// SharpSignals Proxy Server
// Bridges the Claude artifact to the-odds-api.com (bypasses CORS restriction)
//
// ─── SETUP (one time) ────────────────────────────────────────────────────────
// 1. Install Node.js from https://nodejs.org if you don't have it
// 2. Save this file as proxy-server.js in any folder
// 3. Open a terminal in that folder and run:
//       npm init -y
//       npm install express node-fetch cors
// 4. Start the server:
//       node proxy-server.js
// 5. You'll see: ✅ SharpSignals proxy running at http://localhost:3001
//
// ─── USAGE ───────────────────────────────────────────────────────────────────
// Leave this terminal running in the background.
// In SharpSignals, paste your API key and it will route through this proxy.
// ─────────────────────────────────────────────────────────────────────────────

const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;
const ODDS_BASE = 'https://api.the-odds-api.com/v4';

// Allow requests from any origin (the Claude artifact)
app.use(cors());

// Proxy endpoint: /odds/:leagueKey?apiKey=...&regions=...&markets=...
app.get('/odds/:leagueKey', async (req, res) => {
  const { leagueKey } = req.params;
  const params = new URLSearchParams(req.query).toString();
  const url = `${ODDS_BASE}/sports/${leagueKey}/odds/?${params}`;

  // Log the request (hide key in logs)
  const safeUrl = url.replace(/apiKey=[^&]+/, 'apiKey=***');
  console.log(`[${new Date().toLocaleTimeString()}] → ${safeUrl}`);

  try {
    // Use dynamic import for node-fetch compatibility
    const { default: fetch } = await import('node-fetch');
    const response = await fetch(url);

    // Forward quota headers back to the client
    const remaining = response.headers.get('x-requests-remaining');
    const used = response.headers.get('x-requests-used');
    if (remaining) res.set('x-requests-remaining', remaining);
    if (used) res.set('x-requests-used', used);

    const data = await response.json();

    if (!response.ok) {
      console.log(`  ✗ HTTP ${response.status}:`, JSON.stringify(data));
      return res.status(response.status).json(data);
    }

    console.log(`  ✓ ${Array.isArray(data) ? data.length : 0} events returned`);
    res.json(data);

  } catch (err) {
    console.error(`  ✗ Fetch error:`, err.message);
    res.status(500).json({ error: err.message });
  }
});

// Health check
app.get('/ping', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n✅ SharpSignals proxy running at http://localhost:${PORT}`);
  console.log(`   Routing → ${ODDS_BASE}`);
  console.log(`   Press Ctrl+C to stop\n`);
});
