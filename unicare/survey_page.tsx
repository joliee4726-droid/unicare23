"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  GraduationCap, ChevronRight, ChevronLeft,
  CheckCircle2, Loader2, AlertTriangle,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { StudentSubmission } from "@/app/page"

const API_URL = "/api/sheets"

// ── 상수 ──────────────────────────────────────────────────────────────────────
const VISITOR_TYPES = [
  { id: "재학생",   label: "재학생",   emoji: "🎓", desc: "현재 재학 중인 학생" },
  { id: "졸업생",   label: "졸업생",   emoji: "🏛️", desc: "졸업한 동문" },
  { id: "지역청년", label: "지역청년", emoji: "🌱", desc: "지역 거주 청년" },
]

const REFERRAL_ROUTES = ["자발적 방문", "교수·교직원 권유", "친구·선배 추천", "학교 공지·SNS", "기타"]
const GRADES          = ["1학년", "2학년", "3학년", "4학년", "대학원생", "기타"]
const COLLEGE_TYPES   = ["이공계", "인문사회계", "예체능계", "기타"]
const GPA_OPTS        = ["4.0 이상", "3.5~3.9", "3.0~3.4", "2.5~2.9", "2.0~2.4", "2.0 미만", "해당없음"]
const CONCERN_START   = ["1개월 미만", "1~3개월", "3~6개월", "6개월~1년", "1년 이상", "기타"]
const CAREER_STAGES   = ["탐색 단계", "준비 단계", "지원 단계", "완료 단계", "해당없음", "기타"]
const CONFIDENCE_OPTS = ["1점 (매우 낮음)", "2점", "3점 (보통)", "4점", "5점 (매우 높음)"]
const CONCERN_CATS    = [
  { id: "학업",    emoji: "📚", desc: "학점, 시험, 수업, 집중력" },
  { id: "진로",    emoji: "🎯", desc: "취업, 전공, 미래 계획" },
  { id: "대인관계", emoji: "🤝", desc: "친구, 가족, 교수, 갈등" },
  { id: "정신건강", emoji: "💙", desc: "우울, 불안, 스트레스, 감정" },
  { id: "경제",    emoji: "💳", desc: "생활비, 장학금, 알바, 휴학" },
  { id: "취업스킬", emoji: "🛠️", desc: "자기소개서, 면접, 포트폴리오" },
  { id: "기타",    emoji: "💬", desc: "그 외 다른 어려움" },
]
const URGENCY_OPTS = [
  { id: "low"    as const, label: "여유", desc: "시간 여유가 있어 천천히 상담받고 싶습니다" },
  { id: "medium" as const, label: "보통", desc: "2~3주 내에 상담이 필요합니다" },
  { id: "high"   as const, label: "긴급", desc: "빠른 시일 내 상담이 꼭 필요합니다" },
]
const ACTIVITY_HINTS = [
  "학업 (수강 과목, 학점 현황)",
  "대외활동 (동아리, 봉사, 인턴)",
  "아르바이트 / 파트타임",
  "특별한 활동 없음",
]

// ── 타입 ──────────────────────────────────────────────────────────────────────
type VisitorType = "재학생" | "졸업생" | "지역청년" | ""

interface FormState {
  // 방문 정보 (Step 1 — 모두 공통)
  visitorType: VisitorType
  referralRoute: string
  isFirstVisit: string       // "예 (처음 방문)" | "아니오 (재방문)"
  // 재방문 → 학번+이름만
  name: string
  studentId: string
  // 첫 방문 추가 기본정보
  grade: string
  collegeType: string
  major: string
  gpa: string
  // Before 데이터
  category: string
  concernStart: string
  concern: string
  activity: string
  hopeCareer: string
  careerConfidence: string
  careerStage: string
  todayGoal: string
  // 기타 직접입력
  categoryEtc: string
  referralEtc: string
  concernStartEtc: string
  careerStageEtc: string
  // 긴급도
  urgency: "high" | "medium" | "low" | ""
}

