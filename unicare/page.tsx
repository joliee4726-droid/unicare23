"use client"

import { useState, useMemo, useEffect, useCallback } from "react"
import { Navbar, type UserMode, type AdminTab } from "@/components/layout/navbar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Dialog, DialogContent, DialogDescription,
  DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  Table, TableBody, TableCell,
  TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  ChartContainer, ChartTooltip, ChartTooltipContent,
} from "@/components/ui/chart"
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid,
} from "recharts"
import {
  CheckCircle2, Loader2, ClipboardList, Users, SendHorizonal,
  FileEdit, TrendingUp, BarChart3, AlertTriangle, BookOpen,
  Activity, Download, Search, UserCheck, Clock, RefreshCw,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { fetchAllSubmissions, submitStudent, updateCounseling } from "@/lib/sheets"

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────
export interface StudentSubmission {
  id: string
  name: string
  studentId: string
  concern: string
  activity: string
  submittedAt: string
  submittedDate: string
  category: string
  urgency: "high" | "medium" | "low"
  counselingNotes?: string
  futurePlans?: string
  counseledBy?: string
  status: "pending" | "in-progress" | "done"
  // 확장 (survey 문진표)
  visitorType?: string
  referralRoute?: string
  isFirstVisit?: string
  grade?: string
  collegeType?: string
  major?: string
  gpa?: string
  todayGoal?: string
  concernStart?: string
  hopeCareer?: string
  careerConfidence?: string
  careerStage?: string
  [key: string]: string | undefined
}

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────
const CONCERN_CATEGORIES = ["학업", "진로", "취업스킬", "대인관계", "정신건강", "경제", "기타"] as const

const URGENCY_CONFIG = {
  high:   { label: "긴급", color: "bg-red-100 text-red-700 border-red-200",       dot: "bg-red-500"    },
  medium: { label: "보통", color: "bg-yellow-100 text-yellow-700 border-yellow-200", dot: "bg-yellow-500" },
  low:    { label: "여유", color: "bg-blue-100 text-blue-700 border-blue-200",     dot: "bg-blue-500"   },
}

const STATUS_CONFIG = {
  pending:       { label: "대기중", variant: "outline"   as const },
  "in-progress": { label: "진행중", variant: "secondary" as const },
  done:          { label: "완료",   variant: "default"   as const },
}

const CHART_COLORS = ["#1e3a5f", "#2d5a8a", "#f97316", "#fb923c", "#6366f1", "#10b981", "#c8a97a"]

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────
function shortId() { return Math.random().toString(36).slice(2, 8).toUpperCase() }

function detectUrgency(concern: string): StudentSubmission["urgency"] {
  const high = ["우울","불안","힘들","죽","자해","고립","긴급","위기"]
  const med  = ["걱정","어렵","고민","모르겠","막막"]
  const txt  = concern.toLowerCase()
  if (high.some(w => txt.includes(w))) return "high"
  if (med.some(w => txt.includes(w)))  return "medium"
  return "low"
}

function detectCategory(concern: string): string {
  const txt = concern.toLowerCase()
  if (["성적","학점","시험","수업","결석","공부"].some(w => txt.includes(w))) return "학업"
  if (["진로","취업","취직","졸업","직장"].some(w => txt.includes(w))) return "진로"
  if (["자기소개서","면접","포트폴리오","스킬"].some(w => txt.includes(w))) return "취업스킬"
  if (["친구","관계","갈등","고립","룸메"].some(w => txt.includes(w))) return "대인관계"
  if (["우울","불안","스트레스","힘들","자해"].some(w => txt.includes(w))) return "정신건강"
  if (["장학금","생활비","알바","아르바이트","돈"].some(w => txt.includes(w))) return "경제"
  return "기타"
}

// ─────────────────────────────────────────────────────────────────────────────
// KPI CARD
// ─────────────────────────────────────────────────────────────────────────────
function KpiCard({ title, value, sub, icon, trend }: {
  title: string; value: string|number; sub?: string
  icon: React.ReactNode; trend?: "up"|"down"|"flat"
}) {
  const TrendIcon = trend === "up" ? TrendingUp : trend === "down" ? TrendingUp : TrendingUp
  const trendColor = trend === "up" ? "text-green-500" : trend === "down" ? "text-red-500" : "text-muted-foreground"
  return (
    <Card className="border-border/60">
      <CardContent className="pt-5 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[12px] font-medium text-muted-foreground uppercase tracking-wide">{title}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{value}</p>
            {sub && <p className="mt-0.5 text-[12px] text-muted-foreground">{sub}</p>}
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">{icon}</div>
        </div>
      </CardContent>
    </Card>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// STUDENT FORM  (→ Sheets 직접 저장)
// ─────────────────────────────────────────────────────────────────────────────
function StudentForm({ onSubmit }: { onSubmit: (r: StudentSubmission) => void }) {
  const [form, setForm] = useState({ name:"", studentId:"", concern:"", activity:"" })
  const [status, setStatus] = useState<"idle"|"loading"|"success"|"error">("idle")
  const isValid = form.name && form.studentId && form.concern && form.activity
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }))

  const handleSubmit = async () => {
    if (!isValid) return
    setStatus("loading")
    const now = new Date()
    const record: StudentSubmission = {
      id: shortId(), ...form,
      submittedAt: now.toLocaleString("ko-KR"),
      submittedDate: now.toISOString().slice(0,10),
      category: detectCategory(form.concern),
      urgency: detectUrgency(form.concern),
      status: "pending",
      counseledBy: "학생",
    }
    const ok = await submitStudent(record as StudentSubmission & Record<string,string>)
    if (ok) {
      onSubmit(record)
      setForm({ name:"", studentId:"", concern:"", activity:"" })
      setStatus("success")
      setTimeout(() => setStatus("idle"), 4000)
    } else {
      setStatus("error")
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10">
      <div className="mb-8 text-center">
        <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-foreground text-background">
          <ClipboardList className="h-5 w-5" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">학생 상담 신청</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">아래 정보를 입력하면 상담사에게 전달됩니다.</p>
      </div>
      <Card className="border-border/60 shadow-sm">
        <CardContent className="space-y-5 pt-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[13px]">이름 <span className="text-destructive">*</span></Label>
              <Input placeholder="홍길동" value={form.name} onChange={set("name")} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px]">학번 <span className="text-destructive">*</span></Label>
              <Input placeholder="20240001" value={form.studentId} onChange={set("studentId")} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-[13px]">고민 내용 <span className="text-destructive">*</span></Label>
            <Textarea placeholder="현재 겪고 있는 어려움이나 고민을 자유롭게 작성해 주세요." value={form.concern} onChange={set("concern")} className="min-h-[110px] resize-none" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-[13px]">활동 내용 <span className="text-destructive">*</span></Label>
            <Textarea placeholder="최근 학업, 동아리, 아르바이트 등의 활동 내용을 입력해 주세요." value={form.activity} onChange={set("activity")} className="min-h-[100px] resize-none" />
          </div>
          {status === "success" && (
            <Alert className="border-green-200 bg-green-50 text-green-800">
              <CheckCircle2 className="h-4 w-4" />
              <AlertDescription className="text-[13px]">상담 신청이 완료되었습니다. Google Sheets에 저장되었습니다.</AlertDescription>
            </Alert>
          )}
          {status === "error" && (
            <Alert variant="destructive">
              <AlertDescription className="text-[13px]">제출 중 오류가 발생했습니다. 다시 시도해 주세요.</AlertDescription>
            </Alert>
          )}
          <Button className="w-full gap-2" disabled={!isValid || status === "loading"} onClick={handleSubmit}>
            {status === "loading" ? <><Loader2 className="h-4 w-4 animate-spin"/>제출 중…</> : <><SendHorizonal className="h-4 w-4"/>상담 신청 제출</>}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// OVERVIEW DASHBOARD
// ─────────────────────────────────────────────────────────────────────────────
function OverviewDashboard({ submissions, loading, onRefresh }: {
  submissions: StudentSubmission[]; loading: boolean; onRefresh: () => void
}) {
  const total   = submissions.length
  const pending = submissions.filter(s => s.status === "pending").length
  const done    = submissions.filter(s => s.status === "done").length
  const high    = submissions.filter(s => s.urgency === "high").length
  const rate    = total > 0 ? Math.round((done/total)*100) : 0

  const catData = CONCERN_CATEGORIES.map(c => ({
    name: c, value: submissions.filter(s => s.category === c).length
  })).filter(d => d.value > 0)

  const today = new Date()
  const weekData = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today); d.setDate(today.getDate()-(6-i))
    const key = d.toISOString().slice(0,10)
    return {
      label: `${d.getMonth()+1}/${d.getDate()}`,
      신규: submissions.filter(s => s.submittedDate === key).length,
      완료: submissions.filter(s => s.submittedDate === key && s.status === "done").length,
    }
  })

  const recent = [...submissions].sort((a,b) => b.submittedAt.localeCompare(a.submittedAt)).slice(0,5)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">대시보드</h2>
        <Button variant="outline" size="sm" onClick={onRefresh} disabled={loading} className="gap-1.5">
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          {loading ? "로딩 중…" : "새로고침"}
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="전체 신청" value={total} sub="누적 상담 신청" icon={<Users className="h-4 w-4"/>} trend="up"/>
        <KpiCard title="대기 중" value={pending} sub="처리 필요 건수" icon={<Clock className="h-4 w-4"/>}/>
        <KpiCard title="완료율" value={`${rate}%`} sub={`${done}/${total}건`} icon={<UserCheck className="h-4 w-4"/>} trend="up"/>
        <KpiCard title="긴급 상담" value={high} sub="즉시 조치 필요" icon={<AlertTriangle className="h-4 w-4"/>}/>
      </div>

      <Card className="border-border/60">
        <CardHeader className="pb-2"><CardTitle className="text-[14px] font-semibold">상담 처리 현황</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {[
            { label:"완료",  count:done,    color:"bg-foreground", pct:rate },
            { label:"진행중", count:submissions.filter(s=>s.status==="in-progress").length, color:"bg-yellow-400", pct:total>0?Math.round(submissions.filter(s=>s.status==="in-progress").length/total*100):0 },
            { label:"대기중", count:pending, color:"bg-muted-foreground/30", pct:total>0?Math.round(pending/total*100):0 },
          ].map(r => (
            <div key={r.label} className="space-y-1">
              <div className="flex justify-between text-[12px]">
                <span className="font-medium">{r.label}</span>
                <span className="text-muted-foreground">{r.count}건 · {r.pct}%</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className={`h-full rounded-full transition-all ${r.color}`} style={{ width:`${r.pct}%` }} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-[14px] font-semibold">주간 신청·완료 추이</CardTitle>
            <CardDescription className="text-[12px]">최근 7일 (Google Sheets 실시간)</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={{ 신규:{color:"#1e3a5f"}, 완료:{color:"#f97316"} }} className="h-[180px]">
              <BarChart data={weekData} barSize={14} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))"/>
                <XAxis dataKey="label" tick={{ fontSize:11 }}/>
                <YAxis tick={{ fontSize:11 }} allowDecimals={false}/>
                <ChartTooltip content={<ChartTooltipContent/>}/>
                <Bar dataKey="신규" fill="#1e3a5f" radius={[3,3,0,0]}/>
                <Bar dataKey="완료" fill="#f97316" radius={[3,3,0,0]}/>
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader className="pb-2"><CardTitle className="text-[14px] font-semibold">고민 유형 분포</CardTitle></CardHeader>
          <CardContent>
            {catData.length === 0
              ? <div className="flex h-[180px] items-center justify-center text-sm text-muted-foreground">데이터 없음</div>
              : (
                <div className="flex items-center gap-4">
                  <ChartContainer config={{}} className="h-[160px] w-[160px] shrink-0">
                    <PieChart>
                      <Pie data={catData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={40}>
                        {catData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i%CHART_COLORS.length]}/>)}
                      </Pie>
                      <ChartTooltip content={<ChartTooltipContent/>}/>
                    </PieChart>
                  </ChartContainer>
                  <div className="space-y-1.5 flex-1 min-w-0">
                    {catData.map((d,i) => (
                      <div key={d.name} className="flex items-center gap-2 text-[12px]">
                        <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background:CHART_COLORS[i%CHART_COLORS.length] }}/>
                        <span className="truncate font-medium">{d.name}</span>
                        <span className="ml-auto text-muted-foreground tabular-nums">{d.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/60">
        <CardHeader className="pb-2"><CardTitle className="text-[14px] font-semibold">최근 신청 현황</CardTitle></CardHeader>
        <CardContent className="p-0">
          {recent.length === 0
            ? <p className="py-8 text-center text-sm text-muted-foreground">신청 내역이 없습니다.</p>
            : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[70px]">이름</TableHead>
                    <TableHead>고민 유형</TableHead>
                    <TableHead>긴급도</TableHead>
                    <TableHead className="text-right">제출일시</TableHead>
                    <TableHead className="text-center">상태</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recent.map(s => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell><Badge variant="outline" className="text-[11px]">{s.category}</Badge></TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${URGENCY_CONFIG[s.urgency].color}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${URGENCY_CONFIG[s.urgency].dot}`}/>
                          {URGENCY_CONFIG[s.urgency].label}
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-[11px] text-muted-foreground">{s.submittedAt}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant={STATUS_CONFIG[s.status].variant} className="text-[10px]">{STATUS_CONFIG[s.status].label}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
        </CardContent>
      </Card>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// STUDENT LIST + COUNSELING MODAL  (Sheets 실시간 업데이트)
// ─────────────────────────────────────────────────────────────────────────────
function StudentList({ submissions, counselorName, onUpdate, loading, onRefresh }: {
  submissions: StudentSubmission[]; counselorName: string
  onUpdate: (u: StudentSubmission) => void; loading: boolean; onRefresh: () => void
}) {
  const [search, setSearch]       = useState("")
  const [catFilter, setCatFilter] = useState("all")
  const [urgFilter, setUrgFilter] = useState("all")
  const [statFilter, setStatFilter] = useState("all")
  const [selected, setSelected]   = useState<StudentSubmission|null>(null)
  const [notes, setNotes]         = useState("")
  const [plans, setPlans]         = useState("")
  const [saving, setSaving]       = useState(false)
  const [savedId, setSavedId]     = useState<string|null>(null)

  const filtered = useMemo(() => submissions.filter(s => {
    if (search && !`${s.name}${s.studentId}${s.concern}`.toLowerCase().includes(search.toLowerCase())) return false
    if (catFilter !== "all" && s.category !== catFilter) return false
    if (urgFilter !== "all" && s.urgency   !== urgFilter) return false
    if (statFilter !== "all" && s.status   !== statFilter) return false
    return true
  }), [submissions, search, catFilter, urgFilter, statFilter])

  const openRecord = (s: StudentSubmission) => {
    setSelected(s); setNotes(s.counselingNotes ?? ""); setPlans(s.futurePlans ?? "")
  }

  const handleSave = async () => {
    if (!selected) return
    setSaving(true)
    const updated: StudentSubmission = {
      ...selected,
      counselingNotes: notes,
      futurePlans: plans,
      counseledBy: counselorName,
      status: notes ? (plans ? "done" : "in-progress") : selected.status,
    }
    const ok = await updateCounseling(updated)
    if (ok) {
      onUpdate(updated)
      setSavedId(selected.id)
      setTimeout(() => setSavedId(null), 2500)
    }
    setSaving(false)
    setSelected(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground"/>
          <Input className="pl-8 h-8 text-[13px]" placeholder="이름, 학번, 고민 검색…" value={search} onChange={e=>setSearch(e.target.value)}/>
        </div>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="w-[110px] h-8 text-[12px]"><SelectValue placeholder="유형"/></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">전체 유형</SelectItem>
            {CONCERN_CATEGORIES.map(c=><SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={urgFilter} onValueChange={setUrgFilter}>
          <SelectTrigger className="w-[100px] h-8 text-[12px]"><SelectValue placeholder="긴급도"/></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">전체 긴급도</SelectItem>
            <SelectItem value="high">긴급</SelectItem>
            <SelectItem value="medium">보통</SelectItem>
            <SelectItem value="low">여유</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statFilter} onValueChange={setStatFilter}>
          <SelectTrigger className="w-[100px] h-8 text-[12px]"><SelectValue placeholder="상태"/></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">전체 상태</SelectItem>
            <SelectItem value="pending">대기중</SelectItem>
            <SelectItem value="in-progress">진행중</SelectItem>
            <SelectItem value="done">완료</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={onRefresh} disabled={loading} className="gap-1.5">
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")}/>
        </Button>
        <Badge variant="secondary" className="ml-auto text-[11px]">{filtered.length}건</Badge>
      </div>

      <Card className="border-border/60 shadow-sm">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin"/>
              <span className="text-sm">Google Sheets에서 불러오는 중…</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-14 text-muted-foreground">
              <ClipboardList className="h-8 w-8 opacity-30"/>
              <p className="text-sm">조건에 맞는 신청이 없습니다.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[80px]">학번</TableHead>
                  <TableHead className="w-[70px]">이름</TableHead>
                  <TableHead>고민 내용</TableHead>
                  <TableHead className="w-[80px]">유형</TableHead>
                  <TableHead className="w-[80px]">긴급도</TableHead>
                  <TableHead className="hidden md:table-cell w-[110px] text-right">제출일시</TableHead>
                  <TableHead className="w-[70px] text-center">상태</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(s => (
                  <TableRow key={s.id} className="cursor-pointer" onClick={()=>openRecord(s)}>
                    <TableCell className="font-mono text-xs text-muted-foreground">{s.studentId}</TableCell>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">{s.concern}</TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px]">{s.category}</Badge></TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${URGENCY_CONFIG[s.urgency].color}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${URGENCY_CONFIG[s.urgency].dot}`}/>
                        {URGENCY_CONFIG[s.urgency].label}
                      </span>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-right text-[11px] text-muted-foreground">{s.submittedAt}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={STATUS_CONFIG[s.status].variant} className="text-[10px]">{STATUS_CONFIG[s.status].label}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* 상담 기록 모달 */}
      <Dialog open={!!selected} onOpenChange={o=>!o&&setSelected(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileEdit className="h-4 w-4 text-muted-foreground"/>상담 기록 작성
            </DialogTitle>
            <DialogDescription>{selected?.name} ({selected?.studentId}) · {selected?.submittedAt}</DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border bg-muted/40 p-3.5 text-[13px] space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="text-[11px]">{selected?.category}</Badge>
              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${selected ? URGENCY_CONFIG[selected.urgency].color : ""}`}>
                {selected ? URGENCY_CONFIG[selected.urgency].label : ""}
              </span>
            </div>
            <div>
              <span className="font-medium">고민 내용</span>
              <p className="mt-0.5 text-muted-foreground leading-relaxed">{selected?.concern}</p>
            </div>
            <div>
              <span className="font-medium">활동 내용</span>
              <p className="mt-0.5 text-muted-foreground leading-relaxed">{selected?.activity}</p>
            </div>
            {selected?.todayGoal && (
              <div>
                <span className="font-medium">오늘 상담 목표</span>
                <p className="mt-0.5 text-muted-foreground">{selected.todayGoal}</p>
              </div>
            )}
          </div>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[13px]">상담지도 기록</Label>
              <Textarea placeholder="상담 내용, 학생 반응, 주요 이슈 등을 기록해 주세요." value={notes} onChange={e=>setNotes(e.target.value)} className="min-h-[100px] resize-none"/>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px]">향후 계획</Label>
              <Textarea placeholder="다음 상담 일정, 권장 조치 사항, 후속 계획을 입력해 주세요." value={plans} onChange={e=>setPlans(e.target.value)} className="min-h-[90px] resize-none"/>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" size="sm" onClick={()=>setSelected(null)}>취소</Button>
            <Button size="sm" disabled={(!notes&&!plans)||saving} onClick={handleSave} className="gap-1.5">
              {saving ? <><Loader2 className="h-3.5 w-3.5 animate-spin"/>저장 중…</> : <><CheckCircle2 className="h-3.5 w-3.5"/>Sheets에 저장</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {savedId && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg border bg-background px-4 py-2.5 text-sm shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-green-500"/>Google Sheets에 저장되었습니다.
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// ANALYTICS REPORT  (Sheets 데이터 기반)
// ─────────────────────────────────────────────────────────────────────────────
function AnalyticsReport({ submissions, loading, onRefresh }: {
  submissions: StudentSubmission[]; loading: boolean; onRefresh: () => void
}) {
  const total = submissions.length
  const done  = submissions.filter(s=>s.status==="done").length
  const high  = submissions.filter(s=>s.urgency==="high").length
  const avg   = total > 0 ? (done/total*100).toFixed(1) : "0"

  const catData = CONCERN_CATEGORIES.map(c => ({
    name: c, 건수: submissions.filter(s=>s.category===c).length
  })).filter(d=>d.건수>0)

  const urgData = [
    { name:"긴급", 건수: high,                                           fill:"#ef4444" },
    { name:"보통", 건수: submissions.filter(s=>s.urgency==="medium").length, fill:"#eab308" },
    { name:"여유", 건수: submissions.filter(s=>s.urgency==="low").length,   fill:"#3b82f6" },
  ]

  const statData = [
    { name:"완료",  value:done,                                                       fill:"#1e3a5f" },
    { name:"진행중", value:submissions.filter(s=>s.status==="in-progress").length,    fill:"#f97316" },
    { name:"대기중", value:submissions.filter(s=>s.status==="pending").length,        fill:"#e5e7eb" },
  ].filter(d=>d.value>0)

  const today = new Date()
  const lineData = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today); d.setDate(today.getDate()-(13-i))
    const key = d.toISOString().slice(0,10)
    return { date:`${d.getMonth()+1}/${d.getDate()}`, 신청:submissions.filter(s=>s.submittedDate===key).length }
  })

  // CSV 다운로드
  const downloadCSV = () => {
    const header = "이름,학번,유형,방문유형,계열,전공,학점,긴급도,상태,제출일시,상담기록,향후계획\n"
    const rows = submissions.map(s =>
      `"${s.name}","${s.studentId}","${s.category}","${s.visitorType??''}","${s.collegeType??''}","${s.major??''}","${s.gpa??''}","${URGENCY_CONFIG[s.urgency].label}","${STATUS_CONFIG[s.status].label}","${s.submittedAt}","${s.counselingNotes??''}","${s.futurePlans??''}"`)
      .join("\n")
    const blob = new Blob([header+rows], { type:"text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a"); a.href=url; a.download="unicare_report.csv"; a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">통계 리포트</h2>
          <p className="text-sm text-muted-foreground">Google Sheets 실시간 데이터 기반 ({total}건)</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onRefresh} disabled={loading} className="gap-1.5">
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")}/>
          </Button>
          <Button variant="outline" size="sm" onClick={downloadCSV} className="gap-1.5 text-[12px]">
            <Download className="h-3.5 w-3.5"/>CSV 다운로드
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="전체 신청" value={total} icon={<BookOpen className="h-4 w-4"/>}/>
        <KpiCard title="완료 처리" value={done}  icon={<CheckCircle2 className="h-4 w-4"/>}/>
        <KpiCard title="완료율" value={`${avg}%`} icon={<Activity className="h-4 w-4"/>}/>
        <KpiCard title="긴급 상담" value={high} icon={<AlertTriangle className="h-4 w-4"/>}/>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="border-border/60">
          <CardHeader className="pb-2"><CardTitle className="text-[14px] font-semibold">고민 유형별 신청 현황</CardTitle></CardHeader>
          <CardContent>
            <ChartContainer config={{ 건수:{color:"#1e3a5f"} }} className="h-[200px]">
              <BarChart data={catData} layout="vertical" barSize={16}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))"/>
                <XAxis type="number" tick={{ fontSize:11 }} allowDecimals={false}/>
                <YAxis type="category" dataKey="name" tick={{ fontSize:11 }} width={56}/>
                <ChartTooltip content={<ChartTooltipContent/>}/>
                <Bar dataKey="건수" radius={[0,3,3,0]}>
                  {catData.map((_,i)=><Cell key={i} fill={CHART_COLORS[i%CHART_COLORS.length]}/>)}
                </Bar>
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader className="pb-2"><CardTitle className="text-[14px] font-semibold">긴급도 분포</CardTitle></CardHeader>
          <CardContent>
            <ChartContainer config={{ 건수:{color:"#1e3a5f"} }} className="h-[200px]">
              <BarChart data={urgData} barSize={40}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))"/>
                <XAxis dataKey="name" tick={{ fontSize:11 }}/>
                <YAxis tick={{ fontSize:11 }} allowDecimals={false}/>
                <ChartTooltip content={<ChartTooltipContent/>}/>
                <Bar dataKey="건수" radius={[4,4,0,0]}>
                  {urgData.map((d,i)=><Cell key={i} fill={d.fill}/>)}
                </Bar>
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="border-border/60 lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-[14px] font-semibold">일별 신청 추이</CardTitle>
            <CardDescription className="text-[12px]">최근 14일</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={{ 신청:{color:"#1e3a5f"} }} className="h-[180px]">
              <LineChart data={lineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))"/>
                <XAxis dataKey="date" tick={{ fontSize:10 }} interval={1}/>
                <YAxis tick={{ fontSize:11 }} allowDecimals={false}/>
                <ChartTooltip content={<ChartTooltipContent/>}/>
                <Line type="monotone" dataKey="신청" stroke="#1e3a5f" strokeWidth={2} dot={{ r:3 }} activeDot={{ r:5 }}/>
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader className="pb-2"><CardTitle className="text-[14px] font-semibold">처리 상태 현황</CardTitle></CardHeader>
          <CardContent className="flex flex-col items-center gap-3">
            {statData.length === 0
              ? <div className="flex h-[160px] items-center justify-center text-sm text-muted-foreground">데이터 없음</div>
              : (
                <>
                  <ChartContainer config={{}} className="h-[140px] w-[140px]">
                    <PieChart>
                      <Pie data={statData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={65} innerRadius={42}>
                        {statData.map((d,i)=><Cell key={i} fill={d.fill}/>)}
                      </Pie>
                      <ChartTooltip content={<ChartTooltipContent/>}/>
                    </PieChart>
                  </ChartContainer>
                  <div className="w-full space-y-1">
                    {statData.map(d=>(
                      <div key={d.name} className="flex items-center justify-between text-[12px]">
                        <div className="flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full" style={{ background:d.fill }}/>
                          <span>{d.name}</span>
                        </div>
                        <span className="font-medium tabular-nums">{d.value}건</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// ROOT PAGE — Google Sheets 실시간 연동
// ─────────────────────────────────────────────────────────────────────────────
export default function HomePage() {
  const [mode, setMode]                   = useState<UserMode>("student")
  const [counselorName, setCounselorName] = useState<string|undefined>()
  const [activeTab, setActiveTab]         = useState<AdminTab>("dashboard")
  const [submissions, setSubmissions]     = useState<StudentSubmission[]>([])
  const [loading, setLoading]             = useState(false)
  const [lastFetched, setLastFetched]     = useState<Date|null>(null)

  // Google Sheets에서 전체 데이터 불러오기
  const loadFromSheets = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchAllSubmissions()
      if (data.length > 0) setSubmissions(data)
      setLastFetched(new Date())
    } finally {
      setLoading(false)
    }
  }, [])

  // 관리자 모드 진입 시 자동 로드
  useEffect(() => {
    if (mode === "admin") loadFromSheets()
  }, [mode, loadFromSheets])

  const handleModeChange = (m: UserMode, name?: string) => {
    setMode(m); setCounselorName(name); setActiveTab("dashboard")
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar mode={mode} counselorName={counselorName} activeTab={activeTab}
        onModeChange={handleModeChange} onTabChange={setActiveTab}/>

      {/* 관리자: 마지막 동기화 시각 표시 */}
      {mode === "admin" && lastFetched && (
        <div className="border-b bg-muted/30 px-6 py-1.5 text-[11px] text-muted-foreground text-center">
          마지막 동기화: {lastFetched.toLocaleTimeString("ko-KR")} · Google Sheets 실시간 연동 중
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6">
        {mode === "student" ? (
          <StudentForm onSubmit={r => setSubmissions(p => [r, ...p])}/>
        ) : (
          <>
            {activeTab === "dashboard" && (
              <OverviewDashboard submissions={submissions} loading={loading} onRefresh={loadFromSheets}/>
            )}
            {activeTab === "students" && (
              <StudentList
                submissions={submissions}
                counselorName={counselorName ?? "관리자"}
                onUpdate={u => setSubmissions(p => p.map(s => s.id === u.id ? u : s))}
                loading={loading}
                onRefresh={loadFromSheets}
              />
            )}
            {activeTab === "analytics" && (
              <AnalyticsReport submissions={submissions} loading={loading} onRefresh={loadFromSheets}/>
            )}
          </>
        )}
      </main>
    </div>
  )
}
