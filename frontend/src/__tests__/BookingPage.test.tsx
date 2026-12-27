import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import BookingPage from '../pages/BookingPage'
import * as sdk from '../api/sdk.gen'

vi.mock('../api/sdk.gen', () => ({
  eventTypesList: vi.fn(),
  slotsList: vi.fn(),
  bookingsCreate: vi.fn(),
  bookingsCancel: vi.fn(),
}))

const mockEventTypesList = vi.mocked(sdk.eventTypesList)
const mockSlotsList = vi.mocked(sdk.slotsList)
const mockBookingsCreate = vi.mocked(sdk.bookingsCreate)
const mockBookingsCancel = vi.mocked(sdk.bookingsCancel)

const EVENT_TYPE = { id: 'et-1', name: 'Знакомство', durationMinutes: 30 }
const SLOT_1 = { start: '2026-12-27T10:00:00.000Z', end: '2026-12-27T10:30:00.000Z' }
const SLOT_2 = { start: '2026-12-27T11:00:00.000Z', end: '2026-12-27T11:30:00.000Z' }

/** Загружает страницу с одним Типом встречи и двумя Слотами */
async function renderPageWithSlots() {
  mockEventTypesList.mockResolvedValue({ data: [EVENT_TYPE], error: null } as never)
  mockSlotsList.mockResolvedValue({ data: [SLOT_1, SLOT_2], error: null } as never)

  const result = render(
    <MemoryRouter initialEntries={['/booking']}>
      <BookingPage />
    </MemoryRouter>,
  )

  // Ждём появления кнопок Слотов (текст содержит разделитель «—»)
  await screen.findAllByRole('button', { name: /—/ })
  return result
}

/** Отправляет форму бронирования (форма гарантированно есть после выбора Слота) */
function submitBookingForm() {
  const form = screen.getByLabelText('Ваше имя *').closest('form')
  if (form === null) {
    throw new Error('Форма записи не найдена')
  }
  fireEvent.submit(form)
}

