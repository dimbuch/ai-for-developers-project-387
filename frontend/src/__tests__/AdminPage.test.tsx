import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AdminPage from '../pages/AdminPage'
import * as api from '../api'

vi.mock('../api', () => ({
  eventTypesList: vi.fn(),
  eventTypesCreate: vi.fn(),
  eventTypesUpdate: vi.fn(),
  eventTypesRemove: vi.fn(),
  ownerBookingsList: vi.fn(),
  ownerBookingsCancel: vi.fn(),
}))

const mockEventTypesList = vi.mocked(api.eventTypesList)
const mockEventTypesCreate = vi.mocked(api.eventTypesCreate)
const mockEventTypesUpdate = vi.mocked(api.eventTypesUpdate)
const mockEventTypesRemove = vi.mocked(api.eventTypesRemove)
const mockOwnerBookingsList = vi.mocked(api.ownerBookingsList)
const mockOwnerBookingsCancel = vi.mocked(api.ownerBookingsCancel)

/** Предстоящее Бронирование Владельца для тестов списка и отмены */
const UPCOMING_BOOKING = {
  id: 'b-1',
  eventTypeId: 'et-1',
  eventTypeName: 'Знакомство',
  guestName: 'Иван Гость',
  startsAt: '2026-12-27T10:00:00.000Z',
  endsAt: '2026-12-27T10:30:00.000Z',
  cancelled: false,
  createdAt: '2026-12-26T12:00:00.000Z',
}

/** Предстоящее Бронирование с Темой разговора */
const UPCOMING_BOOKING_WITH_TOPIC = {
  ...UPCOMING_BOOKING,
  id: 'b-topic-1',
  topic: 'Обсуждение запуска',
}

