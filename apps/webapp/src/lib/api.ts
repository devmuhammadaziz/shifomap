import axios, { type AxiosError } from 'axios'

const API_BASE = (import.meta.env.VITE_API_URL || 'https://api.shifoyol.uz').replace(/\/$/, '')

export const api = axios.create({
  baseURL: `${API_BASE}/v1`,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
})

export function setAuthToken(token: string | null) {
  if (token) api.defaults.headers.common.Authorization = `Bearer ${token}`
  else delete api.defaults.headers.common.Authorization
}

export function getApiErrorMessage(err: unknown): string {
  const ax = err as AxiosError<{ error?: string; message?: string }>
  return ax.response?.data?.error || ax.response?.data?.message || (err instanceof Error ? err.message : 'Error')
}

export type Patient = {
  _id: string
  fullName: string
  gender: 'male' | 'female'
  age: number | null
  avatarUrl: string
  contacts: { phone: string; email: string | null; telegram: string | null }
  preferences: { language: 'uz' | 'ru' | 'en'; notificationsEnabled: boolean }
  location: { city: string }
}

export async function authTelegramWebapp(initData: string) {
  const { data } = await api.post<{ success: boolean; data: { token: string; patient: Patient; expiresIn: string } }>(
    '/patients/auth/telegram-webapp',
    { initData }
  )
  return data.data
}

export async function authTelegramLoginCode(code: string) {
  const { data } = await api.post<{ success: boolean; data: { token: string; patient: Patient; expiresIn: string } }>(
    '/patients/auth/telegram-login-code',
    { code }
  )
  return data.data
}

export async function refreshSession() {
  const { data } = await api.post<{ success: boolean; data: { token: string; patient: Patient } }>(
    '/patients/auth/refresh'
  )
  return data.data
}

export async function getMe() {
  const { data } = await api.get<{ success: boolean; data: Patient }>('/patients/me')
  return data.data
}

export async function updateMe(body: Record<string, unknown>) {
  const { data } = await api.patch<{ success: boolean; data: Patient }>('/patients/me', body)
  return data.data
}

export async function getPublicClinics(params?: { q?: string; skip?: number; limit?: number }) {
  const { data } = await api.get('/clinics/public/clinics', { params: { limit: 40, ...params } })
  return data.data ?? data
}

export async function getClinicDetail(id: string) {
  const { data } = await api.get(`/clinics/public/clinics/${id}`)
  return data.data ?? data
}

export async function getClinicServices(id: string) {
  const { data } = await api.get(`/clinics/public/clinics/${id}/services`)
  return data.data ?? data
}

export async function getServiceById(id: string) {
  const { data } = await api.get(`/clinics/public/services/${id}`)
  return data.data ?? data
}

export async function searchServices(params?: Record<string, unknown>) {
  const { data } = await api.get('/clinics/public/services', { params })
  return data.data ?? data
}

export async function getBookedSlots(clinicId: string, doctorId: string, date: string) {
  const { data } = await api.get('/bookings/booked-slots', { params: { clinicId, doctorId, date } })
  return data.data ?? data
}

export async function getDoctorSlots(clinicId: string, doctorId: string, date: string) {
  const { data } = await api.get('/bookings/doctor-slots', { params: { clinicId, doctorId, date } })
  return data.data ?? data
}

export async function createBooking(body: {
  clinicId: string
  branchId?: string | null
  serviceId: string
  doctorId?: string | null
  scheduledDate: string
  scheduledTime: string
}) {
  const { data } = await api.post('/bookings', body)
  return data.data ?? data
}

export async function getMyBookings(status?: string) {
  const { data } = await api.get('/bookings/me', { params: status ? { status } : undefined })
  return data.data ?? data
}

export async function getBookingById(id: string) {
  const { data } = await api.get(`/bookings/${id}`)
  return data.data ?? data
}

export async function cancelBooking(id: string, reason?: string) {
  const { data } = await api.patch(`/bookings/${id}/cancel`, { reason })
  return data.data ?? data
}

export async function getNextUpcoming() {
  const { data } = await api.get('/bookings/next-upcoming')
  return data.data ?? data
}

export async function createHomeVisit(body: Record<string, unknown>) {
  const { data } = await api.post('/patients/me/home-visits', body)
  return data.data ?? data
}

export type MedicalHistoryEntry = {
  _id: string
  patientId: string
  name: string
  description: string
  durationDays: number
  createdAt: string
  updatedAt: string
}

export async function listMedicalHistory(): Promise<MedicalHistoryEntry[]> {
  const { data } = await api.get<{ success: boolean; data: MedicalHistoryEntry[] }>('/patients/me/history')
  return data.data ?? []
}

