# APS Procedure notes — server-side Drive saving and generic templates (v3.4.12)

The existing APS login authorizes saving completed DOCX files to the private, APS-owned **APS Procedure Notes** folder through the APS Daily List Apps Script web app. Google OAuth sign-in is not required for saving. The direct Google Drive viewer link requires a Google account that already has file access. A separate **Download saved DOCX** action downloads the exact confirmed saved document from the current session without Google account login.

The **Save as template** action uses the Operation value as the template name, extracts generic diagnosis, operation, medication, sedation, complications and procedure details, and requires a separate patient-free confirmation before writing to the existing Templates worksheet via the authenticated `procedureTemplateSave` route. Optional template fields may be blank. Values are written as RAW text, with case-insensitive duplicate protection. The existing public generic CSV feed remains unchanged; do not include patient identifiers or case-specific clinical information in templates. Newly saved templates appear immediately in the A–Z dropdown; publication may take time to propagate.

The backend checks the APS session before writes. The existing operation-note filename, private Drive storage and unsaved-note warning are retained. The signature field remains blank; the separate Signed by field fills the page 2 surgeon name. No OAuth secret, service-account key, or access token belongs in GitHub.

Use fictitious data for testing and obtain institutional data-protection approval before actual patient use.
