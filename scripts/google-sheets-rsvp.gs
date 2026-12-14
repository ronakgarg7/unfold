const SPREADSHEET_ID = "1E08dY4r9id0WJ0CNOS1dxHAFV3Jf0Vmc2g-ZWqgBRkY";

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const eventNames = {
      haldi: "haldi",
      "ring-sangeet": "ring ceremony and sangeet",
      lagan: "lagan",
      wedding: "tying the knot",
    };
    const eventKeys = Object.keys(eventNames);

    if (
      typeof data.name !== "string" ||
      !data.name.trim() ||
      data.name.trim().length > 100 ||
      !Array.isArray(data.events) ||
      data.events.length === 0 ||
      !data.events.every(function (event) {
        return eventKeys.indexOf(event) !== -1;
      }) ||
      typeof data.guests !== "number" ||
      data.guests < 1 ||
      data.guests > 12 ||
      !Number.isInteger(data.guests) ||
      typeof data.note !== "string" ||
      data.note.length > 1000
    ) {
      return jsonOutput({ ok: false, error: "Invalid RSVP data" });
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
      const sheet = spreadsheet.getSheetByName("RSVPs") || spreadsheet.insertSheet("RSVPs");
      if (sheet.getLastRow() === 0) {
        sheet.appendRow(["Name", "Events", "Number attending", "Note", "Submitted at"]);
      }
      sheet.getRange(1, 1, 1, 5).setFontWeight("bold");

      sheet.appendRow([
        safeCell(data.name.trim()),
        data.events.map(function (event) {
          return eventNames[event];
        }).join(", "),
        data.guests,
        safeCell(data.note.trim()),
        new Date(),
      ]);
    } finally {
      lock.releaseLock();
    }

    return jsonOutput({ ok: true });
  } catch (error) {
    console.error(error);
    return jsonOutput({ ok: false, error: String(error) });
  }
}

function safeCell(value) {
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function jsonOutput(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
