# Folio

Compare two portfolios and see exactly what to buy or sell to match the target allocation.

Choose a template, verify the extracted holdings and cash, and calculate a full rebalance, deposit-only purchases or a custom split. Mark filled trades and enter actual proceeds or costs to track cash.

## Split a deposit

Choose **Split a deposit**, paste a template screenshot or multiline holdings text, and enter the CAD deposit. The preview divides the deposit by the template's market value weights and rounds purchases to whole cents. The largest fractional remainders receive any leftover cents.

The default keeps the template's CAD share in cash. **Invest the full deposit** spreads that share across the securities in proportion to their values. Adjust individual purchases or use **Reset to template weights**. Changing the deposit, template or cash option recalculates the amounts.

Choose **Create buy checklist** to track the deposit and purchases. This mode allocates only the money entered. To take existing holdings into account, choose **Rebalance an account**.

## Open Folio

Install [Node.js](https://nodejs.org/) 22 or newer. While PR #1 is open, check out `feature/portfolio-rebalancer` to get the app. After it merges, use `main`.

- **Mac** — Double-click **Open Folio.command** in the project folder. On first launch it runs `npm ci` if needed. It starts the local server or reuses the existing one and opens Folio in your default browser.
- **Terminal** — In the project folder run `npm ci` once, then `npm start`. Keep the terminal running and open [Folio](http://127.0.0.1:4173/). If the server is already running, open the link directly.

Choose **Load example** to try fictional holdings. Reuse an open tab to keep an in-progress checklist. Each new tab starts empty.

## Data handling

The local server serves static files on loopback. The browser reads screenshots using bundled OCR assets. Review extracted symbols and CAD values against the originals. Include cash as CAD.

Portfolio inputs, calculated trades and completion status live in page memory. Refresh or reset to clear them. Download CSV explicitly saves a trade plan to your device. Keep exports and screenshots outside the repository.
