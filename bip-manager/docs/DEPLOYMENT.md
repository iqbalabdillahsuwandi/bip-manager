# Deployment and update workflow

## GitHub Pages
1. Create a private GitHub repository `bip-manager` (recommended because this is an internal tool; Pages access control depends on plan/org settings).
2. Commit this folder's contents to the repository root.
3. In **Settings → Pages**, select GitHub Actions. The workflow `.github/workflows/pages.yml` publishes `web/`.
4. Edit `web/js/config.js` with the Apps Script `/exec` URL. This URL is an endpoint, not a credential; access remains enforced in GAS.

## Apps Script with clasp
1. Install Node.js and `npm install -g @google/clasp`; enable Apps Script API in Google account settings.
2. `cd gas && clasp login`; create or link a script, then place its script ID in `.clasp.json`.
3. `clasp push`, run `setup`, approve requested Sheets/Drive permissions, then deploy as Web App.
4. After backend changes: `clasp push`, create a new deployment version (or update existing deployment). GitHub Actions can run clasp push only after adding `CLASPRC_JSON` and `CLASP_SCRIPT_ID` secrets; keep them in GitHub Actions secrets, never in repository or `web/`.

## Security checklist
- Use Workspace-restricted deployment where possible; configure `OWNER_EMAIL` and `AUTHORIZED_EMAILS` in Script Properties.
- Apps Script `OWNER_ONLY` check requires the effective user email to match configured accounts. It rejects blank identity.
- Keep spreadsheet/folder IDs in Script Properties. Rotate access if an authorized account leaves.
- Test access with owner, authorized non-owner and unauthorized account before operational use.
