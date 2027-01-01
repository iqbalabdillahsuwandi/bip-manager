# BIP Manager — starter monorepo

Internal editorial dashboard for Buletin Ilmiah Pendidikan. This is a deployable starter, not a production security certification. The uploaded `BIP_Manager_Database.xlsx` is the schema source; convert it to a Google Spreadsheet before connecting Apps Script.

## Repository
- `web/` static frontend for GitHub Pages; no secrets here.
- `gas/` Apps Script backend; server-side access checks, Sheets CRUD, Drive PDF reports and backups.
- `docs/API.md` endpoint contract and `docs/DEPLOYMENT.md` deployment steps.

## Quick setup
1. Upload `BIP_Manager_Database.xlsx` to Google Drive and open with Google Sheets (convert to native Google Sheets). Preserve the seven sheet names and headers.
2. Create report and backup folders in Drive. Set Script Properties `SPREADSHEET_ID`, `REPORT_FOLDER_ID`, `BACKUP_FOLDER_ID` and `AUTHORIZED_EMAILS` (comma-separated). Set `OWNER_EMAIL` to the owner account. Do not put these values in `web/`.
3. In `gas/`, run `clasp login`, `clasp create --type standalone` (or attach to the spreadsheet), set the Script ID in `.clasp.json`, then `clasp push`. Run `setup()` once as owner.
4. Deploy Apps Script as Web App. For strict `OWNER_ONLY`, deploy **Execute as: User accessing the web app** and restrict access to your organization / allowed accounts. The backend additionally checks the effective user against `OWNER_EMAIL` and `AUTHORIZED_EMAILS`. If your Workspace deployment cannot expose the active user's email, requests fail closed.
5. Set `web/js/config.js` `API_URL` to the deployed `/exec` URL. Commit and push to GitHub; enable Pages from `main` / `web` (or use the included workflow).

## Notes
- API uses POST JSON and returns `{ok,data}` or `{ok:false,error}`. Apps Script Web Apps have CORS/browser constraints; frontend sends `text/plain` JSON to avoid preflight. Test from the published Pages origin.
- PDF is generated server-side from filtered live rows and saved in Drive. Preview is computed independently from the same filter.
- Only `Data` rows with a nonblank `Article_ID` and `Is_Deleted = 0` are included. Summary columns such as `Total By Status` are excluded by header mapping. Article IDs are joined after removing hyphens and uppercasing.
- `Publications` may contain duplicate normalized IDs; latest `Updated_At` wins. Duplicate counts never inflate dashboard/report rows.
- Dates use `Asia/Jakarta`; unknown historical dates remain blank. Delete is soft delete.
- `OWNER_ONLY` is intentionally fail-closed. Configure real owner/authorized accounts before deploying. Never publish the spreadsheet ID or tokens in the frontend.
