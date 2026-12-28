# APS Procedure Notes – Google Drive OAuth

Only an administrator of the APS Google account should configure this. Do not add a client secret, service-account key or access token to GitHub.

1. Sign into [Google Cloud Console](https://console.cloud.google.com/) as `acutepainservicehpusm@gmail.com`. Select or create a project for APS Procedure Notes.
2. In APIs & Services > Library, enable **Google Drive API**.
3. In Google Auth Platform > Branding, configure app name **APS Procedure Notes**, APS support email and contact email. Choose External in Audience if using the APS Gmail account. Keep it in Testing and add only the APS account under Test users.
4. In Data Access, add the following minimally scoped permissions:
   - `https://www.googleapis.com/auth/drive.file` (files created or opened by this app)
   - `https://www.googleapis.com/auth/userinfo.email` (verify the authorized account)
5. In Clients, create an OAuth client of type **Web application**, name **APS Procedure GitHub Pages**. Under Authorized JavaScript origins add `https://acutepainservice.github.io` (no trailing slash, no path). No redirect URI is required for the token popup flow.
6. Copy only the public **Client ID** ending in `.apps.googleusercontent.com` into the `googleClientId` value in `procedure-config.js`. Leave the `driveAccount` unchanged. Commit and redeploy. Never copy the client secret.
7. Test with an entirely fictitious record: select Procedure, complete required fields, check clinician review, then click Save to Google Drive; authorize the APS account. Verify the file appears in the APS Drive, is private, and opens as an editable DOCX. Repeat Save after a change to verify it updates the same file; clear the test note after verifying. Do not enter real patient details until configuration, access and institutional data-protection requirements are confirmed.

The website only saves when a user explicitly clicks Save to Google Drive and grants the requested Google permissions; it rejects any Google account other than the APS account before uploading the document. The public template feed contains generic template records alone, and must never include patient identifiers or patient-specific notes.

Reference: [Google Drive JavaScript quickstart](https://developers.google.com/workspace/drive/api/quickstart/js), [Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth), [OAuth consent screen](https://developers.google.com/workspace/guides/configure-oauth-consent).