describe('BookingPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('рендерит заголовок и пустое состояние когда нет типов встреч', async () => {
    mockEventTypesList.mockResolvedValue({ data: [], error: null } as never)

    render(
      <MemoryRouter initialEntries={['/booking']}>
        <BookingPage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Страница записи')

    const emptyMessage = await screen.findByText('Пока нет доступных типов встреч')
    expect(emptyMessage).toBeInTheDocument()
  })

  it('объясняет, почему день пуст: все Слоты заняты', async () => {
    mockEventTypesList.mockResolvedValue({ data: [EVENT_TYPE], error: null } as never)
    mockSlotsList.mockResolvedValue({ data: [], error: null } as never)

    render(
      <MemoryRouter initialEntries={['/booking']}>
        <BookingPage />
      </MemoryRouter>,
    )

    // Ждём завершения всех асинхронных эффектов: типы + слоты загружены, loading снят.
    // waitFor поллит до таймаута, гарантируя устойчивость на медленных CI-раннерах.
    await waitFor(
      () => {
        expect(mockEventTypesList).toHaveBeenCalled()
        expect(mockSlotsList).toHaveBeenCalled()
      },
      { timeout: 10000 },
    )

    // Критерий готовности тикета #9: Гость понимает, почему день пуст.
    expect(
      await screen.findByText('На этот день нет свободных слотов', undefined, { timeout: 10000 }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText(/все интервалы этого дня уже забронированы/, undefined, {
        timeout: 10000,
      }),
    ).toBeInTheDocument()
  })

  it('отображает Тип встречи и свободные Слоты', async () => {
    await renderPageWithSlots()

    expect(screen.getByText('Знакомство')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /—/ })).toHaveLength(2)
  })

  it('показывает форму Гостя после выбора Слота', async () => {
    await renderPageWithSlots()

    const [firstSlot] = screen.getAllByRole('button', { name: /—/ })
    fireEvent.click(firstSlot)

    expect(screen.getByLabelText('Ваше имя *')).toBeInTheDocument()
    const topicInput = screen.getByLabelText('Тема разговора')
    expect(topicInput).toBeInTheDocument()
    expect(topicInput).not.toBeRequired()
    expect(screen.getByRole('button', { name: 'Записаться' })).toBeInTheDocument()
  })

  it('отправляет Тему разговора в обрезанном виде и показывает её на экране успеха', async () => {
    await renderPageWithSlots()
    mockBookingsCreate.mockResolvedValue({
      data: {
        id: 'b-2',
        eventTypeId: EVENT_TYPE.id,
        eventTypeName: EVENT_TYPE.name,
        guestName: 'Иван Гость',
        topic: 'Обсуждение запуска',
        startsAt: SLOT_1.start,
        endsAt: SLOT_1.end,
        cancelToken: 'token-topic-1',
        cancelled: false,
        createdAt: '2026-12-26T12:00:00.000Z',
      },
      error: null,
    } as never)

    const [firstSlot] = screen.getAllByRole('button', { name: /—/ })
    fireEvent.click(firstSlot)
    fireEvent.change(screen.getByLabelText('Ваше имя *'), { target: { value: 'Иван Гость' } })
    fireEvent.change(screen.getByLabelText('Тема разговора'), {
      target: { value: '  Обсуждение запуска  ' },
    })

    submitBookingForm()

    await waitFor(() => {
      expect(mockBookingsCreate).toHaveBeenCalledWith({
        body: {
          eventTypeId: EVENT_TYPE.id,
          guestName: 'Иван Гость',
          topic: 'Обсуждение запуска',
          startsAt: SLOT_1.start,
        },
      })
    })

    expect(await screen.findByTestId('booking-success-topic')).toHaveTextContent(
      'Тема разговора: Обсуждение запуска',
    )
  })

  it('не отправляет topic, если поле темы пустое или содержит только пробелы', async () => {
    await renderPageWithSlots()
    mockBookingsCreate.mockResolvedValue({
      data: {
        id: 'b-3',
        eventTypeId: EVENT_TYPE.id,
        eventTypeName: EVENT_TYPE.name,
        guestName: 'Иван Гость',
        startsAt: SLOT_1.start,
        endsAt: SLOT_1.end,
        cancelToken: 'token-topic-2',
        cancelled: false,
        createdAt: '2026-12-26T12:00:00.000Z',
      },
      error: null,
    } as never)

    const [firstSlot] = screen.getAllByRole('button', { name: /—/ })
    fireEvent.click(firstSlot)
    fireEvent.change(screen.getByLabelText('Ваше имя *'), { target: { value: 'Иван Гость' } })
    fireEvent.change(screen.getByLabelText('Тема разговора'), { target: { value: '   ' } })

    submitBookingForm()

    await waitFor(() => {
      expect(mockBookingsCreate).toHaveBeenCalledTimes(1)
    })
    const call = mockBookingsCreate.mock.calls[0][0]
    expect(call?.body).not.toHaveProperty('topic')

    expect(await screen.findByText('Вы записаны!')).toBeInTheDocument()
    expect(screen.queryByTestId('booking-success-topic')).not.toBeInTheDocument()
  })

  it('показывает ошибку при теме длиннее 200 символов и не отправляет запрос', async () => {
    await renderPageWithSlots()

    const [firstSlot] = screen.getAllByRole('button', { name: /—/ })
    fireEvent.click(firstSlot)
    fireEvent.change(screen.getByLabelText('Ваше имя *'), { target: { value: 'Иван Гость' } })
    fireEvent.change(screen.getByLabelText('Тема разговора'), {
      target: { value: 'а'.repeat(201) },
    })

    submitBookingForm()

    expect(
      await screen.findByText('Тема разговора должна быть не длиннее 200 символов'),
    ).toBeInTheDocument()
    expect(mockBookingsCreate).not.toHaveBeenCalled()
  })

  it('очищает имя и тему после кнопки «Записаться ещё»', async () => {
    await renderPageWithSlots()
    mockBookingsCreate.mockResolvedValue({
      data: {
        id: 'b-4',
        eventTypeId: EVENT_TYPE.id,
        eventTypeName: EVENT_TYPE.name,
        guestName: 'Иван Гость',
        topic: 'Обсуждение запуска',
        startsAt: SLOT_1.start,
        endsAt: SLOT_1.end,
        cancelToken: 'token-topic-3',
        cancelled: false,
        createdAt: '2026-12-26T12:00:00.000Z',
      },
      error: null,
    } as never)

    const [firstSlot] = screen.getAllByRole('button', { name: /—/ })
    fireEvent.click(firstSlot)
    fireEvent.change(screen.getByLabelText('Ваше имя *'), { target: { value: 'Иван Гость' } })
    fireEvent.change(screen.getByLabelText('Тема разговора'), {
      target: { value: 'Обсуждение запуска' },
    })
    submitBookingForm()

    expect(await screen.findByText('Вы записаны!')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Записаться ещё' }))

    const [nextSlot] = await screen.findAllByRole('button', { name: /—/ })
    fireEvent.click(nextSlot)

    expect(screen.getByLabelText('Ваше имя *')).toHaveValue('')
    expect(screen.getByLabelText('Тема разговора')).toHaveValue('')
  })

  it('валидирует имя Гостя на клиенте и не отправляет запрос при пустом имени', async () => {
    await renderPageWithSlots()

    const [firstSlot] = screen.getAllByRole('button', { name: /—/ })
    fireEvent.click(firstSlot)

    submitBookingForm()

    expect(
      screen.getByText('Имя должно быть от 1 до 100 символов'),
    ).toBeInTheDocument()
    expect(mockBookingsCreate).not.toHaveBeenCalled()
  })

  it('создаёт Бронирование и показывает Токен отмены', async () => {
    await renderPageWithSlots()
    mockBookingsCreate.mockResolvedValue({
      data: {
        id: 'b-1',
        eventTypeId: EVENT_TYPE.id,
        eventTypeName: EVENT_TYPE.name,
        guestName: 'Иван Гость',
        startsAt: SLOT_1.start,
        endsAt: SLOT_1.end,
        cancelToken: 'token-abc-123',
        cancelled: false,
        createdAt: '2026-12-26T12:00:00.000Z',
      },
      error: null,
    } as never)

    const [firstSlot] = screen.getAllByRole('button', { name: /—/ })
    fireEvent.click(firstSlot)

    fireEvent.change(screen.getByLabelText('Ваше имя *'), { target: { value: 'Иван Гость' } })

    submitBookingForm()

    await waitFor(() => {
      expect(mockBookingsCreate).toHaveBeenCalledWith({
        body: {
          eventTypeId: EVENT_TYPE.id,
          guestName: 'Иван Гость',
          startsAt: SLOT_1.start,
        },
      })
    })

    // Экран успеха с Токеном отмены
    expect(await screen.findByText('Вы записаны!')).toBeInTheDocument()
    expect(screen.getByTestId('cancel-token')).toHaveTextContent('token-abc-123')
    // Без темы блок темы не отображается
    expect(screen.queryByTestId('booking-success-topic')).not.toBeInTheDocument()
  })

  it('показывает понятное сообщение при конфликте 409 (Слот заняли)', async () => {
    await renderPageWithSlots()
    mockBookingsCreate.mockResolvedValue({
      data: null,
      error: { code: 'slot-conflict', message: 'Этот Слот только что заняли' },
    } as never)

    const [firstSlot] = screen.getAllByRole('button', { name: /—/ })
    fireEvent.click(firstSlot)

    fireEvent.change(screen.getByLabelText('Ваше имя *'), { target: { value: 'Иван Гость' } })

    submitBookingForm()

    expect(
      await screen.findByText('Этот слот только что заняли. Пожалуйста, выберите другой слот.'),
    ).toBeInTheDocument()
  })

  describe('Отмена Бронирования Гостем по Токену', () => {
    /** Отправляет форму отмены (форма всегда отрисована на странице) */
    function submitCancelForm() {
      const form = screen.getByPlaceholderText('Токен отмены').closest('form')
      if (form === null) {
        throw new Error('Форма отмены не найдена')
      }
      fireEvent.submit(form)
    }

    it('показывает секцию отмены бронирования', async () => {
      await renderPageWithSlots()

      expect(screen.getByRole('heading', { name: 'Отмена бронирования' })).toBeInTheDocument()
      expect(screen.getByPlaceholderText('Токен отмены')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Отменить запись' })).toBeInTheDocument()
    })

    it('отменяет Бронирование по Токену и показывает сообщение об успехе', async () => {
      await renderPageWithSlots()
      mockBookingsCancel.mockResolvedValue({ data: undefined, error: null } as never)

      fireEvent.change(screen.getByPlaceholderText('Токен отмены'), {
        target: { value: 'token-to-cancel' },
      })
      submitCancelForm()

      await waitFor(() => {
        expect(mockBookingsCancel).toHaveBeenCalledWith({
          path: { cancelToken: 'token-to-cancel' },
        })
      })
      expect(await screen.findByText('Бронирование отменено')).toBeInTheDocument()
    })

    it('показывает ошибку, когда Токен не найден (404)', async () => {
      await renderPageWithSlots()
      mockBookingsCancel.mockResolvedValue({
        data: null,
        error: { code: 'not-found', message: 'Бронирование не найдено или уже отменено' },
      } as never)

      fireEvent.change(screen.getByPlaceholderText('Токен отмены'), {
        target: { value: 'unknown-token' },
      })
      submitCancelForm()

      expect(
        await screen.findByText('Бронирование с этим токеном не найдено или уже отменено'),
      ).toBeInTheDocument()
    })

    it('валидирует непустой Токен на клиенте', async () => {
      await renderPageWithSlots()

      submitCancelForm()

      expect(screen.getByText('Введите токен отмены')).toBeInTheDocument()
      expect(mockBookingsCancel).not.toHaveBeenCalled()
    })
  })
})
