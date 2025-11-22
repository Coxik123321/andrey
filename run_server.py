# run_server.py
from flask import Flask, render_template, request, jsonify, session, send_from_directory
import os
import json
from datetime import datetime

app = Flask(__name__)
app.secret_key = 'bus-ticket-secret-key-2024'

# Создаем папки если их нет
os.makedirs('css', exist_ok=True)
os.makedirs('js', exist_ok=True) 
os.makedirs('img', exist_ok=True)
os.makedirs('data', exist_ok=True)

def load_data(filename, default=[]):
    """Загрузка данных из JSON файла"""
    try:
        with open(f'data/{filename}', 'r', encoding='utf-8') as f:
            return json.load(f)
    except:
        return default

def save_data(filename, data):
    """Сохранение данных в JSON файл"""
    with open(f'data/{filename}', 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

# Инициализация данных при первом запуске
def init_data():
    """Создание начальных данных"""
    # Пользователи
    if not os.path.exists('data/users.json'):
        save_data('users.json', [
            {
                "id": 1,
                "name": "Администратор", 
                "email": "admin",
                "password": "12345",
                "phone": "+7 (000) 000-00-00",
                "role": "admin",
                "created_at": datetime.now().isoformat()
            }
        ])
    
    # Статьи блога
    if not os.path.exists('data/blog_posts.json'):
        save_data('blog_posts.json', [
            {
                "id": 1,
                "title": "Как подготовиться к длительной поездке на автобусе",
                "excerpt": "Полезные советы для комфортного путешествия на дальние расстояния.",
                "content": "Полное содержание статьи о подготовке к поездке...",
                "image": "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?ixlib=rb-1.2.1&auto=format&fit=crop&w=1350&q=80",
                "date": "2025-06-15",
                "category": "Советы"
            }
        ])
    
    # Маршруты
    if not os.path.exists('data/routes.json'):
        save_data('routes.json', [
            {
                "id": 1,
                "departure": "Москва",
                "arrival": "Казань",
                "departure_time": "08:00",
                "arrival_time": "14:00",
                "duration": "6 часов",
                "price": 700,
                "bus_type": "Комфорт",
                "seats": 40,
                "image_url": "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?ixlib=rb-1.2.1&auto=format&fit=crop&w=1350&q=80",
                "route_date": "2025-06-15"
            }
        ])
    
    # Бронирования
    if not os.path.exists('data/bookings.json'):
        save_data('bookings.json', [])
    
    # Платежные карты
    if not os.path.exists('data/payment_cards.json'):
        save_data('payment_cards.json', [])

@app.route('/')
def index():
    """Главная страница"""
    return send_from_directory('.', 'index.html')

@app.route('/<path:filename>')
def serve_static(filename):
    """Обслуживание статических файлов"""
    return send_from_directory('.', filename)

@app.route('/css/<path:filename>')
def serve_css(filename):
    """CSS файлы"""
    return send_from_directory('css', filename)

@app.route('/js/<path:filename>')
def serve_js(filename):
    """JS файлы"""
    return send_from_directory('js', filename)

@app.route('/img/<path:filename>')
def serve_img(filename):
    """Изображения"""
    return send_from_directory('img', filename)

# API для аутентификации
@app.route('/api/login', methods=['POST'])
def login():
    """Вход пользователя"""
    data = request.json
    email = data.get('email')
    password = data.get('password')
    
    users = load_data('users.json')
    user = next((u for u in users if u['email'] == email and u['password'] == password), None)
    
    if user:
        session['user_id'] = user['id']
        session['user_name'] = user['name']
        session['user_email'] = user['email']
        session['user_role'] = user['role']
        
        return jsonify({
            'success': True,
            'user': {
                'id': user['id'],
                'name': user['name'],
                'email': user['email'],
                'role': user['role']
            }
        })
    
    return jsonify({'success': False, 'message': 'Неверный email или пароль'})

@app.route('/api/register', methods=['POST'])
def register():
    """Регистрация пользователя"""
    data = request.json
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')
    phone = data.get('phone', '')
    
    users = load_data('users.json')
    if any(u['email'] == email for u in users):
        return jsonify({'success': False, 'message': 'Пользователь с таким email уже существует'})
    
    new_user = {
        'id': max([u['id'] for u in users], default=0) + 1,
        'name': name,
        'email': email,
        'password': password,
        'phone': phone,
        'role': 'user',
        'created_at': datetime.now().isoformat()
    }
    
    users.append(new_user)
    save_data('users.json', users)
    
    return jsonify({'success': True, 'message': 'Регистрация успешна'})

# API для пользователей
@app.route('/api/users', methods=['GET'])
def get_users():
    """Получение списка пользователей"""
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    users = load_data('users.json')
    for user in users:
        if 'password' in user:
            del user['password']
    return jsonify(users)

@app.route('/api/users/<int:user_id>', methods=['PUT'])
def update_user(user_id):
    """Обновление пользователя"""
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    data = request.json
    users = load_data('users.json')
    
    for i, user in enumerate(users):
        if user['id'] == user_id:
            # Проверяем, не меняется ли email на уже существующий
            if data.get('email') and data['email'] != user['email']:
                if any(u['email'] == data['email'] for u in users if u['id'] != user_id):
                    return jsonify({'success': False, 'message': 'Пользователь с таким email уже существует'})
            
            # Обновляем данные пользователя
            users[i].update({
                'name': data.get('name', user['name']),
                'email': data.get('email', user['email']),
                'phone': data.get('phone', user['phone']),
                'role': data.get('role', user['role'])
            })
            
            # Если указан новый пароль, обновляем его
            if data.get('password'):
                users[i]['password'] = data['password']
            
            save_data('users.json', users)
            return jsonify({'success': True})
    
    return jsonify({'success': False, 'message': 'Пользователь не найден'})

@app.route('/api/users/<int:user_id>', methods=['DELETE'])
def delete_user(user_id):
    """Удаление пользователя"""
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    users = load_data('users.json')
    users = [u for u in users if u['id'] != user_id]
    save_data('users.json', users)
    
    return jsonify({'success': True})

# API для блога
@app.route('/api/blog/posts', methods=['GET'])
def get_blog_posts():
    """Получение всех статей блога"""
    posts = load_data('blog_posts.json')
    return jsonify(posts)

@app.route('/api/blog/posts', methods=['POST'])
def create_blog_post():
    """Создание новой статьи"""
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    data = request.json
    posts = load_data('blog_posts.json')
    
    new_post = {
        'id': max([p['id'] for p in posts], default=0) + 1,
        'title': data['title'],
        'excerpt': data['excerpt'],
        'content': data['content'],
        'image': data.get('image_url', data.get('image', '')),
        'category': data['category'],
        'date': data.get('post_date', data.get('date', datetime.now().strftime('%Y-%m-%d')))
    }
    
    posts.append(new_post)
    save_data('blog_posts.json', posts)
    
    return jsonify({'success': True, 'post_id': new_post['id']})

@app.route('/api/blog/posts/<int:post_id>', methods=['PUT'])
def update_blog_post(post_id):
    """Обновление статьи"""
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    data = request.json
    posts = load_data('blog_posts.json')
    
    for i, post in enumerate(posts):
        if post['id'] == post_id:
            posts[i] = {
                **post,
                'title': data['title'],
                'excerpt': data['excerpt'],
                'content': data['content'],
                'image': data.get('image_url', data.get('image', post['image'])),
                'category': data['category'],
                'date': data.get('post_date', data.get('date', post['date']))
            }
            save_data('blog_posts.json', posts)
            return jsonify({'success': True})
    
    return jsonify({'success': False, 'message': 'Статья не найдена'})

@app.route('/api/blog/posts/<int:post_id>', methods=['DELETE'])
def delete_blog_post(post_id):
    """Удаление статьи"""
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    posts = load_data('blog_posts.json')
    posts = [p for p in posts if p['id'] != post_id]
    save_data('blog_posts.json', posts)
    
    return jsonify({'success': True})

# API для маршрутов
@app.route('/api/routes', methods=['GET'])
def get_routes():
    """Получение всех маршрутов"""
    routes = load_data('routes.json')
    return jsonify(routes)

@app.route('/api/routes', methods=['POST'])
def create_route():
    """Создание нового маршрута"""
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    data = request.json
    routes = load_data('routes.json')
    
    new_route = {
        'id': max([r['id'] for r in routes], default=0) + 1,
        'departure': data['departure'],
        'arrival': data['arrival'],
        'departure_time': data['departure_time'],
        'arrival_time': data['arrival_time'],
        'duration': data['duration'],
        'price': float(data['price']),
        'bus_type': data['bus_type'],
        'seats': int(data['seats']),
        'image_url': data['image_url'],
        'route_date': data['route_date']
    }
    
    routes.append(new_route)
    save_data('routes.json', routes)
    
    return jsonify({'success': True, 'route_id': new_route['id']})

@app.route('/api/routes/<int:route_id>', methods=['PUT'])
def update_route(route_id):
    """Обновление маршрута"""
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    data = request.json
    routes = load_data('routes.json')
    
    for i, route in enumerate(routes):
        if route['id'] == route_id:
            routes[i] = {
                **route,
                'departure': data.get('departure', route['departure']),
                'arrival': data.get('arrival', route['arrival']),
                'departure_time': data.get('departure_time', route['departure_time']),
                'arrival_time': data.get('arrival_time', route['arrival_time']),
                'duration': data.get('duration', route['duration']),
                'price': float(data.get('price', route['price'])),
                'bus_type': data.get('bus_type', route['bus_type']),
                'seats': int(data.get('seats', route['seats'])),
                'image_url': data.get('image_url', route['image_url']),
                'route_date': data.get('route_date', route['route_date'])
            }
            save_data('routes.json', routes)
            return jsonify({'success': True})
    
    return jsonify({'success': False, 'message': 'Маршрут не найден'})

@app.route('/api/routes/<int:route_id>', methods=['DELETE'])
def delete_route(route_id):
    """Удаление маршрута"""
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    routes = load_data('routes.json')
    routes = [r for r in routes if r['id'] != route_id]
    save_data('routes.json', routes)
    
    return jsonify({'success': True})

# API для бронирований
@app.route('/api/bookings', methods=['POST'])
def create_booking():
    """Создание бронирования"""
    if not session.get('user_id'):
        return jsonify({'error': 'Требуется авторизация'}), 401
    
    data = request.json
    bookings = load_data('bookings.json')
    
    new_booking = {
        'id': max([b['id'] for b in bookings], default=0) + 1,
        'user_id': session['user_id'],
        'route_id': data['route_id'],
        'seat_number': data['seat_number'],
        'passenger_name': data['passenger_name'],
        'passenger_phone': data['passenger_phone'],
        'passenger_email': data['passenger_email'],
        'status': 'confirmed',
        'booking_date': datetime.now().isoformat(),
        'total_price': data['total_price']
    }
    
    bookings.append(new_booking)
    save_data('bookings.json', bookings)
    
    return jsonify({'success': True, 'booking_id': new_booking['id']})

@app.route('/api/bookings/user', methods=['GET'])
def get_user_bookings():
    """Получение бронирований пользователя"""
    if not session.get('user_id'):
        return jsonify({'error': 'Требуется авторизация'}), 401
    
    bookings = load_data('bookings.json')
    user_bookings = [b for b in bookings if b['user_id'] == session['user_id']]
    
    # Добавляем информацию о маршрутах
    routes = load_data('routes.json')
    for booking in user_bookings:
        route = next((r for r in routes if r['id'] == booking['route_id']), None)
        if route:
            booking['route_info'] = route
    
    return jsonify(user_bookings)

@app.route('/api/bookings/<int:booking_id>', methods=['DELETE'])
def cancel_booking(booking_id):
    """Отмена бронирования"""
    if not session.get('user_id'):
        return jsonify({'error': 'Требуется авторизация'}), 401
    
    bookings = load_data('bookings.json')
    
    for i, booking in enumerate(bookings):
        if booking['id'] == booking_id and booking['user_id'] == session['user_id']:
            bookings[i]['status'] = 'cancelled'
            save_data('bookings.json', bookings)
            return jsonify({'success': True})
    
    return jsonify({'success': False, 'message': 'Бронирование не найдено'})

# API для платежных карт
@app.route('/api/payment-cards', methods=['POST'])
def add_payment_card():
    """Добавление платежной карты"""
    if not session.get('user_id'):
        return jsonify({'error': 'Требуется авторизация'}), 401
    
    data = request.json
    cards = load_data('payment_cards.json')
    
    new_card = {
        'id': max([c['id'] for c in cards], default=0) + 1,
        'user_id': session['user_id'],
        'card_number': data['card_number'][-4:],  # Сохраняем только последние 4 цифры
        'card_holder': data['card_holder'],
        'expiry_date': data['expiry_date'],
        'is_default': data.get('is_default', False),
        'added_date': datetime.now().isoformat()
    }
    
    cards.append(new_card)
    save_data('payment_cards.json', cards)
    
    return jsonify({'success': True, 'card_id': new_card['id']})

@app.route('/api/payment-cards/user', methods=['GET'])
def get_user_cards():
    """Получение карт пользователя"""
    if not session.get('user_id'):
        return jsonify({'error': 'Требуется авторизация'}), 401
    
    cards = load_data('payment_cards.json')
    user_cards = [c for c in cards if c['user_id'] == session['user_id']]
    return jsonify(user_cards)

@app.route('/api/payment-cards/<int:card_id>', methods=['DELETE'])
def delete_payment_card(card_id):
    """Удаление платежной карты"""
    if not session.get('user_id'):
        return jsonify({'error': 'Требуется авторизация'}), 401
    
    cards = load_data('payment_cards.json')
    cards = [c for c in cards if not (c['id'] == card_id and c['user_id'] == session['user_id'])]
    save_data('payment_cards.json', cards)
    
    return jsonify({'success': True})

# Статистика
@app.route('/api/stats/user-spending', methods=['GET'])
def get_user_spending():
    """Получение статистики трат пользователя"""
    if not session.get('user_id'):
        return jsonify({'error': 'Требуется авторизация'}), 401
    
    bookings = load_data('bookings.json')
    user_bookings = [b for b in bookings if b['user_id'] == session['user_id'] and b['status'] == 'confirmed']
    
    total_spent = sum(b['total_price'] for b in user_bookings)
    trips_count = len(user_bookings)
    
    return jsonify({
        'total_spent': total_spent,
        'trips_count': trips_count,
        'bookings': user_bookings
    })

@app.route('/api/logout')
def logout():
    """Выход пользователя"""
    session.clear()
    return jsonify({'success': True})

@app.route('/api/bookings/admin', methods=['GET'])
def get_all_bookings_admin():
    """Получение всех бронирований для админа"""
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    bookings = load_data('bookings.json')
    
    # Добавляем информацию о маршрутах и пользователях
    routes = load_data('routes.json')
    users = load_data('users.json')
    
    for booking in bookings:
        route = next((r for r in routes if r['id'] == booking['route_id']), None)
        user = next((u for u in users if u['id'] == booking['user_id']), None)
        
        if route:
            booking['route_info'] = route
        if user:
            booking['user_info'] = {
                'name': user['name'],
                'email': user['email'],
                'phone': user.get('phone', '')
            }
    
    return jsonify(bookings)

if __name__ == '__main__':
    init_data()
    
    print("=" * 60)
    print("🚌 СЕРВЕР АВТОБУСНЫХ БИЛЕТОВ ЗАПУЩЕН")
    print("=" * 60)
    print("📍 Адрес: http://localhost:5000")
    print("👤 Администратор: admin / 12345")
    print("⏹️  Остановка сервера: Ctrl+C")
    print("=" * 60)
    
    app.run(debug=True, host='127.0.0.1', port=5000)