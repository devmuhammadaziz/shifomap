'use client'

import { useState } from 'react'
import { Call, ChevronDown, MessageQuestion, Send, Sms } from '@/components/icons'
import { PageHeader } from '@/components/page-header'
import { cn } from '@/lib/utils'

const TELEGRAM = 'shifoyol_admin'
const PHONE = '+998884161727'
const PHONE_HREF = 'tel:+998884161727'
const TELEGRAM_HREF = `https://t.me/${TELEGRAM}`

const FAQS: Array<{ q: string; a: string }> = [
  {
    q: 'Yangi bron qanday yaratiladi?',
    a: 'Chap menyudan «Bronlar» bo‘limiga o‘ting, «Yangi bron» tugmasini bosing va bemor, shifokor, xizmat hamda vaqtni tanlang. Saqlagandan keyin bron ro‘yxatda ko‘rinadi.',
  },
  {
    q: 'Uyga chaqirishlar qayerda ko‘rinadi?',
    a: '«Uyga chaqirishlar» (takliflar) bo‘limida yangi so‘rovlar keladi. Ularni tasdiqlashingiz, bekor qilishingiz yoki yakunlashingiz mumkin.',
  },
  {
    q: 'Shifokor yoki admin akkauntini qanday qo‘shaman?',
    a: '«Hisoblar» sahifasida «Shifokorlar» yoki «Adminlar» tabini oching va «Yangi» tugmasi orqali foydalanuvchi yarating. Login va parolni xavfsiz saqlang.',
  },
  {
    q: 'Parolni unutdim — nima qilish kerak?',
    a: 'Login sahifasidagi «Parolni unutdingizmi?» orqali Telegram adminiga yozing, yoki pastroqdagi Support kontaktlarimizga murojaat qiling. Biz akkauntingizni tekshirib, yangi kirishni beramiz.',
  },
  {
    q: 'Filial, xizmat yoki kategoriya qayerda sozlanadi?',
    a: '«Klinika» bo‘limida filiallar, kategoriyalar va xizmatlarni qo‘shishingiz / tahrirlashingiz mumkin. Har bir o‘zgarish darhol bemorlar uchun ham yangilanadi.',
  },
  {
    q: 'Bildirishnomalar ishlamayapti — sababi nima?',
    a: 'Avval internet aloqasini tekshiring. Keyin Sozlamalar → klinika bildirishnomalari yoqilganiga ishonch hosil qiling. Muammo davom etsa, Support orqali yozing.',
  },
  {
    q: 'To‘lovlar va daromad grafigi qayerdan olinadi?',
    a: 'Boshqaruv panelidagi oylik daromad grafikasi tugallangan / to‘langan bronlar asosida hisoblanadi. Agar raqamlar noto‘g‘ri ko‘rinsa, bron holatlarini tekshiring.',
  },
  {
    q: 'Qo‘llab-quvvatlash ish vaqti qanday?',
    a: 'Odatda Dush–Shan 09:00–20:00 (Toshkent vaqti). Telegramda yozsangiz, ish soatlarida tezroq javob beramiz. Favqulodda holatda telefon orqali qo‘ng‘iroq qiling.',
  },
]

export default function SupportPage() {
  const [openId, setOpenId] = useState<number | null>(0)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Yordam / Support"
        subtitle="Savollar, kontaktlar va tezkor yordam"
      />

      {/* Contact cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <a
          href={TELEGRAM_HREF}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl border border-zinc-200 bg-white p-4 transition-colors hover:border-blue-200 hover:bg-blue-50/40"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
              <Send size={18} color="currentColor" variant="Bold" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-900">Telegram</p>
              <p className="mt-0.5 text-xs text-zinc-500">Tezkor yozishmalar uchun</p>
              <p className="mt-2 text-sm font-medium text-blue-700">@{TELEGRAM}</p>
            </div>
          </div>
        </a>

        <a
          href={PHONE_HREF}
          className="rounded-xl border border-zinc-200 bg-white p-4 transition-colors hover:border-blue-200 hover:bg-blue-50/40"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
              <Call size={18} color="currentColor" variant="Bold" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-900">Telefon</p>
              <p className="mt-0.5 text-xs text-zinc-500">Qo‘ng‘iroq qiling — yordam beramiz</p>
              <p className="mt-2 text-sm font-medium text-blue-700">{PHONE}</p>
            </div>
          </div>
        </a>
      </div>

      {/* Quick tip */}
      <div className="rounded-xl border border-zinc-200 bg-white p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
            <Sms size={18} color="currentColor" variant="Bold" />
          </div>
          <div>
            <p className="text-sm font-semibold text-zinc-900">Qanday yordam so‘rash kerak?</p>
            <p className="mt-1 text-sm leading-relaxed text-zinc-500">
              Telegramda yoki telefon orqali klinikangiz loginini, muammo qisqacha tavsifini va
              (agar bo‘lsa) xato xabarini yuboring. Shu ma&apos;lumotlar bilan tezroq yechim topamiz.
            </p>
          </div>
        </div>
      </div>

      {/* FAQ */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
        <div className="flex items-center gap-2 border-b border-zinc-100 px-4 py-3">
          <MessageQuestion size={18} color="currentColor" variant="Bold" className="text-blue-700" />
          <div>
            <p className="text-sm font-semibold text-zinc-900">Ko‘p so‘raladigan savollar</p>
            <p className="text-xs text-zinc-500">Eng keng tarqalgan holatlar va javoblar</p>
          </div>
        </div>
        <div className="divide-y divide-zinc-100">
          {FAQS.map((item, idx) => {
            const open = openId === idx
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : idx)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-zinc-50"
                >
                  <span className="text-sm font-medium text-zinc-900">{item.q}</span>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 shrink-0 text-zinc-400 transition-transform',
                      open && 'rotate-180'
                    )}
                    size={16}
                    variant="Linear"
                  />
                </button>
                {open ? (
                  <div className="px-4 pb-4">
                    <p className="text-sm leading-relaxed text-zinc-600">{item.a}</p>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>

      {/* Bottom CTA */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5">
        <p className="text-sm font-semibold text-zinc-900">Javob topilmadi?</p>
        <p className="mt-1 text-sm text-zinc-500">
          Biz bilan bog&apos;laning — odatda bir necha daqiqada javob beramiz.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={TELEGRAM_HREF}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-2 text-sm font-medium text-white hover:bg-blue-800"
          >
            <Send size={16} color="currentColor" variant="Linear" />
            Telegramga yozish
          </a>
          <a
            href={PHONE_HREF}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <Call size={16} color="currentColor" variant="Linear" />
            {PHONE}
          </a>
        </div>
      </div>
    </div>
  )
}
