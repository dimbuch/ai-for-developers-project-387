import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import HomePage from '../pages/HomePage'

describe('HomePage', () => {
  it('рендерит заголовок, описание и кнопку CTA', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Календарь звонков')
    expect(screen.getByText(/Миниатюрный аналог cal\.com/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Записаться' })).toBeInTheDocument()
  })

  it('показывает три буллета фич', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.getByText('Гибкая длительность — 15, 30, 45 или 60 минут')).toBeInTheDocument()
    expect(screen.getByText('Гость записывается без регистрации')).toBeInTheDocument()
    expect(screen.getByText('Запись на 14 дней вперёд')).toBeInTheDocument()
  })

  it('ведёт на страницу записи по клику на CTA', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('link', { name: 'Записаться' }))

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Страница записи')

    // Ждём пока загрузится страница записи и отобразится пустое состояние
    const emptyMessage = await screen.findByText('Пока нет доступных типов встреч')
    expect(emptyMessage).toBeInTheDocument()
  })
})
