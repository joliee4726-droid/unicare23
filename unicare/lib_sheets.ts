// lib/sheets.ts
// Google Sheets 연동 유틸리티
// 모든 Sheets 호출은 이 파일을 통해 /api/sheets 프록시로 라우팅됩니다

import type { StudentSubmission } from "@/app/page"

// 내부 API 엔드포인트 (CORS 안전)
const API = "/api/sheets"

// ── 원시 Sheets Row → StudentSubmission 변환 ─────────────────────────────────
export function rowToSubmission(row: Record<string, string>): StudentSubmission {
  return {
    id:              row.id           || Math.random().toString(36).slice(2,8).toUpperCase(),
    name:            row.name         || "",
    studentId:       row.studentId    || "",
    concern:         row.concern      || "",
    activity:        row.activity     || "",
    submittedAt:     row.submittedAt  || "",
    submittedDate:   row.submittedDate || row.submittedAt?.slice(0,10) || "",
    category:        row.category     || "기타",
    urgency:         (row.urgency as StudentSubmission["urgency"]) || "low",
    counselingNotes: row.counselingNotes || undefined,
    futurePlans:     row.futurePlans     || undefined,
    counseledBy:     row.counseledBy     || undefined,
    status:          (row.status as StudentSubmission["status"]) || "pending",
    // 확장 필드 (survey 문진표)
    ...(row.visitorType    && { visitorType:    row.visitorType }),
    ...(row.referralRoute  && { referralRoute:  row.referralRoute }),
    ...(row.isFirstVisit   && { isFirstVisit:   row.isFirstVisit }),
    ...(row.grade          && { grade:          row.grade }),
    ...(row.collegeType    && { collegeType:    row.collegeType }),
    ...(row.major          && { major:          row.major }),
    ...(row.gpa            && { gpa:            row.gpa }),
    ...(row.todayGoal      && { todayGoal:      row.todayGoal }),
    ...(row.concernStart   && { concernStart:   row.concernStart }),
    ...(row.hopeCareer     && { hopeCareer:     row.hopeCareer }),
    ...(row.careerConfidence && { careerConfidence: row.careerConfidence }),
    ...(row.careerStage    && { careerStage:    row.careerStage }),
  } as StudentSubmission
}

// ── 전체 데이터 불러오기 ──────────────────────────────────────────────────────
export async function fetchAllSubmissions(): Promise<StudentSubmission[]> {
  try {
    const res  = await fetch(API, { cache: "no-store" })
    const json = await res.json()
    if (!json.ok || !Array.isArray(json.data)) return []
    return (json.data as Record<string, string>[])
      .filter(row => row.name || row.studentId) // 빈 행 제거
      .map(rowToSubmission)
  } catch {
    return []
  }
}

// ── 학생 제출 ────────────────────────────────────────────────────────────────
export async function submitStudent(
  record: StudentSubmission & Record<string, string>
): Promise<boolean> {
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "studentSubmit", ...record }),
    })
    const json = await res.json()
    return json.ok === true
  } catch {
    return false
  }
}

// ── 관리자 상담 기록 업데이트 ─────────────────────────────────────────────────
export async function updateCounseling(
  updated: StudentSubmission
): Promise<boolean> {
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "adminUpdate", ...updated }),
    })
    const json = await res.json()
    return json.ok === true
  } catch {
    return false
  }
}