const INIT: FormState = {
  visitorType: "", referralRoute: "", isFirstVisit: "",
  name: "", studentId: "",
  grade: "", collegeType: "", major: "", gpa: "",
  category: "", concernStart: "", concern: "", activity: "",
  hopeCareer: "", careerConfidence: "", careerStage: "", todayGoal: "",
  categoryEtc: "", referralEtc: "", concernStartEtc: "", careerStageEtc: "",
  urgency: "",
}

// ── 단계 흐름 ─────────────────────────────────────────────────────────────────
// 재방문: 방문정보 → 본인확인 → 고민유형 → Before데이터 → 상담내용 → 긴급도
// 첫방문: 방문정보 → 기본정보 → 고민유형 → Before데이터 → 상담내용 → 긴급도
function getSteps(f: FormState): string[] {
  const tail = ["고민유형", "Before데이터", "상담내용", "긴급도"]
  if (!f.isFirstVisit) return ["방문정보"]
  if (f.isFirstVisit === "아니오 (재방문)") return ["방문정보", "본인확인", ...tail]
  return ["방문정보", "기본정보", ...tail]
}

function shortId() { return Math.random().toString(36).slice(2, 8).toUpperCase() }

function detectUrgency(c: string): StudentSubmission["urgency"] {
  if (["우울","불안","힘들","죽","자해","고립","긴급","위기"].some(w => c.includes(w))) return "high"
  if (["걱정","어렵","고민","모르겠","막막"].some(w => c.includes(w))) return "medium"
  return "low"
}
function detectCategory(c: string): string {
  if (["성적","학점","시험","수업","결석","공부"].some(w => c.includes(w))) return "학업"
  if (["진로","취업","취직","졸업","직장"].some(w => c.includes(w))) return "진로"
  if (["친구","관계","갈등","고립","룸메"].some(w => c.includes(w))) return "대인관계"
  if (["우울","불안","스트레스","힘들","자해"].some(w => c.includes(w))) return "정신건강"
  if (["장학금","생활비","알바","아르바이트","돈"].some(w => c.includes(w))) return "경제"
  return "기타"
}

