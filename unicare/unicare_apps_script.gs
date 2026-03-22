// ═══════════════════════════════════════════════════════════════════════════
// UNICARE Google Apps Script
// Google Sheets ID: 1XzprZYUuhBO18_1igdpxHWZ428C2Zwqe9SWFzib9ZMo
//
// 설치 방법:
//   1. Google Sheets 열기
//   2. 확장 프로그램 → Apps Script
//   3. 이 코드 전체 붙여넣기
//   4. 저장 → 배포 → 새 배포 → 웹 앱
//   5. 실행: 나, 액세스 권한: 모든 사용자 → 배포
//   6. 배포 URL을 복사 → .env.local의 NEXT_PUBLIC_GOOGLE_SHEETS_URL에 붙여넣기
// ═══════════════════════════════════════════════════════════════════════════

const SHEET_ID   = "1XzprZYUuhBO18_1igdpxHWZ428C2Zwqe9SWFzib9ZMo"
const SHEET_NAME = "상담데이터"  // 시트 탭 이름 (없으면 자동 생성)

// 헤더 정의 (순서 중요 — DB 열 순서와 일치)
const HEADERS = [
  "id","submittedAt","submittedDate","visitorType","referralRoute","referralEtc",
  "isFirstVisit","name","studentId","grade","collegeType","major","gpa",
  "category","categoryEtc","concernStart","concernStartEtc","hopeCareer",
  "careerConfidence","careerStage","careerStageEtc","todayGoal","concern","activity",
  "urgency","status","counseledBy","counselingNotes","futurePlans",
  "careerConfidenceAfter","careerChange","action"
]

// ── CORS 헬퍼 ────────────────────────────────────────────────────────────────
function corsResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON)
}

// ── 시트 초기화 ──────────────────────────────────────────────────────────────
function getOrCreateSheet() {
  const ss    = SpreadsheetApp.openById(SHEET_ID)
  let sheet   = ss.getSheetByName(SHEET_NAME)
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME)
    // 헤더 행 작성
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
    sheet.getRange(1, 1, 1, HEADERS.length)
      .setBackground("#1E3A5F").setFontColor("#FFFFFF")
      .setFontWeight("bold").setHorizontalAlignment("center")
    sheet.setFrozenRows(1)
  }
  return sheet
}

// ── POST: 학생 제출 / 관리자 업데이트 ────────────────────────────────────────
function doPost(e) {
  try {
    const data   = JSON.parse(e.postData.contents)
    const action = data.action
    const sheet  = getOrCreateSheet()

    if (action === "studentSubmit") {
      // 새 행 추가
      const row = HEADERS.map(h => data[h] ?? "")
      sheet.appendRow(row)
      // 긴급도 색상
      const lastRow = sheet.getLastRow()
      const urgency = data.urgency
      if (urgency === "high")   sheet.getRange(lastRow, 1, 1, HEADERS.length).setBackground("#FFEBEE")
      if (urgency === "medium") sheet.getRange(lastRow, 1, 1, HEADERS.length).setBackground("#FFFDE7")
      if (urgency === "low")    sheet.getRange(lastRow, 1, 1, HEADERS.length).setBackground("#E8F5E9")
      return corsResponse({ ok: true, message: "제출 완료" })
    }

    if (action === "adminUpdate") {
      // id로 행 찾아서 업데이트
      const values = sheet.getDataRange().getValues()
      const idCol  = HEADERS.indexOf("id")
      for (let i = 1; i < values.length; i++) {
        if (values[i][idCol] === data.id) {
          const updatedRow = HEADERS.map(h => {
            if (["counseledBy","counselingNotes","futurePlans","status",
                 "careerConfidenceAfter","careerChange"].includes(h)) {
              return data[h] ?? values[i][HEADERS.indexOf(h)]
            }
            return values[i][HEADERS.indexOf(h)]
          })
          sheet.getRange(i + 1, 1, 1, HEADERS.length).setValues([updatedRow])
          // 완료 색상
          if (data.status === "done") {
            sheet.getRange(i + 1, 1, 1, HEADERS.length).setBackground("#E8F5E9")
          }
          return corsResponse({ ok: true, message: "업데이트 완료" })
        }
      }
      return corsResponse({ ok: false, message: "ID를 찾을 수 없습니다" })
    }

    return corsResponse({ ok: false, message: "알 수 없는 action" })

  } catch (err) {
    return corsResponse({ ok: false, error: err.toString() })
  }
}

// ── GET: 전체 데이터 반환 (관리자 대시보드용) ──────────────────────────────────
function doGet(e) {
  try {
    const sheet  = getOrCreateSheet()
    const values = sheet.getDataRange().getValues()
    if (values.length <= 1) return corsResponse({ ok: true, data: [] })

    const headers = values[0]
    const rows    = values.slice(1).map(row => {
      const obj = {}
      headers.forEach((h, i) => { obj[h] = row[i] })
      return obj
    })
    return corsResponse({ ok: true, data: rows })
  } catch (err) {
    return corsResponse({ ok: false, error: err.toString() })
  }
}