export async function addMedicalHistory(body: {
  name: string
  description: string
  durationDays: number
}): Promise<MedicalHistoryEntry> {
  const { data } = await api.post<{ success: boolean; data: MedicalHistoryEntry }>('/patients/me/history', body)
  return data.data
}

export async function updateMedicalHistory(
  id: string,
  body: Partial<{ name: string; description: string; durationDays: number }>
): Promise<MedicalHistoryEntry> {
  const { data } = await api.patch<{ success: boolean; data: MedicalHistoryEntry }>(
    `/patients/me/history/${id}`,
    body
  )
  return data.data
}

export async function deleteMedicalHistory(id: string): Promise<void> {
  await api.delete(`/patients/me/history/${id}`)
}

export type MealTiming = 'before' | 'during' | 'after' | 'any'

export type CustomReminder = {
  id: string
  pillName: string
  time: string
  notes: string | null
  timesPerDay: number
  /** ISO weekdays 1=Mon … 7=Sun */
  daysOfWeek: number[]
  mealTiming: MealTiming
  isActive: boolean
}

export async function listCustomReminders(): Promise<CustomReminder[]> {
  const { data } = await api.get<{ success: boolean; data: CustomReminder[] }>(
    '/prescriptions/me/custom-reminders'
  )
  return (data.data ?? []).map((r) => ({
    ...r,
    daysOfWeek: r.daysOfWeek?.length ? r.daysOfWeek : [1, 2, 3, 4, 5, 6, 7],
    mealTiming: r.mealTiming || 'any',
  }))
}

export async function addCustomReminder(body: {
  pillName: string
  time: string
  notes?: string | null
  timesPerDay: number
  daysOfWeek: number[]
  mealTiming?: MealTiming
}): Promise<CustomReminder> {
  const { data } = await api.post<{ success: boolean; data: CustomReminder }>(
    '/prescriptions/me/custom-reminders',
    body
  )
  return data.data
}

export async function deleteCustomReminder(id: string): Promise<void> {
  await api.delete(`/prescriptions/me/custom-reminders/${id}`)
}

export async function submitCustomReminderEvent(input: {
  reminderId: string
  action: 'taken' | 'skipped'
  date: string
  time: string
}): Promise<void> {
  await api.post(`/prescriptions/me/custom-reminders/${input.reminderId}/event`, {
    action: input.action,
    date: input.date,
    time: input.time,
  })
}

export type AssessmentSeverity = 'low' | 'medium' | 'high'

export type AssessmentEntry = {
  _id: string
  patientId: string
  answers: Array<{ question: string; answer: string }>
  condition: string | null
  advice: string | null
  severity: AssessmentSeverity | null
  aiSummary: string | null
  createdAt: string
}

export async function saveAssessment(body: {
  answers: Array<{ question: string; answer: string }>
  condition?: string | null
  advice?: string | null
  severity?: AssessmentSeverity | null
  aiSummary?: string | null
}): Promise<AssessmentEntry> {
  const { data } = await api.post<{ success: boolean; data: AssessmentEntry }>('/assessments', body)
  return data.data
}

export async function listMyAssessments(): Promise<AssessmentEntry[]> {
  const { data } = await api.get<{ success: boolean; data: AssessmentEntry[] }>('/assessments/me')
  return data.data ?? []
}

export type ChatConversation = {
  _id: string
  patientId: string
  doctorId: string
  clinicId: string
  lastMessage: string | null
  lastMessageAt: string | null
  unread: number
  patientName: string | null
  patientAvatar: string | null
  doctorName: string | null
  doctorAvatar: string | null
  createdAt: string
  updatedAt: string
}

export type ChatMessage = {
  _id: string
  conversationId: string
  senderRole: 'patient' | 'doctor'
  senderId: string
  text: string
  attachments: string[]
  readAt: string | null
  createdAt: string
}

export async function openConversationWithDoctor(
  clinicId: string,
  doctorId: string
): Promise<ChatConversation> {
  const { data } = await api.post<{ success: boolean; data: ChatConversation }>('/chat/patient/open', {
    clinicId,
    doctorId,
  })
  return data.data
}

export async function listPatientConversations(): Promise<ChatConversation[]> {
  const { data } = await api.get<{ success: boolean; data: ChatConversation[] }>(
    '/chat/patient/conversations'
  )
  return data.data ?? []
}

export async function listConversationMessages(
  id: string
): Promise<{ conversation: ChatConversation; messages: ChatMessage[] }> {
  const { data } = await api.get<{
    success: boolean
    data: { conversation: ChatConversation; messages: ChatMessage[] }
  }>(`/chat/patient/conversations/${id}/messages`)
  return data.data
}

export async function sendChatMessage(
  id: string,
  text: string,
  attachments: string[] = []
): Promise<ChatMessage> {
  const { data } = await api.post<{ success: boolean; data: ChatMessage }>(
    `/chat/patient/conversations/${id}/messages`,
    { text, attachments }
  )
  return data.data
}