// ── 공통 UI ───────────────────────────────────────────────────────────────────
function SectionHeader({ num, title, sub, gold = true }: { num: string; title: string; sub: string; gold?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-xl p-4 mb-5", gold ? "bg-[#c8a97a]" : "bg-[#7aaac8]")}>
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/30 text-white font-bold text-lg">{num}</div>
      <div>
        <p className="font-semibold text-white text-[15px] leading-tight">{title}</p>
        <p className="text-white/80 text-[12px] mt-0.5">{sub}</p>
      </div>
    </div>
  )
}

function PillGroup({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2 mt-1">
      {options.map(o => (
        <button key={o} type="button" onClick={() => onChange(o)}
          className={cn("rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-all",
            value === o
              ? "border-foreground bg-foreground text-background"
              : "border-border bg-background text-muted-foreground hover:border-foreground/40"
          )}>{o}</button>
      ))}
    </div>
  )
}

function Field({ label, required, optional, children }: { label: string; required?: boolean; optional?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[13px] font-medium">
        {label}
        {required && <span className="text-destructive ml-0.5">*</span>}
        {optional && <span className="text-[11px] text-muted-foreground font-normal ml-1">선택</span>}
      </Label>
      {children}
    </div>
  )
}

// ── Step 1: 방문 정보 (유형 + 신청경로 + 첫방문 여부) ─────────────────────────
function StepVisitInfo({ f, set }: { f: FormState; set: (k: keyof FormState, v: string) => void }) {
  return (
    <div>
      <SectionHeader num="01" title="방문 정보" sub="상담 신청 정보를 알려주세요" gold />
      <div className="space-y-5">

        <Field label="방문자 유형" required>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 mt-1">
            {VISITOR_TYPES.map(vt => (
              <button key={vt.id} type="button" onClick={() => set("visitorType", vt.id)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border-2 p-3 text-left transition-all",
                  f.visitorType === vt.id
                    ? "border-foreground bg-foreground"
                    : "border-border bg-background hover:border-foreground/30"
                )}
              >
                <span className="text-xl shrink-0">{vt.emoji}</span>
                <div>
                  <p className={cn("font-semibold text-[13px]", f.visitorType === vt.id ? "text-background" : "text-foreground")}>{vt.label}</p>
                  <p className={cn("text-[10px]", f.visitorType === vt.id ? "text-background/70" : "text-muted-foreground")}>{vt.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </Field>

        <Field label="상담 신청 경로" required>
          <PillGroup options={REFERRAL_ROUTES} value={f.referralRoute} onChange={v => set("referralRoute", v)} />
          {f.referralRoute === "기타" && (
            <Input className="mt-2" placeholder="신청 경로를 직접 입력해 주세요"
              value={f.referralEtc} onChange={e => set("referralEtc", e.target.value)} />
          )}
        </Field>

        <Field label="첫 방문 여부" required>
          <div className="grid grid-cols-2 gap-3 mt-1">
            {["예 (처음 방문)", "아니오 (재방문)"].map(opt => (
              <button key={opt} type="button" onClick={() => set("isFirstVisit", opt)}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl border-2 py-4 transition-all",
                  f.isFirstVisit === opt
                    ? opt === "예 (처음 방문)"
                      ? "border-[#c8a97a] bg-[#fdf6ee]"
                      : "border-[#7aaac8] bg-[#eef5fa]"
                    : "border-border bg-background hover:border-foreground/30"
                )}
              >
                <span className="text-2xl">{opt === "예 (처음 방문)" ? "✨" : "🔄"}</span>
                <span className={cn("text-[13px] font-semibold",
                  f.isFirstVisit === opt
                    ? opt === "예 (처음 방문)" ? "text-[#7a5c20]" : "text-[#1a4f6e]"
                    : "text-foreground"
                )}>
                  {opt === "예 (처음 방문)" ? "처음 방문" : "재방문"}
                </span>
                <span className={cn("text-[10px]",
                  f.isFirstVisit === opt
                    ? opt === "예 (처음 방문)" ? "text-[#a07830]" : "text-[#2a6e8e]"
                    : "text-muted-foreground"
                )}>
                  {opt === "예 (처음 방문)" ? "모든 정보 입력" : "학번+이름만 입력"}
                </span>
              </button>
            ))}
          </div>
        </Field>

      </div>
    </div>
  )
}

// ── Step 재방문: 본인확인 (학번 + 이름) ──────────────────────────────────────
function StepReturnId({ f, set }: { f: FormState; set: (k: keyof FormState, v: string) => void }) {
  return (
    <div>
      <SectionHeader num="02" title="본인 확인" sub="학번과 이름을 입력해 주세요" gold={false} />
      <div className="space-y-4">
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
          <p className="text-[12px] text-blue-700">재방문 학생은 학번과 이름만 입력하시면 됩니다.</p>
        </div>
        <Field label="학번" required>
          <Input placeholder="20240001" value={f.studentId} onChange={e => set("studentId", e.target.value)} />
        </Field>
        <Field label="이름" required>
          <Input placeholder="홍길동" value={f.name} onChange={e => set("name", e.target.value)} />
        </Field>
      </div>
    </div>
  )
}

// ── Step 첫방문: 기본정보 전체 ────────────────────────────────────────────────
function StepBasicInfo({ f, set }: { f: FormState; set: (k: keyof FormState, v: string) => void }) {
  return (
    <div>
      <SectionHeader num="02" title="기본 정보" sub="학생 기본 정보를 입력해 주세요" gold />
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="학번" required>
            <Input placeholder="20240001" value={f.studentId} onChange={e => set("studentId", e.target.value)} />
          </Field>
          <Field label="이름" required>
            <Input placeholder="홍길동" value={f.name} onChange={e => set("name", e.target.value)} />
          </Field>
        </div>
        <Field label="학년" required>
          <PillGroup options={GRADES} value={f.grade} onChange={v => set("grade", v)} />
        </Field>
        <Field label="계열" required>
          <PillGroup options={COLLEGE_TYPES} value={f.collegeType} onChange={v => set("collegeType", v)} />
        </Field>
        <Field label="전공" required>
          <Input placeholder="컴퓨터공학과" value={f.major} onChange={e => set("major", e.target.value)} />
        </Field>
        <Field label="학점 (GPA)" optional>
          <PillGroup options={GPA_OPTS} value={f.gpa} onChange={v => set("gpa", v)} />
        </Field>
      </div>
    </div>
  )
}

// ── Step: 고민 유형 ────────────────────────────────────────────────────────────
function StepCategory({ f, set, num }: { f: FormState; set: (k: keyof FormState, v: string) => void; num: string }) {
  return (
    <div>
      <SectionHeader num={num} title="주요 고민 유형" sub="가장 가까운 유형을 하나 선택해 주세요" gold={false} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {CONCERN_CATS.map(cat => (
          <button key={cat.id} type="button" onClick={() => set("category", cat.id)}
            className={cn(
              "relative flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all",
              f.category === cat.id
                ? "border-foreground bg-foreground"
                : "border-border bg-background hover:border-foreground/30 hover:bg-muted/40"
            )}
          >
            <span className="text-2xl">{cat.emoji}</span>
            <div>
              <p className={cn("font-semibold text-[14px]", f.category === cat.id ? "text-background" : "text-foreground")}>{cat.id}</p>
              <p className={cn("text-[11px] mt-0.5 leading-snug", f.category === cat.id ? "text-background/70" : "text-muted-foreground")}>{cat.desc}</p>
            </div>
            {f.category === cat.id && (
              <div className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-background/20">
                <CheckCircle2 className="h-3.5 w-3.5 text-background" />
              </div>
            )}
          </button>
        ))}
      </div>
      {f.category === "기타" && (
        <div className="mt-3">
          <Input placeholder="고민 유형을 직접 입력해 주세요"
            value={f.categoryEtc} onChange={e => set("categoryEtc", e.target.value)} />
        </div>
      )}
    </div>
  )
}

// ── Step: Before 데이터 ────────────────────────────────────────────────────────
function StepBeforeData({ f, set, num }: { f: FormState; set: (k: keyof FormState, v: string) => void; num: string }) {
  return (
    <div>
      <SectionHeader num={num} title="상담 전 상태" sub="상담 전 현재 상태를 알려주세요 (Before 데이터)" gold />
      <div className="space-y-5">
        <Field label="고민 시작 시점" required>
          <PillGroup options={CONCERN_START} value={f.concernStart} onChange={v => set("concernStart", v)} />
          {f.concernStart === "기타" && (
            <Input className="mt-2" placeholder="고민 시작 시점을 직접 입력해 주세요"
              value={f.concernStartEtc} onChange={e => set("concernStartEtc", e.target.value)} />
          )}
        </Field>
        <Field label="희망 진로·직군" optional>
          <Input placeholder="예) IT 개발자, 공무원, 대학원 진학 등"
            value={f.hopeCareer} onChange={e => set("hopeCareer", e.target.value)} />
        </Field>
        <Field label="진로 준비 자신감 (1~5점)" optional>
          <p className="text-[11px] text-muted-foreground mb-2">상담 전 출발점 기록 — 상담 후 변화를 비교합니다</p>
          <PillGroup options={CONFIDENCE_OPTS} value={f.careerConfidence} onChange={v => set("careerConfidence", v)} />
        </Field>
        <Field label="취업 준비 단계" optional>
          <PillGroup options={CAREER_STAGES} value={f.careerStage} onChange={v => set("careerStage", v)} />
          {f.careerStage === "기타" && (
            <Input className="mt-2" placeholder="취업 준비 단계를 직접 입력해 주세요"
              value={f.careerStageEtc} onChange={e => set("careerStageEtc", e.target.value)} />
          )}
        </Field>
        <Field label="오늘 상담 목표" required>
          <Textarea
            placeholder="예) 진로 방향을 정하고 싶습니다 / 취업 준비 방법을 알고 싶습니다 / 감정 정리가 필요합니다"
            value={f.todayGoal} onChange={e => set("todayGoal", e.target.value)}
            className="min-h-[80px] resize-none text-[13px] leading-relaxed"
          />
        </Field>
      </div>
    </div>
  )
}

// ── Step: 상담 내용 ────────────────────────────────────────────────────────────
function StepContent({ f, set, num }: { f: FormState; set: (k: keyof FormState, v: string) => void; num: string }) {
  const catInfo = CONCERN_CATS.find(c => c.id === f.category)
  return (
    <div>
      <SectionHeader num={num} title="고민 구체 내용" sub="고민 내용과 현재 활동을 작성해 주세요" gold={false} />
      <div className="space-y-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-[13px] font-medium">고민 내용 <span className="text-destructive">*</span></Label>
            <span className={cn("text-[11px] tabular-nums", f.concern.length >= 10 ? "text-green-600" : "text-muted-foreground")}>{f.concern.length}자</span>
          </div>
          {catInfo && (
            <div className="flex items-center gap-1.5 rounded-lg border bg-muted/40 px-3 py-2">
              <span className="text-base">{catInfo.emoji}</span>
              <span className="text-[12px] text-muted-foreground">선택 유형: <strong className="text-foreground">{catInfo.id}</strong> — {catInfo.desc}</span>
            </div>
          )}
          <Textarea
            placeholder="학생의 언어로 자유롭게 작성해 주세요. (최소 10자)"
            value={f.concern} onChange={e => set("concern", e.target.value)}
            className="min-h-[130px] resize-none text-[13px] leading-relaxed"
          />
        </div>
        <div className="space-y-2">
          <Label className="text-[13px] font-medium">고민 중 하고 있는 활동 <span className="text-destructive">*</span></Label>
          <p className="text-[12px] text-muted-foreground">활동 여부에 따라 맞춤 조언의 근거가 됩니다.</p>
          <div className="flex flex-wrap gap-1.5">
            {ACTIVITY_HINTS.map(hint => (
              <button key={hint} type="button"
                onClick={() => { const c = f.activity.trim(); if (!c.includes(hint)) set("activity", c ? `${c}, ${hint}` : hint) }}
                className="rounded-full border border-dashed border-border px-2.5 py-1 text-[11px] text-muted-foreground hover:border-foreground/40 hover:text-foreground transition-colors"
              >+ {hint}</button>
            ))}
          </div>
          <Textarea
            placeholder="예) 스터디 그룹, 편의점 알바 주 3회, 취업 동아리 활동 중"
            value={f.activity} onChange={e => set("activity", e.target.value)}
            className="min-h-[90px] resize-none text-[13px] leading-relaxed"
          />
        </div>
      </div>
    </div>
  )
}

// ── Step: 긴급도 ───────────────────────────────────────────────────────────────
function StepUrgency({ f, set, num }: { f: FormState; set: (k: keyof FormState, v: string) => void; num: string }) {
  const urgColor = {
    low:    { sel: "border-blue-400 bg-blue-50",     label: "text-blue-800",   desc: "text-blue-700",   dot: "border-blue-400 bg-blue-100",   icon: "text-blue-500" },
    medium: { sel: "border-yellow-400 bg-yellow-50", label: "text-yellow-800", desc: "text-yellow-700", dot: "border-yellow-400 bg-yellow-100", icon: "text-yellow-500" },
    high:   { sel: "border-red-400 bg-red-50",       label: "text-red-800",    desc: "text-red-700",    dot: "border-red-400 bg-red-100",      icon: "text-red-500" },
  }
  return (
    <div>
      <SectionHeader num={num} title="긴급도 선택" sub="현재 상담이 얼마나 시급한지 알려주세요" gold />
      <div className="space-y-3">
        {URGENCY_OPTS.map(opt => {
          const cfg = urgColor[opt.id]; const isSel = f.urgency === opt.id
          return (
            <button key={opt.id} type="button" onClick={() => set("urgency", opt.id)}
              className={cn("w-full flex items-center gap-4 rounded-xl border-2 p-4 text-left transition-all",
                isSel ? cfg.sel : "border-border bg-background hover:border-border/80 hover:bg-muted/30"
              )}
            >
              <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-lg", isSel ? cfg.dot : "border-border bg-muted")}>
                {opt.id === "high" ? "🔴" : opt.id === "medium" ? "🟡" : "🔵"}
              </div>
              <div className="flex-1 min-w-0">
                <p className={cn("font-semibold text-[15px]", isSel ? cfg.label : "text-foreground")}>{opt.label}</p>
                <p className={cn("text-[12px] mt-0.5", isSel ? cfg.desc : "text-muted-foreground")}>{opt.desc}</p>
              </div>
              {isSel && <CheckCircle2 className={cn("h-5 w-5 shrink-0", cfg.icon)} />}
            </button>
          )
        })}
      </div>
      {f.urgency === "high" && (
        <Alert className="mt-4 border-red-200 bg-red-50">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-[12px] text-red-700">긴급 상담으로 접수됩니다. 위기 상황이라면 학생상담센터로 즉시 연락해 주세요.</AlertDescription>
        </Alert>
      )}
    </div>
  )
}

// ── 완료 화면 ─────────────────────────────────────────────────────────────────
function DoneScreen({ f, onReset }: { f: FormState; onReset: () => void }) {
  const urgLabel = URGENCY_OPTS.find(o => o.id === f.urgency)
  const urgBadge = { high: "bg-red-50 text-red-700 border-red-200", medium: "bg-yellow-50 text-yellow-700 border-yellow-200", low: "bg-blue-50 text-blue-700 border-blue-200" }[f.urgency as "high"|"medium"|"low"] ?? ""
  const isReturn = f.isFirstVisit === "아니오 (재방문)"

  const rows: [string, string][] = [
    ["방문 유형", VISITOR_TYPES.find(v => v.id === f.visitorType)?.label ?? f.visitorType],
    ["신청 경로", f.referralRoute],
    ["방문 구분", isReturn ? "재방문" : "첫 방문"],
    ["이름", f.name],
    ["학번", f.studentId],
    ...(!isReturn && f.grade ? [["학년", f.grade] as [string,string]] : []),
    ...(!isReturn && f.collegeType ? [["계열", f.collegeType] as [string,string]] : []),
    ...(!isReturn && f.major ? [["전공", f.major] as [string,string]] : []),
    ...(!isReturn && f.gpa ? [["학점", f.gpa] as [string,string]] : []),
    ["고민 유형", f.category],
    ...(f.concernStart ? [["고민 시작", f.concernStart] as [string,string]] : []),
    ...(f.hopeCareer ? [["희망 진로", f.hopeCareer] as [string,string]] : []),
    ...(f.careerConfidence ? [["자신감", f.careerConfidence] as [string,string]] : []),
    ...(f.careerStage ? [["준비 단계", f.careerStage] as [string,string]] : []),
    ["긴급도", urgLabel?.label ?? ""],
  ].filter(([, v]) => v) as [string, string][]

  return (
    <div className="flex flex-col items-center gap-6 py-8 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-green-300 bg-green-50">
        <CheckCircle2 className="h-8 w-8 text-green-500" />
      </div>
      <div>
        <h2 className="text-xl font-bold tracking-tight">문진표 제출 완료</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">{f.name}님의 상담 신청이 접수되었습니다.<br />담당 상담사가 검토 후 연락드릴 예정입니다.</p>
      </div>
      <div className="w-full max-w-sm rounded-xl border bg-muted/30 p-4 text-left space-y-2">
        <p className="text-[13px] font-medium mb-1">접수 내역 요약</p>
        {rows.map(([label, val]) => (
          <div key={label} className="flex justify-between text-[13px]">
            <span className="text-muted-foreground">{label}</span>
            {label === "긴급도"
              ? <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium", urgBadge)}>{val}</span>
              : <span className="font-medium text-foreground max-w-[60%] text-right">{val}</span>}
          </div>
        ))}
      </div>
      {f.urgency === "high" && (
        <Alert className="w-full max-w-sm border-red-200 bg-red-50">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-[12px] text-red-700">긴급 상담으로 처리됩니다. 상담사가 우선적으로 연락드립니다.</AlertDescription>
        </Alert>
      )}
      <Button variant="outline" onClick={onReset} className="gap-2">↺ 새 문진표 작성</Button>
    </div>
  )
}

// ── 유효성 검사 ───────────────────────────────────────────────────────────────
function canProceed(step: string, f: FormState): { ok: boolean; hint: string } {
  switch (step) {
    case "방문정보":
      return { ok: !!(f.visitorType && f.referralRoute && f.isFirstVisit), hint: "방문자 유형, 신청 경로, 첫 방문 여부를 모두 선택해 주세요" }
    case "본인확인":
      return { ok: !!(f.studentId && f.name), hint: "학번과 이름을 입력해 주세요" }
    case "기본정보":
      return { ok: !!(f.studentId && f.name && f.grade && f.collegeType && f.major), hint: "학번, 이름, 학년, 계열, 전공을 입력해 주세요" }
    case "고민유형":
      return { ok: !!f.category, hint: "고민 유형을 선택해 주세요" }
    case "Before데이터":
      return { ok: !!(f.concernStart && f.todayGoal.trim().length >= 5), hint: "고민 시작 시점과 오늘 상담 목표(5자 이상)를 입력해 주세요" }
    case "상담내용":
      return { ok: f.concern.length >= 10 && f.activity.length >= 3, hint: "고민 내용(10자 이상)과 활동 내용을 작성해 주세요" }
    case "긴급도":
      return { ok: !!f.urgency, hint: "긴급도를 선택해 주세요" }
    default:
      return { ok: true, hint: "" }
  }
}

// ── 메인 페이지 ───────────────────────────────────────────────────────────────
export default function SurveyPage() {
  const [stepIdx, setStepIdx]       = useState(0)
  const [done, setDone]             = useState(false)
  const [form, setForm]             = useState<FormState>(INIT)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError]           = useState("")

  const set = (k: keyof FormState, v: string) => setForm(p => ({ ...p, [k]: v }))

  const steps = getSteps(form)
  const currentStep = steps[stepIdx] ?? "방문정보"
  const { ok, hint } = canProceed(currentStep, form)
  const progress = steps.length <= 1 ? 0 : (stepIdx / (steps.length - 1)) * 100
  const stepNum = String(stepIdx + 1).padStart(2, "0")

  const handleNext = async () => {
    if (!ok) return
    if (stepIdx < steps.length - 1) {
      setStepIdx(s => s + 1)
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
    setSubmitting(true); setError("")
    const now = new Date()
    const record: StudentSubmission = {
      id: shortId(),
      name: form.name, studentId: form.studentId,
      concern: form.concern, activity: form.activity,
      submittedAt: now.toLocaleString("ko-KR"),
      submittedDate: now.toISOString().slice(0, 10),
      category: form.category || detectCategory(form.concern),
      urgency: (form.urgency as StudentSubmission["urgency"]) || detectUrgency(form.concern),
      status: "pending", counseledBy: "학생",
    }
    try {
      try {
        await fetch(API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
            action: "studentSubmit", ...record,
            visitorType: form.visitorType, referralRoute: form.referralRoute,
            isFirstVisit: form.isFirstVisit, grade: form.grade,
            collegeType: form.collegeType, major: form.major, gpa: form.gpa,
            concernStart: form.concernStart, hopeCareer: form.hopeCareer,
            careerConfidence: form.careerConfidence, careerStage: form.careerStage,
            todayGoal: form.todayGoal,
            categoryEtc: form.categoryEtc,
            referralEtc: form.referralEtc,
            concernStartEtc: form.concernStartEtc,
            careerStageEtc: form.careerStageEtc,
          }),
        })
      }
      setDone(true)
    } catch { setError("제출 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.") }
    finally { setSubmitting(false) }
  }

  const handleReset = () => { setForm(INIT); setStepIdx(0); setDone(false); setError(""); window.scrollTo({ top: 0, behavior: "smooth" }) }

  function renderStep() {
    switch (currentStep) {
      case "방문정보":    return <StepVisitInfo f={form} set={set} />
      case "본인확인":    return <StepReturnId f={form} set={set} />
      case "기본정보":    return <StepBasicInfo f={form} set={set} />
      case "고민유형":    return <StepCategory f={form} set={set} num={stepNum} />
      case "Before데이터": return <StepBeforeData f={form} set={set} num={stepNum} />
      case "상담내용":    return <StepContent f={form} set={set} num={stepNum} />
      case "긴급도":     return <StepUrgency f={form} set={set} num={stepNum} />
      default: return null
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-13 max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-foreground text-background">
              <GraduationCap className="h-3.5 w-3.5" />
            </div>
            <span className="text-[14px] font-semibold tracking-tight">UNICARE</span>
            <span className="hidden sm:inline text-[12px] text-muted-foreground">· 상담 사전 문진표</span>
          </div>
          {!done && <span className="text-[12px] text-muted-foreground">{stepIdx + 1} / {steps.length} 단계</span>}
        </div>
        {!done && (
          <div className="h-0.5 bg-border/40">
            <div className="h-full bg-foreground transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
        )}
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8">
        {!done && (
          <div className="mb-6 text-center">
            <h1 className="text-xl font-bold tracking-tight">학생 상담 사전 문진표</h1>
            <p className="mt-1 text-[13px] text-muted-foreground">작성하신 정보는 상담 배정에만 활용되며 안전하게 보호됩니다.</p>
            <div className="mt-4 flex items-center justify-center gap-1.5">
              {steps.map((_, i) => (
                <div key={i} className={cn("h-1.5 rounded-full transition-all duration-300",
                  i < stepIdx ? "w-8 bg-foreground" : i === stepIdx ? "w-12 bg-foreground" : "w-4 bg-border"
                )} />
              ))}
            </div>
          </div>
        )}

        {done ? <DoneScreen f={form} onReset={handleReset} /> : (
          <div className="rounded-2xl border border-border/60 bg-background p-6 shadow-sm">
            {renderStep()}
            {error && <Alert variant="destructive" className="mt-4"><AlertDescription className="text-[13px]">{error}</AlertDescription></Alert>}
            <div className="mt-6 flex items-center gap-3">
              {stepIdx > 0 && (
                <Button variant="outline" onClick={() => { setStepIdx(s => s - 1); window.scrollTo({ top: 0, behavior: "smooth" }) }} className="gap-1.5">
                  <ChevronLeft className="h-4 w-4" />이전
                </Button>
              )}
              <Button className="flex-1 gap-1.5" disabled={!ok || submitting} onClick={handleNext}>
                {submitting ? <><Loader2 className="h-4 w-4 animate-spin" />제출 중…</>
                  : stepIdx === steps.length - 1 ? <><CheckCircle2 className="h-4 w-4" />문진표 제출</>
                  : <>다음<ChevronRight className="h-4 w-4" /></>}
              </Button>
            </div>
            {!ok && hint && <p className="mt-2 text-center text-[11px] text-muted-foreground">{hint}</p>}
          </div>
        )}
      </main>
    </div>
  )
}
