import { useState, useEffect, useCallback, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { slotsList, eventTypesList, bookingsCreate, bookingsCancel } from '../api/sdk.gen'
import type { Booking, EventType, Slot } from '../api/types.gen'
import './BookingPage.css'

interface CalendarDay {
  date: string
  label: string
}

function BookingPage() {
  const [eventTypes, setEventTypes] = useState<EventType[]>([])
  const [selectedEventType, setSelectedEventType] = useState<EventType | null>(null)
  const [selectedDate, setSelectedDate] = useState<string>('')
  const [slots, setSlots] = useState<Slot[]>([])
  const [calendarDays, setCalendarDays] = useState<CalendarDay[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>('')

  // Выбор Слота и форма Гостя
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null)
  const [guestName, setGuestName] = useState<string>('')
  const [nameError, setNameError] = useState<string>('')
  const [topic, setTopic] = useState<string>('')
  const [topicError, setTopicError] = useState<string>('')
  const [bookingError, setBookingError] = useState<string>('')
  const [submitting, setSubmitting] = useState(false)

  // Экран успеха: созданная Бронь с Токеном отмены
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null)

  // Отмена Гостем по Токену отмены
  const [cancelTokenInput, setCancelTokenInput] = useState<string>('')
  const [cancelError, setCancelError] = useState<string>('')
  const [cancelSuccess, setCancelSuccess] = useState<boolean>(false)
  const [cancelling, setCancelling] = useState<boolean>(false)

  // Генерация календаря на 14 дней
  useEffect(() => {
    const days: CalendarDay[] = []
    const today = new Date()

    for (let i = 0; i < 14; i++) {
      const date = new Date(today)
      date.setDate(date.getDate() + i)
      const dateStr = date.toISOString().split('T')[0]

      days.push({
        date: dateStr,
        label: date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }),
      })
    }

    setCalendarDays(days)
    if (days.length > 0) {
      setSelectedDate(days[0].date)
    }
  }, [])

  // Загрузка типов встречи
  useEffect(() => {
    const loadEventTypes = async () => {
      try {
        const response = await eventTypesList()
        if (response.data) {
          setEventTypes(response.data)
          if (response.data.length > 0) {
            setSelectedEventType(response.data[0])
          }
        }
      } catch {
        setError('Не удалось загрузить типы встреч')
      }
    }

    loadEventTypes()
  }, [])

  // Загрузка слотов: вынесена в useCallback для переиспользования
  const loadSlots = useCallback(async () => {
    if (!selectedEventType || !selectedDate) return

    setLoading(true)
    setError('')

    try {
      const response = await slotsList({
        query: {
          eventTypeId: selectedEventType.id,
          date: selectedDate,
        },
      })

      if (response.data) {
        setSlots(response.data)
      }
    } catch {
      setError('Не удалось загрузить слоты')
      setSlots([])
    } finally {
      setLoading(false)
    }
  }, [selectedEventType, selectedDate])

  // Загрузка слотов при изменении типа встречи или даты
  useEffect(() => {
    loadSlots()
  }, [loadSlots])

  const formatSlotTime = (isoString: string) => {
    const date = new Date(isoString)
    return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  }

  // Выбор Слота: сброс предыдущего выбора и ошибок
  const handleSelectSlot = (slot: Slot) => {
    setSelectedSlot(slot)
    setNameError('')
    setTopicError('')
    setBookingError('')
    setCreatedBooking(null)
  }

  // Сброс после успеха: форма нового бронирования + перезагрузка слотов
  const handleBookAnother = () => {
    setCreatedBooking(null)
    setSelectedSlot(null)
    setGuestName('')
    setNameError('')
    setTopic('')
    setTopicError('')
    setBookingError('')
    loadSlots()
  }

  // Отмена Гостем по Токену отмены (204 — успех, 404 — не найдено или уже отменено)
  const handleCancelBooking = async (e: FormEvent) => {
    e.preventDefault()

    const token = cancelTokenInput.trim()
    if (!token) {
      setCancelError('Введите токен отмены')
      return
    }

    setCancelError('')
    setCancelSuccess(false)
    setCancelling(true)

    try {
      const response = await bookingsCancel({ path: { cancelToken: token } })

      if (response.error) {
        setCancelError('Бронирование с этим токеном не найдено или уже отменено')
      } else {
        setCancelSuccess(true)
        setCancelTokenInput('')
        loadSlots()
      }
    } catch {
      setCancelError('Не удалось отменить бронирование')
    } finally {
      setCancelling(false)
    }
  }

  // Создание Бронирования: клиентская валидация имени (1–100 символов) и Темы разговора (до 200)
  const handleBooking = async (e: FormEvent) => {
    e.preventDefault()

    // Сбрасываем ошибки перед валидацией — иначе предыдущая ошибка
    // останется на экране, даже если поле уже исправлено
    setNameError('')
    setTopicError('')

    const trimmedName = guestName.trim()
    if (trimmedName.length < 1 || trimmedName.length > 100) {
      setNameError('Имя должно быть от 1 до 100 символов')
      return
    }

    const trimmedTopic = topic.trim()
    if (trimmedTopic.length > 200) {
      setTopicError('Тема разговора должна быть не длиннее 200 символов')
      return
    }

    if (!selectedEventType || !selectedSlot) return

    setNameError('')
    setTopicError('')
    setBookingError('')
    setSubmitting(true)

    try {
      const response = await bookingsCreate({
        body: {
          eventTypeId: selectedEventType.id,
          guestName: trimmedName,
          ...(trimmedTopic.length > 0 ? { topic: trimmedTopic } : {}),
          startsAt: selectedSlot.start,
        },
      })

      if (response.data) {
        // Успех: показываем Токен отмены (возвращается только при создании)
        setCreatedBooking(response.data)
        setSelectedSlot(null)
        setGuestName('')
        setTopic('')
      } else if (response.error?.code === 'slot-conflict') {
        // Слот только что заняли: просим выбрать другой
        setBookingError('Этот слот только что заняли. Пожалуйста, выберите другой слот.')
        setSelectedSlot(null)
      } else {
        setBookingError('Не удалось создать бронирование. Попробуйте ещё раз.')
      }
    } catch {
      setBookingError('Не удалось создать бронирование. Попробуйте ещё раз.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="booking">
      <h1 className="booking-title">Страница записи</h1>

      {error && <div className="booking-error">{error}</div>}
      {bookingError && <div className="booking-error" role="alert">{bookingError}</div>}

      {eventTypes.length === 0 ? (
        <div className="booking-empty">
          <p>Пока нет доступных типов встреч</p>
          <p className="booking-empty-hint">Владелец ещё не создал ни одного типа встречи</p>
        </div>
      ) : createdBooking ? (
        /* Экран успеха: Бронирование создано, показываем Токен отмены */
        <div className="booking-success">
          <h2 className="booking-success-title">Вы записаны!</h2>
          <p className="booking-success-event">
            {createdBooking.eventTypeName} — {formatSlotTime(createdBooking.startsAt)}–{formatSlotTime(createdBooking.endsAt)}
          </p>
          {createdBooking.topic && (
            <p className="booking-success-topic" data-testid="booking-success-topic">
              Тема разговора: {createdBooking.topic}
            </p>
          )}
          <div className="booking-success-token">
            <p className="booking-success-token-label">Токен отмены (сохраните его, он нужен для отмены записи):</p>
            <code className="booking-success-token-value" data-testid="cancel-token">
              {createdBooking.cancelToken}
            </code>
          </div>
          <button className="booking-success-again" onClick={handleBookAnother}>
            Записаться ещё
          </button>
        </div>
      ) : (
        <div className="booking-content">
          {/* Выбор типа встречи */}
          <section className="booking-section">
            <h2 className="booking-section-title">Тип встречи</h2>
            <div className="event-types-list">
              {eventTypes.map((eventType) => (
                <button
                  key={eventType.id}
                  className={`event-type-card ${selectedEventType?.id === eventType.id ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedEventType(eventType)
                    setSelectedSlot(null)
                    setBookingError('')
                  }}
                >
                  <div className="event-type-name">{eventType.name}</div>
                  {eventType.description && (
                    <div className="event-type-description">{eventType.description}</div>
                  )}
                  <div className="event-type-duration">{eventType.durationMinutes} мин</div>
                </button>
              ))}
            </div>
          </section>

          {/* Календарь на 14 дней */}
          <section className="booking-section">
            <h2 className="booking-section-title">Выберите день</h2>
            <div className="calendar-days">
              {calendarDays.map((day) => (
                <button
                  key={day.date}
                  data-testid={`calendar-day-${day.date}`}
                  className={`calendar-day ${selectedDate === day.date ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedDate(day.date)
                    setSelectedSlot(null)
                    setBookingError('')
                  }}
                >
                  {day.label}
                </button>
              ))}
            </div>
          </section>

          {/* Слоты */}
          <section className="booking-section">
            <h2 className="booking-section-title">Свободные слоты</h2>
            {loading ? (
              <div className="slots-loading">Загрузка...</div>
            ) : slots.length === 0 ? (
              <div className="slots-empty">
                <p>На этот день нет свободных слотов</p>
                <p className="slots-empty-hint">
                  Похоже, все интервалы этого дня уже забронированы — попробуйте выбрать другой день
                </p>
              </div>
            ) : (
              <div className="slots-list">
                {slots.map((slot) => (
                  <button
                    key={slot.start}
                    data-testid="slot-button"
                    className={`slot-button ${selectedSlot?.start === slot.start ? 'selected' : ''}`}
                    onClick={() => handleSelectSlot(slot)}
                  >
                    {formatSlotTime(slot.start)} — {formatSlotTime(slot.end)}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Форма Гостя: появляется после выбора Слота */}
          {selectedSlot && (
            <section className="booking-section">
              <h2 className="booking-section-title">
                Запись: {formatSlotTime(selectedSlot.start)} — {formatSlotTime(selectedSlot.end)}
              </h2>

              <form className="booking-form" onSubmit={handleBooking}>
                <div className="booking-form-field">
                  <label htmlFor="guest-name">Ваше имя *</label>
                  <input
                    id="guest-name"
                    type="text"
                    value={guestName}
                    onChange={(e) => {
                      setGuestName(e.target.value)
                      setNameError('')
                    }}
                    placeholder="Иван Гость"
                    maxLength={100}
                    required
                  />
                  {nameError && <p className="booking-form-error" role="alert">{nameError}</p>}
                </div>

                <div className="booking-form-field">
                  <label htmlFor="booking-topic">Тема разговора</label>
                  <input
                    id="booking-topic"
                    type="text"
                    value={topic}
                    onChange={(e) => {
                      setTopic(e.target.value)
                      setTopicError('')
                    }}
                    placeholder="Необязательно"
                  />
                  {topicError && <p className="booking-form-error" role="alert">{topicError}</p>}
                </div>

                <div className="booking-form-actions">
                  <button
                    className="booking-form-submit"
                    type="submit"
                    disabled={submitting}
                  >
                    {submitting ? 'Запись...' : 'Записаться'}
                  </button>
                  <button
                    className="booking-form-cancel"
                    type="button"
                    onClick={() => setSelectedSlot(null)}
                  >
                    Отмена
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>
      )}

      {/* Отмена Бронирования Гостем по Токену отмены — доступна всегда */}
      <section className="booking-section booking-cancel-section">
        <h2 className="booking-section-title">Отмена бронирования</h2>
        <p className="booking-cancel-hint">
          Введите Токен отмены, который вы получили при создании бронирования
        </p>

        {cancelSuccess && (
          <div className="booking-cancel-success" role="status">
            Бронирование отменено
          </div>
        )}
        {cancelError && (
          <div className="booking-error" role="alert">{cancelError}</div>
        )}

        <form className="booking-cancel-form" onSubmit={handleCancelBooking}>
          <input
            className="booking-cancel-input"
            type="text"
            value={cancelTokenInput}
            onChange={(e) => setCancelTokenInput(e.target.value)}
            placeholder="Токен отмены"
            aria-label="Токен отмены"
          />
          <button
            className="booking-cancel-submit"
            type="submit"
            disabled={cancelling}
          >
            {cancelling ? 'Отмена...' : 'Отменить запись'}
          </button>
        </form>
      </section>

      <footer className="booking-footer">
        <Link to="/" className="booking-back-link">
          ← На главную
        </Link>
      </footer>
    </main>
  )
}

export default BookingPage
