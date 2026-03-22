// app/api/sheets/route.ts
// Next.js API Route — Google Sheets 프록시
// 클라이언트에서 직접 Sheets URL을 호출하면 CORS 오류가 날 수 있으므로
// 서버에서 대신 호출해줍니다.

import { NextRequest, NextResponse } from "next/server"

const SHEETS_URL = process.env.NEXT_PUBLIC_GOOGLE_SHEETS_URL ?? ""

// ── GET: Sheets에서 전체 데이터 읽기 ─────────────────────────────────────────
export async function GET() {
  if (!SHEETS_URL) {
    return NextResponse.json({ ok: false, error: "SHEETS_URL not configured" }, { status: 500 })
  }
  try {
    const res  = await fetch(SHEETS_URL, { cache: "no-store" })
    const data = await res.json()
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 })
  }
}

// ── POST: Sheets에 데이터 쓰기 ───────────────────────────────────────────────
export async function POST(req: NextRequest) {
  if (!SHEETS_URL) {
    return NextResponse.json({ ok: false, error: "SHEETS_URL not configured" }, { status: 500 })
  }
  try {
    const body = await req.json()
    const res  = await fetch(SHEETS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    const data = await res.json()
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 })
  }
}
