// Builds a Looker Studio "Linking API" address for a Google Sheet.
// It opens a new blank report with the sheet already connected as its data.
// The person must be signed in to Google and able to open the sheet.
// Docs: https://developers.google.com/looker-studio/integrate/linking-api
export function lookerStudioUrl(sheetId: string, reportName?: string, worksheetId: string = '0'): string {
  const p = new URLSearchParams({
    'ds.connector': 'googleSheets',
    'ds.spreadsheetId': sheetId,
    'ds.worksheetId': worksheetId, // the tab's gid; 0 is the first tab
    'ds.hasHeader': 'true',
    'ds.includeHiddenCells': 'false',
  })
  if (reportName) p.set('r.reportName', reportName)
  return `https://lookerstudio.google.com/reporting/create?${p.toString()}`
}