describe('AdminPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    // По умолчанию: пустой список бронирований
    mockOwnerBookingsList.mockResolvedValue({ data: [], error: null } as never)
    mockOwnerBookingsCancel.mockResolvedValue({ data: undefined, error: null } as never)
  })

  it('рендерит заголовок и подзаголовок', () => {
    mockEventTypesList.mockResolvedValue({ data: [], error: null } as never)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Админка')
    expect(screen.getByText('Управление Типами встречи')).toBeInTheDocument()
  })

  it('показывает сообщение, когда Типов встречи нет', async () => {
    mockEventTypesList.mockResolvedValue({ data: [], error: null } as never)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Пока нет ни одного Типа встречи.')).toBeInTheDocument()
    })
  })

  it('отображает список Типов встречи из SDK', async () => {
    mockEventTypesList.mockResolvedValue({
      data: [
        { id: '1', name: 'Знакомство', durationMinutes: 30 },
        { id: '2', name: 'Собеседование', durationMinutes: 60 },
      ],
      error: null,
    } as never)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Знакомство')).toBeInTheDocument()
      expect(screen.getByText('30 мин')).toBeInTheDocument()
      expect(screen.getByText('Собеседование')).toBeInTheDocument()
      expect(screen.getByText('60 мин')).toBeInTheDocument()
    })
  })

  it('показывает ошибку при сбое загрузки', async () => {
    mockEventTypesList.mockResolvedValue({ data: null, error: { code: 'server-error' } } as never)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Не удалось загрузить Типы встречи')
    })
  })

  it('создаёт Тип встречи через форму', async () => {
    mockEventTypesList.mockResolvedValue({ data: [], error: null } as never)
    mockEventTypesCreate.mockResolvedValue({
      data: { id: '3', name: 'Новый тип', durationMinutes: 45 },
      error: null,
    } as never)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    await screen.findByRole('button', { name: 'Создать Тип встречи' })
    fireEvent.click(screen.getByRole('button', { name: 'Создать Тип встречи' }))

    fireEvent.change(screen.getByLabelText('Название *'), { target: { value: 'Новый тип' } })
    fireEvent.change(screen.getByLabelText('Длительность (мин) *'), { target: { value: '45' } })
    fireEvent.click(screen.getByRole('button', { name: 'Создать' }))

    await waitFor(() => {
      expect(mockEventTypesCreate).toHaveBeenCalledWith({
        body: { name: 'Новый тип', description: '', durationMinutes: 45 },
      })
    })
  })

  it('обновляет Тип встречи через форму редактирования', async () => {
    mockEventTypesList.mockResolvedValue({
      data: [{ id: '1', name: 'Знакомство', durationMinutes: 30 }],
      error: null,
    } as never)
    mockEventTypesUpdate.mockResolvedValue({ data: {}, error: null } as never)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Редактировать' }))

    fireEvent.change(screen.getByLabelText('Название *'), { target: { value: 'Новое название' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => {
      expect(mockEventTypesUpdate).toHaveBeenCalledWith({
        path: { id: '1' },
        body: { name: 'Новое название', description: '', durationMinutes: 30 },
      })
    })
  })

  it('показывает ошибку при сбое удаления (например, 409 при наличии броней)', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    mockEventTypesList.mockResolvedValue({
      data: [{ id: '1', name: 'Знакомство', durationMinutes: 30 }],
      error: null,
    } as never)
    mockEventTypesRemove.mockResolvedValue({
      data: null,
      error: { code: 'conflict', message: 'Нельзя удалить Тип встречи с активными бронированиями' },
    } as never)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Удалить' }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Не удалось удалить Тип встречи')
    })
  })

  it('отображает предстоящие Бронирования Владельца', async () => {
    mockEventTypesList.mockResolvedValue({ data: [], error: null } as never)
    mockOwnerBookingsList.mockResolvedValue({
      data: [UPCOMING_BOOKING],
      error: null,
    } as never)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    expect(await screen.findByTestId('owner-booking-item')).toBeInTheDocument()
    expect(screen.getByText('Знакомство')).toBeInTheDocument()
    expect(screen.getByText('Иван Гость')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Отменить' })).toBeInTheDocument()
    // Без темы пустая подпись не выводится
    expect(screen.queryByTestId('booking-topic')).not.toBeInTheDocument()
    expect(screen.queryByText(/Тема разговора/)).not.toBeInTheDocument()
  })

  it('отображает Тему разговора в элементе предстоящего Бронирования', async () => {
    mockEventTypesList.mockResolvedValue({ data: [], error: null } as never)
    mockOwnerBookingsList.mockResolvedValue({
      data: [UPCOMING_BOOKING_WITH_TOPIC],
      error: null,
    } as never)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    const item = await screen.findByTestId('owner-booking-item')
    expect(item).toBeInTheDocument()
    expect(screen.getByTestId('booking-topic')).toHaveTextContent(
      'Тема разговора: Обсуждение запуска',
    )
    expect(screen.getByText('Знакомство')).toBeInTheDocument()
    expect(screen.getByText('Иван Гость')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Отменить' })).toBeInTheDocument()
  })

  it('отменяет Бронирование с темой по кнопке', async () => {
    mockEventTypesList.mockResolvedValue({ data: [], error: null } as never)
    mockOwnerBookingsList.mockResolvedValue({
      data: [UPCOMING_BOOKING_WITH_TOPIC],
      error: null,
    } as never)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    const cancelButton = await screen.findByRole('button', { name: 'Отменить' })
    fireEvent.click(cancelButton)

    await waitFor(() => {
      expect(mockOwnerBookingsCancel).toHaveBeenCalledWith({
        path: { id: 'b-topic-1' },
      })
    })
  })

  it('показывает пустое состояние, когда предстоящих Бронирований нет', async () => {
    mockEventTypesList.mockResolvedValue({ data: [], error: null } as never)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Пока нет предстоящих встреч.')).toBeInTheDocument()
  })

  it('отменяет Бронирование по кнопке и перезагружает список', async () => {
    mockEventTypesList.mockResolvedValue({
      data: [{ id: 'et-1', name: 'Знакомство', durationMinutes: 30 }],
      error: null,
    } as never)
    mockOwnerBookingsList.mockResolvedValue({
      data: [UPCOMING_BOOKING],
      error: null,
    } as never)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    const cancelButton = await screen.findByRole('button', { name: 'Отменить' })
    fireEvent.click(cancelButton)

    await waitFor(() => {
      expect(mockOwnerBookingsCancel).toHaveBeenCalledWith({
        path: { id: 'b-1' },
      })
    })

    // Список перезагружен: ownerBookingsList вызван повторно (начальная + после отмены)
    await waitFor(() => {
      expect(mockOwnerBookingsList).toHaveBeenCalledTimes(2)
    })
  })

  it('показывает ошибку при сбое отмены Бронирования', async () => {
    mockEventTypesList.mockResolvedValue({ data: [], error: null } as never)
    mockOwnerBookingsList.mockResolvedValue({
      data: [UPCOMING_BOOKING],
      error: null,
    } as never)
    mockOwnerBookingsCancel.mockResolvedValue({
      data: null,
      error: { code: 'not-found', message: 'Бронирование не найдено или уже отменено' },
    } as never)

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Отменить' }))

    expect(await screen.findByText('Не удалось отменить Бронирование')).toBeInTheDocument()
  })
})
