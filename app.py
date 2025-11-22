from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from database import db
import json
from datetime import datetime

app = Flask(__name__)
app.secret_key = 'your-secret-key-here'

@app.route('/')
def index():
    return render_template('index.html')

# API для пользователей
@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    email = data.get('email')
    password = data.get('password')
    
    user = db.get_user_by_email(email)
    if user and user['password'] == password:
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
    data = request.json
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')
    phone = data.get('phone', '')
    
    # Проверяем, существует ли пользователь
    existing_user = db.get_user_by_email(email)
    if existing_user:
        return jsonify({'success': False, 'message': 'Пользователь с таким email уже существует'})
    
    user_id = db.create_user(name, email, password, phone)
    if user_id:
        return jsonify({'success': True, 'message': 'Регистрация успешна'})
    
    return jsonify({'success': False, 'message': 'Ошибка регистрации'})

@app.route('/api/users', methods=['GET'])
def get_users():
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    users = db.get_all_users()
    return jsonify(users)

@app.route('/api/users/<int:user_id>', methods=['DELETE'])
def delete_user(user_id):
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    if db.delete_user(user_id):
        return jsonify({'success': True})
    return jsonify({'success': False})

# API для статей блога
@app.route('/api/blog/posts', methods=['GET'])
def get_blog_posts():
    posts = db.get_all_blog_posts()
    return jsonify(posts)

@app.route('/api/blog/posts', methods=['POST'])
def create_blog_post():
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    data = request.json
    post_id = db.create_blog_post(
        data['title'],
        data['excerpt'],
        data['content'],
        data['image_url'],
        data['category'],
        data['post_date']
    )
    
    if post_id:
        return jsonify({'success': True, 'post_id': post_id})
    return jsonify({'success': False})

@app.route('/api/blog/posts/<int:post_id>', methods=['PUT'])
def update_blog_post(post_id):
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    data = request.json
    if db.update_blog_post(
        post_id,
        data['title'],
        data['excerpt'],
        data['content'],
        data['image_url'],
        data['category'],
        data['post_date']
    ):
        return jsonify({'success': True})
    return jsonify({'success': False})

@app.route('/api/blog/posts/<int:post_id>', methods=['DELETE'])
def delete_blog_post(post_id):
    if session.get('user_role') != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    
    if db.delete_blog_post(post_id):
        return jsonify({'success': True})
    return jsonify({'success': False})

# API для маршрутов
@app.route('/api/routes', methods=['GET'])
def get_routes():
    routes = db.get_all_routes()
    return jsonify(routes)

@app.route('/api/logout')
def logout():
    session.clear()
    return jsonify({'success': True})

if __name__ == '__main__':
    app.run(debug=True, port=5000)