# APS Procedure Notes – server-side Google Drive save (v3.4.11)

The Procedure tab no longer uses Google Identity Services or asks clinicians to sign into the APS mailbox. Save sends the completed DOCX to the existing APS Apps Script backend over HTTPS with the current APS session token. The backend validates the session and saves only into its private, APS-owned Procedure Notes folder. The folder is distinct from the public generic template register.

The deployed Apps Script project is APS Daily List. Its `APS_Procedure_Drive.gs` module is called by `procedureSave` after the existing `APSPWA_requireSession_` guard in `APS_PWA_API.gs`. The Drive advanced service (v3) performs create/update. The web app retains its original URL and owner identity. Only the backend has Drive authorization. Never put an OAuth client secret, service-account key or access token in GitHub.

A save requires the clinician review checkbox; it is not an automatic upload of incomplete drafts. Retrying the same note retains its note key. The server only acknowledges a verified private Drive file; the browser keeps the unsaved warning until acknowledgement. The typed Signed by name fills page 2's SURGEON field; the signature space remains blank.

Use entirely fictitious data for testing. Obtain institutional data-protection approval before actual patient records are used. If deployment fails, leave the existing app functional; restore the previous Apps Script version if necessary and revert the corresponding GitHub commit.
