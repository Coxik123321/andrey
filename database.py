import mysql.connector
from mysql.connector import Error
import json
from datetime import datetime

class BusTicketDB:
    def __init__(self):
        self.connection = None
        self.connect()
        
    def connect(self):
        try:
            self.connection = mysql.connector.connect(
                host='localhost',
                user='root',
                password='',  # Ваш пароль MySQL
                database='bus_tickets'
            )
            if self.connection.is_connected():
                print("Успешное подключение к базе данных")
                self.create_tables()
        except Error as e:
            print(f"Ошибка подключения: {e}")
            # Создаем базу данных если не существует
            self.create_database()
    
    def create_database(self):
        try:
            connection = mysql.connector.connect(
                host='localhost',
                user='root',
                password=''
            )
            cursor = connection.cursor()
            cursor.execute("CREATE DATABASE IF NOT EXISTS bus_tickets")
            print("База данных создана")
            connection.close()
            self.connect()
        except Error as e:
            print(f"Ошибка создания базы данных: {e}")
    
    def create_tables(self):
        try:
            cursor = self.connection.cursor()
            
            # Таблица пользователей
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS users (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    name VARCHAR(255) NOT NULL,
                    email VARCHAR(255) UNIQUE NOT NULL,
                    password VARCHAR(255) NOT NULL,
                    phone VARCHAR(20),
                    role ENUM('user', 'admin') DEFAULT 'user',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            ''')
            
            # Таблица маршрутов
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS routes (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    departure VARCHAR(255) NOT NULL,
                    arrival VARCHAR(255) NOT NULL,
                    departure_time TIME NOT NULL,
                    arrival_time TIME NOT NULL,
                    duration VARCHAR(50) NOT NULL,
                    price DECIMAL(10,2) NOT NULL,
                    bus_type VARCHAR(100) NOT NULL,
                    seats INT NOT NULL,
                    image_url TEXT,
                    route_date DATE NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            ''')
            
            # Таблица статей блога
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS blog_posts (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    title VARCHAR(500) NOT NULL,
                    excerpt TEXT NOT NULL,
                    content TEXT NOT NULL,
                    image_url TEXT,
                    category VARCHAR(100) NOT NULL,
                    post_date DATE NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            ''')
            
            # Таблица бронирований
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS bookings (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    user_id INT NOT NULL,
                    route_id INT NOT NULL,
                    seat_number INT NOT NULL,
                    passenger_name VARCHAR(255) NOT NULL,
                    passenger_phone VARCHAR(20) NOT NULL,
                    passenger_email VARCHAR(255) NOT NULL,
                    booking_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    status ENUM('confirmed', 'cancelled') DEFAULT 'confirmed',
                    FOREIGN KEY (user_id) REFERENCES users(id),
                    FOREIGN KEY (route_id) REFERENCES routes(id)
                )
            ''')
            
            self.connection.commit()
            print("Таблицы созданы успешно")
            
            # Добавляем администратора по умолчанию
            self.create_default_admin()
            self.create_sample_data()
            
        except Error as e:
            print(f"Ошибка создания таблиц: {e}")
    
    def create_default_admin(self):
        try:
            cursor = self.connection.cursor()
            
            # Проверяем, существует ли уже администратор
            cursor.execute("SELECT * FROM users WHERE email = 'admin'")
            if not cursor.fetchone():
                cursor.execute('''
                    INSERT INTO users (name, email, password, role)
                    VALUES (%s, %s, %s, %s)
                ''', ('Администратор', 'admin', '12345', 'admin'))
                self.connection.commit()
                print("Администратор по умолчанию создан")
                
        except Error as e:
            print(f"Ошибка создания администратора: {e}")
    
    def create_sample_data(self):
        try:
            cursor = self.connection.cursor()
            
            # Проверяем, есть ли уже данные
            cursor.execute("SELECT COUNT(*) FROM routes")
            if cursor.fetchone()[0] == 0:
                # Добавляем примеры маршрутов
                sample_routes = [
                    ('Москва', 'Казань', '08:00', '14:00', '6 часов', 700.00, 'Комфорт', 40, 
                     'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957', '2025-06-15'),
                    ('Москва', 'Новосибирск', '10:30', '16:30', '6 часов', 550.00, 'Стандарт', 50,
                     'img/132.jpg', '2025-06-16')
                ]
                
                cursor.executemany('''
                    INSERT INTO routes (departure, arrival, departure_time, arrival_time, 
                                     duration, price, bus_type, seats, image_url, route_date)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ''', sample_routes)
                
                # Добавляем примеры статей
                sample_posts = [
                    ('Как подготовиться к длительной поездке на автобусе',
                     'Полезные советы для комфортного путешествия на дальние расстояния.',
                     'Полное содержание статьи...', 'img/12.jpg', 'Советы', '2025-06-15'),
                    ('Топ 5 самых живописных маршрутов этого лета',
                     'Подборка самых красивых дорог, которые стоит проехать на автобусе.',
                     'Полное содержание статьи...', 'img/123.jpg', 'Маршруты', '2025-06-10')
                ]
                
                cursor.executemany('''
                    INSERT INTO blog_posts (title, excerpt, content, image_url, category, post_date)
                    VALUES (%s, %s, %s, %s, %s, %s)
                ''', sample_posts)
                
                self.connection.commit()
                print("Примеры данных добавлены")
                
        except Error as e:
            print(f"Ошибка добавления примеров данных: {e}")
    
    # Методы для работы с пользователями
    def get_user_by_email(self, email):
        try:
            cursor = self.connection.cursor(dictionary=True)
            cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
            return cursor.fetchone()
        except Error as e:
            print(f"Ошибка получения пользователя: {e}")
            return None
    
    def create_user(self, name, email, password, phone=''):
        try:
            cursor = self.connection.cursor()
            cursor.execute('''
                INSERT INTO users (name, email, password, phone)
                VALUES (%s, %s, %s, %s)
            ''', (name, email, password, phone))
            self.connection.commit()
            return cursor.lastrowid
        except Error as e:
            print(f"Ошибка создания пользователя: {e}")
            return None
    
    def get_all_users(self):
        try:
            cursor = self.connection.cursor(dictionary=True)
            cursor.execute("SELECT id, name, email, phone, role, created_at FROM users")
            return cursor.fetchall()
        except Error as e:
            print(f"Ошибка получения пользователей: {e}")
            return []
    
    def delete_user(self, user_id):
        try:
            cursor = self.connection.cursor()
            cursor.execute("DELETE FROM users WHERE id = %s", (user_id,))
            self.connection.commit()
            return cursor.rowcount > 0
        except Error as e:
            print(f"Ошибка удаления пользователя: {e}")
            return False
    
    # Методы для работы со статьями блога
    def get_all_blog_posts(self):
        try:
            cursor = self.connection.cursor(dictionary=True)
            cursor.execute("SELECT * FROM blog_posts ORDER BY post_date DESC")
            return cursor.fetchall()
        except Error as e:
            print(f"Ошибка получения статей: {e}")
            return []
    
    def create_blog_post(self, title, excerpt, content, image_url, category, post_date):
        try:
            cursor = self.connection.cursor()
            cursor.execute('''
                INSERT INTO blog_posts (title, excerpt, content, image_url, category, post_date)
                VALUES (%s, %s, %s, %s, %s, %s)
            ''', (title, excerpt, content, image_url, category, post_date))
            self.connection.commit()
            return cursor.lastrowid
        except Error as e:
            print(f"Ошибка создания статьи: {e}")
            return None
    
    def update_blog_post(self, post_id, title, excerpt, content, image_url, category, post_date):
        try:
            cursor = self.connection.cursor()
            cursor.execute('''
                UPDATE blog_posts 
                SET title = %s, excerpt = %s, content = %s, image_url = %s, category = %s, post_date = %s
                WHERE id = %s
            ''', (title, excerpt, content, image_url, category, post_date, post_id))
            self.connection.commit()
            return cursor.rowcount > 0
        except Error as e:
            print(f"Ошибка обновления статьи: {e}")
            return False
    
    def delete_blog_post(self, post_id):
        try:
            cursor = self.connection.cursor()
            cursor.execute("DELETE FROM blog_posts WHERE id = %s", (post_id,))
            self.connection.commit()
            return cursor.rowcount > 0
        except Error as e:
            print(f"Ошибка удаления статьи: {e}")
            return False
    
    # Методы для работы с маршрутами
    def get_all_routes(self):
        try:
            cursor = self.connection.cursor(dictionary=True)
            cursor.execute("SELECT * FROM routes ORDER BY route_date")
            return cursor.fetchall()
        except Error as e:
            print(f"Ошибка получения маршрутов: {e}")
            return []
    
    def close(self):
        if self.connection and self.connection.is_connected():
            self.connection.close()
            print("Соединение с базой данных закрыто")

# Создание экземпляра базы данных при импорте
db = BusTicketDB()

if __name__ == "__main__":
    # Тестирование подключения
    users = db.get_all_users()
    print(f"Найдено пользователей: {len(users)}")
    
    routes = db.get_all_routes()
    print(f"Найдено маршрутов: {len(routes)}")
    
    posts = db.get_all_blog_posts()
    print(f"Найдено статей: {len(posts)}")