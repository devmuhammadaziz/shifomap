import { useNavigate } from 'react-router-dom'
import { ArrowLeft2, ArrowRight2, Flash, Magicpen } from 'iconsax-react'
import { useAuthStore } from '@/store/auth-store'

export function AiAnalyzePage() {
  const lang = (useAuthStore((s) => s.language) || 'uz') === 'ru' ? 'ru' : 'uz'
  const isUz = lang === 'uz'
  const navigate = useNavigate()

  return (
    <div className="flex min-h-dvh flex-col bg-[color:var(--canvas)]">
      <header
        className="sticky top-0 z-30 flex items-center gap-3 border-b border-[color:var(--line)] bg-[color:var(--canvas)]/95 px-4 pb-3 backdrop-blur-xl"
        style={{ paddingTop: 'max(12px, var(--safe-top))' }}
      >
        <button
          type="button"
          aria-label="Orqaga"
          onClick={() => navigate(-1)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] transition active:scale-94 active:bg-[color:var(--blue)] sy-ring"
        >
          <ArrowLeft2 size={18} color="var(--ink)" variant="Linear" />
        </button>
        <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
          {isUz ? 'AI Tahlil' : 'AI Анализ'}
        </h1>
      </header>

      <div className="flex-1 px-4 py-5">
        <div className="overflow-hidden rounded-[28px] bg-[color:var(--card)] p-5 shadow-[var(--shadow-card)]">
          <div className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-[color:var(--blue)]">
            <Flash size={26} color="#fff" variant="Bulk" />
          </div>
          <h2 className="mt-4 text-[24px] font-semibold leading-[1.15] tracking-[-0.03em] text-[color:var(--ink)]">
            {isUz ? 'Tahlil natijasini tushuntirish' : 'Расшифровка анализов'}
          </h2>
          <p className="mt-2 text-[14px] font-medium leading-relaxed text-[color:var(--ink-2)]">
            {isUz
              ? 'Laboratoriya javobini matn koʻrinishida AI Doktor chatiga yuboring — qisqa tushuntirish olasiz. Bu tibbiy xulosa emas.'
              : 'Отправьте текст результата лаборатории в чат AI Доктора — получите краткое объяснение. Это не медицинское заключение.'}
          </p>

          <button
            type="button"
            onClick={() => navigate('/ai-chat')}
            className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[color:var(--blue)] text-[15px] font-semibold text-white shadow-[0_4px_0_var(--blue-deep)] transition active:translate-y-[2px] active:shadow-none sy-ring"
          >
            <Magicpen size={18} color="#fff" variant="Bulk" />
            {isUz ? 'AI Doktor chatiga oʻtish' : 'Перейти в чат AI'}
            <ArrowRight2 size={18} color="#fff" variant="Linear" />
          </button>
        </div>
      </div>
    </div>
  )
}
