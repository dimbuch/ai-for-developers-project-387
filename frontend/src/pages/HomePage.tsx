import { Link } from 'react-router-dom'

function HomePage() {
  return (
    <main className="home">
      <section className="hero">
        <h1 className="hero-title">Календарь звонков</h1>
        <p className="hero-subtitle">
          Миниатюрный аналог cal.com: владелец заводит типы встреч, а гость
          записывается на удобное время по публичной ссылке — без регистрации.
        </p>
        <Link className="cta-button" to="/booking">
          Записаться
        </Link>
      </section>
      <section className="features">
        <ul className="features-list">
          <li className="feature-item">Гибкая длительность — 15, 30, 45 или 60 минут</li>
          <li className="feature-item">Гость записывается без регистрации</li>
          <li className="feature-item">Запись на 14 дней вперёд</li>
        </ul>
      </section>
      <footer className="home-footer">
        <Link to="/admin" className="admin-link">
          Админка
        </Link>
      </footer>
    </main>
  )
}

export default HomePage
