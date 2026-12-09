export type Lang = "uz" | "ru"

export function langOf(value: unknown): Lang {
  return value === "ru" ? "ru" : "uz"
}

export const copy = {
  uz: {
    linked: (name: string) =>
      `👋 Salom, <b>${name}</b>\n\n✅ Telegram ulandi.\n\nShu yerga keladi:\n🆕 yangi bron\n🚫 bemor bekor qilishi\n⭐ baho va sharh\n💳 to'lov\n🔔 eslatma\n\nBronni shu yerdan tasdiqlash yoki bekor qilish mumkin.`,
    ownerLinked: (name: string) =>
      `👋 Salom, <b>${name}</b>\n\n✅ Klinika hisobi ulandi.\n\nShu yerga keladi:\n📅 obuna tugashiga 10 / 3 / 2 kun qolganda eslatma\n⏳ shifokor 12 soat tasdiqlamagan bron\n⭐ barcha shifokor va xizmat baholari\n\nKechikkan bronni shu yerdan tasdiqlash yoki bekor qilish mumkin.`,
    subTitle: "Obuna eslatmasi",
    subDays: (n: number) => `${n} kun qoldi`,
    subRenewHint: "Obunani yangilash uchun @shifoyol_admin bilan bog'laning (350 000 UZS / 30 kun).",
    staleTitle: "Shifokor 12 soatdan beri tasdiqlamadi",
    clinicWord: "Klinika",
    planWord: "Tarif",
    doctorWord: "Shifokor",
    alreadyConnected:
      "⚠️ Bu Telegram hisobi allaqachon ulangan.\n\nAgar bu xato bo'lsa, biz bilan bog'laning.",
    contactBtn: "@shifoyol_admin",
    badCode:
      "⚠️ Ushbu kod eskirgan yoki noto'g'ri.\n\nKabinet → Sozlamalar → Telegram bo'limidan yangi havola oling.",
    needCode:
      "🔗 Shifokor kabinetini ulash uchun Sozlamalar → Telegram bo'limidagi tugmani bosing.\n\nOddiy /start hisobni ulamaydi.",
    confirmed: "Bron tasdiqlandi",
    cancelled: "Bron bekor qilindi",
    already: "Bu bron allaqachon yangilangan",
    notYours: "Bu bron sizga tegishli emas",
    fail: "Amal bajarilmadi. Kabinetdan urinib ko'ring",
    confirmBtn: "✅ Tasdiqlash",
    cancelBtn: "❌ Bekor qilish",
    openBtn: "📋 Kabinetda ochish",
    openDash: "📋 Kabinetni ochish",
    bookingTitle: "Yangi bron",
    unknownPatient: "Noma'lum bemor",
    pending: "Tasdiq kutilmoqda",
    reviewTitle: "Yangi baho",
    noComment: "Sharh yozilmagan",
    payTitle: "To'lov qayd etildi",
    remindTitle: "Kabinetni tekshiring",
    remindBody: "Bir necha kundan beri kabinetga kirmagansiz. Yangi bron yoki sharh kutayotgan bo'lishi mumkin.",
    doneConfirmed: "✅ Tasdiqlangan",
    doneCancelled: "❌ Bekor qilingan",
    patientCancelTitle: "Bemor bronni bekor qildi",
    noReason: "Sabab ko'rsatilmagan",
  },
  ru: {
    linked: (name: string) =>
      `👋 Здравствуйте, <b>${name}</b>\n\n✅ Telegram подключён.\n\nСюда придёт:\n🆕 новая запись\n🚫 отмена пациентом\n⭐ оценка и отзыв\n💳 оплата\n🔔 напоминание\n\nЗапись можно подтвердить или отменить прямо здесь.`,
    ownerLinked: (name: string) =>
      `👋 Здравствуйте, <b>${name}</b>\n\n✅ Аккаунт клиники подключён.\n\nСюда придёт:\n📅 напоминания за 10 / 3 / 2 дня до конца подписки\n⏳ запись, которую врач не подтвердил 12 часов\n⭐ оценки всех врачей и услуг\n\nТакую запись можно подтвердить или отменить прямо здесь.`,
    subTitle: "Напоминание о подписке",
    subDays: (n: number) => `осталось ${n} дн.`,
    subRenewHint: "Чтобы продлить подписку, напишите @shifoyol_admin (350 000 UZS / 30 дней).",
    staleTitle: "Врач не подтвердил запись 12 часов",
    clinicWord: "Клиника",
    planWord: "Тариф",
    doctorWord: "Врач",
    alreadyConnected:
      "⚠️ Этот Telegram уже подключён к другому аккаунту.\n\nЕсли это ошибка, свяжитесь с нами.",
    contactBtn: "@shifoyol_admin",
    badCode:
      "⚠️ Код устарел или неверный.\n\nВозьмите новую ссылку: кабинет → Настройки → Telegram.",
    needCode:
      "🔗 Чтобы привязать кабинет, нажмите кнопку в разделе Настройки → Telegram.\n\nОбычный /start аккаунт не подключает.",
    confirmed: "Запись подтверждена",
    cancelled: "Запись отменена",
    already: "Эта запись уже обновлена",
    notYours: "Эта запись вам не принадлежит",
    fail: "Не получилось. Попробуйте из кабинета",
    confirmBtn: "✅ Подтвердить",
    cancelBtn: "❌ Отменить",
    openBtn: "📋 Открыть в кабинете",
    openDash: "📋 Открыть кабинет",
    bookingTitle: "Новая запись",
    unknownPatient: "Пациент",
    pending: "Ждёт подтверждения",
    reviewTitle: "Новая оценка",
    noComment: "Без текста",
    payTitle: "Оплата зафиксирована",
    remindTitle: "Проверьте кабинет",
    remindBody: "Вы давно не заходили в кабинет. Возможно, есть новая запись или отзыв.",
    doneConfirmed: "✅ Подтверждена",
    doneCancelled: "❌ Отменена",
    patientCancelTitle: "Пациент отменил запись",
    noReason: "Причина не указана",
  },
} as const