export type FeedPost = {
  _id: string
  imageUrl: string
  imageUrls: string[]
  caption: string
  tags: string[]
  likesCount: number
  commentsCount: number
  likedByMe: boolean
  createdAt: string
  updatedAt: string
}

export type FeedResponse = {
  items: FeedPost[]
  nextCursor: string | null
}

export async function listPosts(cursor?: string, limit = 20): Promise<FeedResponse> {
  const { data } = await api.get<{ success: boolean; data: FeedResponse }>('/posts', {
    params: { cursor, limit },
  })
  const payload = data.data ?? (data as unknown as FeedResponse)
  return {
    items: Array.isArray(payload?.items) ? payload.items : [],
    nextCursor: payload?.nextCursor ?? null,
  }
}

export async function getPostById(id: string): Promise<FeedPost> {
  const { data } = await api.get<{ success: boolean; data: FeedPost }>(`/posts/${id}`)
  return data.data
}

export async function togglePostLike(id: string, like: boolean): Promise<void> {
  if (like) await api.post(`/posts/${id}/like`)
  else await api.delete(`/posts/${id}/like`)
}

export type PostComment = {
  _id: string
  postId: string
  patientId: string
  patientName: string
  patientAvatar: string
  text: string
  createdAt: string
}

export async function listPostComments(id: string, limit = 40): Promise<PostComment[]> {
  const { data } = await api.get<{ success: boolean; data: PostComment[] }>(
    `/posts/${id}/comments`,
    { params: { limit } }
  )
  return Array.isArray(data.data) ? data.data : []
}

export async function addPostComment(id: string, text: string): Promise<PostComment> {
  const { data } = await api.post<{ success: boolean; data: PostComment }>(
    `/posts/${id}/comments`,
    { text }
  )
  return data.data
}

export type PatientNotificationKind =
  | 'booking'
  | 'clinic'
  | 'reminder'
  | 'ai'
  | 'system'
  | 'chat'

export type PatientNotification = {
  _id: string
  kind: PatientNotificationKind
  title: string
  body: string
  href: string | null
  meta: { bookingId?: string; conversationId?: string; clinicId?: string }
  read: boolean
  createdAt: string
  updatedAt: string
}

export async function listMyNotifications(limit = 50): Promise<{
  items: PatientNotification[]
  unreadCount: number
}> {
  const { data } = await api.get<{
    success: boolean
    data: { items: PatientNotification[]; unreadCount: number }
  }>('/patients/me/notifications', { params: { limit } })
  return data.data ?? { items: [], unreadCount: 0 }
}

export async function getNotificationsUnreadCount(): Promise<number> {
  const { data } = await api.get<{ success: boolean; data: { unreadCount: number } }>(
    '/patients/me/notifications/unread-count'
  )
  return Number(data.data?.unreadCount || 0)
}

export async function markNotificationRead(id: string): Promise<PatientNotification> {
  const { data } = await api.post<{ success: boolean; data: PatientNotification }>(
    `/patients/me/notifications/${id}/read`
  )
  return data.data
}

export async function markAllNotificationsRead(): Promise<void> {
  await api.post('/patients/me/notifications/read-all')
}

export async function deleteNotification(id: string): Promise<void> {
  await api.delete(`/patients/me/notifications/${id}`)
}

export async function clearAllNotifications(): Promise<void> {
  await api.delete('/patients/me/notifications')
}

export type AiConversation = {
  _id: string
  title: string
  createdAt: string
  updatedAt: string
}

export type AiChatMessage = {
  _id: string
  conversationId: string
  role: 'user' | 'assistant' | 'system'
  text: string
  createdAt: string
}

export async function createAiConversation(title?: string): Promise<AiConversation> {
  const { data } = await api.post<{ success: boolean; data: AiConversation }>(
    '/ai-chat/conversations',
    { title: title || 'AI Doktor' }
  )
  return data.data
}

export async function addAiConversationMessage(
  conversationId: string,
  role: 'user' | 'assistant',
  text: string
): Promise<AiChatMessage> {
  const { data } = await api.post<{ success: boolean; data: AiChatMessage }>(
    `/ai-chat/conversations/${conversationId}/messages`,
    { role, text }
  )
  return data.data
}

/** Server-side OpenAI reply (key never leaves api-main). */
export async function askAiDoctor(
  conversationId: string,
  message: string,
  language: 'uz' | 'ru' = 'uz'
): Promise<{ reply: string }> {
  const { data } = await api.post<{
    success: boolean
    data: { reply: string }
  }>(`/ai-chat/conversations/${conversationId}/ask`, { message, language })
  return { reply: String(data.data?.reply || '') }
}
