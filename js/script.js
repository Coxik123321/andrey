// script.js
let isAuthenticated = localStorage.getItem('isAuthenticated') === 'true';
let isAdmin = localStorage.getItem('isAdmin') === 'true';
let currentUser = JSON.parse(localStorage.getItem('userData') || '{}');

// Базовый URL для API
const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
    ? 'http://localhost:5000/api' 
    : '/api';

// Переменные для бронирования
let selectedRoute = null;
let selectedSeat = null;
const occupiedSeats = new Set();

document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

async function initializeApp() {
    updateAuthUI();
    
    if (isAuthenticated) {
        await loadAccountData();
        await loadUserBookings();
        await loadPaymentCards();
        await loadUserSpending();
    }
    
    // Загружаем данные с сервера
    await loadRoutesFromServer();
    await loadBlogPostsFromServer();
    
    // Инициализация обработчиков событий
    initializeEventHandlers();
    
    // Инициализация занятых мест
    for (let i = 0; i < 20; i++) {
        occupiedSeats.add(Math.floor(Math.random() * 40) + 1);
    }
    
    // Принудительная привязка обработчика для админ-кнопки
    setTimeout(() => {
        const adminBtn = document.getElementById('admin-btn');
        if (adminBtn) {
            console.log('Привязываем обработчик к админ-кнопке');
            adminBtn.onclick = showAdminPanel;
        }
    }, 1000);
    
    // Отладочная информация
    debugAuthState();
}

function initializeEventHandlers() {
    // Обработчики модальных окон
    const loginBtn = document.getElementById('login-btn');
    const authModal = document.getElementById('auth-modal');
    const bookingModal = document.getElementById('booking-modal');
    const closeModals = document.querySelectorAll('.close-modal');
    const authTabs = document.querySelectorAll('.auth-tab');
    const authForms = document.querySelectorAll('.auth-form');
    const bookButtons = document.querySelectorAll('.book-btn');
    const confirmBookingBtn = document.getElementById('confirm-booking');
    const searchForm = document.getElementById('search-form');
    const registerBtn = document.getElementById('register-btn');
    const accountBtn = document.getElementById('account-btn');

    // Аутентификация
    authTabs.forEach(tab => {
        tab.addEventListener('click', function() {
            authTabs.forEach(t => t.classList.remove('active'));
            authForms.forEach(f => f.classList.remove('active'));
            
            this.classList.add('active');
            document.getElementById(`${this.dataset.tab}-form`).classList.add('active');
        });
    });

    if (loginBtn) {
        loginBtn.addEventListener('click', function() {
            if (authModal) authModal.style.display = 'flex';
        });
    }

    if (registerBtn) {
        registerBtn.addEventListener('click', function() {
            if (authModal) {
                authModal.style.display = 'flex';
                document.querySelector('.auth-tab[data-tab="register"]').click();
            }
        });
    }

    if (accountBtn) {
        accountBtn.addEventListener('click', function() {
            const accountModal = document.getElementById('account-modal');
            if (accountModal) accountModal.style.display = 'flex';
        });
    }

    // Бронирование
    if (bookButtons.length > 0) {
        bookButtons.forEach(btn => {
            btn.addEventListener('click', function() {
                const routeId = parseInt(this.dataset.id);
                const routes = JSON.parse(localStorage.getItem('routes') || '[]');
                selectedRoute = routes.find(r => r.id === routeId);

                if (selectedRoute && bookingModal) {
                    document.getElementById('booking-route').textContent = 
                        `${selectedRoute.departure} → ${selectedRoute.arrival}`;
                    document.getElementById('booking-time').textContent = 
                        `${formatDate(selectedRoute.route_date || selectedRoute.date)}, ${selectedRoute.departure_time || selectedRoute.departureTime}`;
                    document.getElementById('booking-price').textContent = 
                        `${selectedRoute.price} ₽`;
                    
                    renderSeats();
                    bookingModal.style.display = 'flex';
                }
            });
        });
    }

    // Закрытие модальных окон
    closeModals.forEach(btn => {
        btn.addEventListener('click', function() {
            const authModal = document.getElementById('auth-modal');
            const bookingModal = document.getElementById('booking-modal');
            const accountModal = document.getElementById('account-modal');
            const adminModal = document.getElementById('admin-modal');
            const blogEditorModal = document.getElementById('blog-editor-modal');
            const addCardModal = document.getElementById('add-card-modal');
            const userEditorModal = document.getElementById('user-editor-modal');
            const routeEditorModal = document.getElementById('route-editor-modal');
            
            if (authModal) authModal.style.display = 'none';
            if (bookingModal) bookingModal.style.display = 'none';
            if (accountModal) accountModal.style.display = 'none';
            if (adminModal) adminModal.style.display = 'none';
            if (blogEditorModal) blogEditorModal.style.display = 'none';
            if (addCardModal) addCardModal.style.display = 'none';
            if (userEditorModal) userEditorModal.style.display = 'none';
            if (routeEditorModal) routeEditorModal.style.display = 'none';
        });
    });

    window.addEventListener('click', function(event) {
        const authModal = document.getElementById('auth-modal');
        const bookingModal = document.getElementById('booking-modal');
        const accountModal = document.getElementById('account-modal');
        const adminModal = document.getElementById('admin-modal');
        const addCardModal = document.getElementById('add-card-modal');
        const userEditorModal = document.getElementById('user-editor-modal');
        const routeEditorModal = document.getElementById('route-editor-modal');
        
        if (authModal && event.target === authModal) {
            authModal.style.display = 'none';
        }
        if (bookingModal && event.target === bookingModal) {
            bookingModal.style.display = 'none';
        }
        if (accountModal && event.target === accountModal) {
            accountModal.style.display = 'none';
        }
        if (adminModal && event.target === adminModal) {
            adminModal.style.display = 'none';
        }
        if (addCardModal && event.target === addCardModal) {
            addCardModal.style.display = 'none';
        }
        if (userEditorModal && event.target === userEditorModal) {
            userEditorModal.style.display = 'none';
        }
        if (routeEditorModal && event.target === routeEditorModal) {
            routeEditorModal.style.display = 'none';
        }
    });

    // Универсальный обработчик закрытия модальных окон
    document.addEventListener('click', function(e) {
        // Закрытие по крестику
        if (e.target.classList.contains('close-modal')) {
            const modal = e.target.closest('.modal');
            if (modal) {
                modal.style.display = 'none';
            }
        }
        
        // Закрытие по кнопке отмены
        if (e.target.id === 'cancel-blog' || e.target.id === 'cancel-user' || e.target.id === 'cancel-route' || e.target.id === 'cancel-add-card') {
            const modal = e.target.closest('.modal');
            if (modal) {
                modal.style.display = 'none';
            }
        }
    });

    // Закрытие по клику вне модального окна для всех модалок
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal')) {
            e.target.style.display = 'none';
        }
    });

    // Формы
    const loginSubmit = document.getElementById('login-submit');
    const registerSubmit = document.getElementById('register-submit');
    
    if (loginSubmit) {
        loginSubmit.addEventListener('click', handleLogin);
    }
    
    if (registerSubmit) {
        registerSubmit.addEventListener('click', handleRegister);
    }
    
    if (searchForm) {
        searchForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const departure = document.getElementById('departure').value;
            const arrival = document.getElementById('arrival').value;
            const date = document.getElementById('date').value;
            const passengers = document.getElementById('passengers').value;
            
            if (!departure || !arrival) {
                alert('Пожалуйста, укажите города отправления и прибытия');
                return;
            }
            
            alert(`Поиск билетов: ${departure} → ${arrival}, ${date}, ${passengers} пассажир(а/ов)`);
        });
    }

    if (confirmBookingBtn) {
        confirmBookingBtn.addEventListener('click', confirmBooking);
    }

    // Обработчики для личного кабинета
    const logoutBtn = document.querySelector('.logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }

    const accountTabs = document.querySelectorAll('.account-tab');
    accountTabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const activeTab = document.querySelector('.account-tab.active');
            const activeContent = document.querySelector('.tab-content.active');
            
            if (activeTab) activeTab.classList.remove('active');
            if (activeContent) activeContent.classList.remove('active');
            
            this.classList.add('active');
            const tabContent = document.getElementById(`${this.dataset.tab}-tab`);
            if (tabContent) tabContent.classList.add('active');
            
            // При переключении на вкладку оплаты обновляем её содержимое
            if (this.dataset.tab === 'payment') {
                updatePaymentTab();
                loadPaymentCards();
                loadUserSpending();
            }
            
            // При переключении на вкладку поездок обновляем их
            if (this.dataset.tab === 'trips') {
                loadUserBookings();
            }
        });
    });

    const profileForm = document.getElementById('profile-form');
    if (profileForm) {
        profileForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const userData = {
                name: document.getElementById('profile-name').value,
                email: document.getElementById('account-email').textContent,
                phone: document.getElementById('profile-phone').value
            };
            
            localStorage.setItem('userData', JSON.stringify(userData));
            document.getElementById('account-username').textContent = userData.name;
            
            alert('Профиль успешно сохранен!');
        });
    }

    // Обработчики для блога
    document.querySelectorAll('.read-more').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            const postId = parseInt(this.dataset.id);
            showFullBlogPost(postId);
        });
    });

    // Обработчик для кнопки добавления карты
    const addCardBtn = document.getElementById('add-card-btn');
    if (addCardBtn) {
        addCardBtn.addEventListener('click', showAddCardModal);
    }
}

// Функции аутентификации
async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('auth-email').value;
    const password = document.getElementById('auth-password').value;
    
    if (!email || !password) {
        alert('Пожалуйста, заполните все поля');
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            localStorage.setItem('isAuthenticated', 'true');
            localStorage.setItem('isAdmin', data.user.role === 'admin' ? 'true' : 'false');
            localStorage.setItem('userData', JSON.stringify(data.user));
            
            isAuthenticated = true;
            isAdmin = data.user.role === 'admin';
            currentUser = data.user;
            
            updateAuthUI();
            await loadAccountData();
            await loadUserBookings();
            await loadPaymentCards();
            await loadUserSpending();
            
            const authModal = document.getElementById('auth-modal');
            if (authModal) authModal.style.display = 'none';
            
            if (isAdmin) {
                showNotification('Добро пожаловать в админ-панель!', 'success');
            } else {
                const accountModal = document.getElementById('account-modal');
                if (accountModal) accountModal.style.display = 'flex';
            }
        } else {
            alert(data.message || 'Ошибка входа');
        }
    } catch (error) {
        console.error('Ошибка входа:', error);
        alert('Ошибка соединения с сервером');
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('reg-name').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;
    const confirm = document.getElementById('reg-confirm').value;
    
    if (!name || !email || !password || !confirm) {
        alert('Пожалуйста, заполните все поля');
        return;
    }
    
    if (password !== confirm) {
        alert('Пароли не совпадают');
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ name, email, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('Регистрация успешна! Теперь вы можете войти.');
            document.querySelector('.auth-tab[data-tab="login"]').click();
            document.getElementById('auth-email').value = email;
        } else {
            alert(data.message || 'Ошибка регистрации');
        }
    } catch (error) {
        console.error('Ошибка регистрации:', error);
        alert('Ошибка соединения с сервером');
    }
}

// Функции UI
function updateAuthUI() {
    console.log('Updating auth UI...');
    
    const loginBtn = document.getElementById('login-btn');
    const registerBtn = document.getElementById('register-btn');
    const accountBtn = document.getElementById('account-btn');
    
    let adminBtn = document.getElementById('admin-btn');
    if (!adminBtn) {
        adminBtn = createAdminButton();
    }
    
    if (isAuthenticated) {
        if (loginBtn) loginBtn.style.display = 'none';
        if (registerBtn) registerBtn.style.display = 'none';
        if (accountBtn) accountBtn.style.display = 'inline-block';
        
        if (isAdmin) {
            console.log('Показываем админ-кнопку');
            adminBtn.style.display = 'inline-block';
            // Принудительно привязываем обработчик
            adminBtn.onclick = showAdminPanel;
        } else {
            adminBtn.style.display = 'none';
        }
    } else {
        if (loginBtn) loginBtn.style.display = 'inline-block';
        if (registerBtn) registerBtn.style.display = 'inline-block';
        if (accountBtn) accountBtn.style.display = 'none';
        if (adminBtn) adminBtn.style.display = 'none';
    }
    
    console.log('Admin button state:', adminBtn.style.display);
}

function createAdminButton() {
    // Проверяем, не существует ли уже кнопка
    let adminBtn = document.getElementById('admin-btn');
    
    if (!adminBtn) {
        adminBtn = document.createElement('button');
        adminBtn.className = 'btn btn-outline';
        adminBtn.id = 'admin-btn';
        adminBtn.style.display = 'none';
        adminBtn.innerHTML = '<i class="fas fa-cog"></i> Админ-панель';
        
        const authButtons = document.querySelector('.auth-buttons');
        if (authButtons) {
            authButtons.appendChild(adminBtn);
        }
    }
    
    // Убедимся, что обработчик привязан
    adminBtn.onclick = showAdminPanel;
    
    return adminBtn;
}

// Бронирование билетов
async function confirmBooking() {
    if (!selectedSeat || !selectedRoute) {
        showNotification('Пожалуйста, выберите место', 'error');
        return;
    }
    
    const name = document.getElementById('passenger-name').value;
    const phone = document.getElementById('passenger-phone').value;
    const email = document.getElementById('passenger-email').value;
    
    if (!name || !phone || !email) {
        showNotification('Пожалуйста, заполните все данные пассажира', 'error');
        return;
    }
    
    try {
        const bookingData = {
            route_id: selectedRoute.id,
            seat_number: parseInt(selectedSeat),
            passenger_name: name,
            passenger_phone: phone,
            passenger_email: email,
            total_price: selectedRoute.price
        };
        
        const response = await fetch(`${API_BASE}/bookings`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(bookingData)
        });
        
        const result = await response.json();
        
        if (result.success) {
            showNotification('Бронирование подтверждено!', 'success');
            const bookingModal = document.getElementById('booking-modal');
            if (bookingModal) bookingModal.style.display = 'none';
            
            // Обновляем данные в личном кабинете
            await loadUserBookings();
            await loadUserSpending();
        } else {
            throw new Error(result.message || 'Ошибка бронирования');
        }
        
    } catch (error) {
        console.error('Ошибка бронирования:', error);
        showNotification('Ошибка бронирования', 'error');
    }
}

// Загрузка бронирований пользователя
async function loadUserBookings() {
    try {
        const response = await fetch(`${API_BASE}/bookings/user`);
        const bookings = await response.json();
        
        const upcomingTripsContainer = document.getElementById('upcoming-trips');
        const pastTripsContainer = document.getElementById('past-trips');
        
        if (upcomingTripsContainer && pastTripsContainer) {
            const now = new Date();
            
            const upcoming = bookings.filter(booking => 
                booking.status === 'confirmed' && 
                new Date(booking.route_info?.route_date) >= now
            );
            
            const past = bookings.filter(booking => 
                booking.status === 'confirmed' && 
                new Date(booking.route_info?.route_date) < now
            );
            
            const cancelled = bookings.filter(booking => booking.status === 'cancelled');
            
            renderBookingsList(upcomingTripsContainer, upcoming, 'upcoming');
            renderBookingsList(pastTripsContainer, [...past, ...cancelled], 'past');
        }
        
    } catch (error) {
        console.error('Ошибка загрузки бронирований:', error);
    }
}

function renderBookingsList(container, bookings, type) {
    if (!container) return;
    
    if (bookings.length === 0) {
        container.innerHTML = `<div class="no-data">${type === 'upcoming' ? 'Нет предстоящих поездок' : 'Нет завершенных поездок'}</div>`;
        return;
    }
    
    container.innerHTML = bookings.map(booking => `
        <div class="trip-card ${booking.status === 'cancelled' ? 'cancelled' : ''}">
            <div class="trip-info">
                <h4>${booking.route_info?.departure} → ${booking.route_info?.arrival}</h4>
                <p>📅 ${formatDate(booking.route_info?.route_date)} • 🕐 ${booking.route_info?.departure_time}</p>
                <p>💺 Место ${booking.seat_number} • 👤 ${booking.passenger_name}</p>
                <p class="trip-status ${booking.status}">${getStatusText(booking.status)}</p>
            </div>
            <div class="trip-actions">
                <div class="trip-price">${booking.total_price} ₽</div>
                ${type === 'upcoming' && booking.status === 'confirmed' ? 
                    `<button class="btn btn-danger btn-sm cancel-booking" data-id="${booking.id}">Отменить</button>` : ''}
            </div>
        </div>
    `).join('');
    
    // Обработчики для кнопок отмены
    container.querySelectorAll('.cancel-booking').forEach(btn => {
        btn.addEventListener('click', function() {
            const bookingId = parseInt(this.dataset.id);
            cancelBooking(bookingId);
        });
    });
}

function getStatusText(status) {
    const statuses = {
        'confirmed': 'Подтверждено',
        'cancelled': 'Отменено',
        'completed': 'Завершено'
    };
    return statuses[status] || status;
}

// Отмена бронирования
async function cancelBooking(bookingId) {
    if (!confirm('Вы уверены, что хотите отменить это бронирование?')) return;
    
    try {
        const response = await fetch(`${API_BASE}/bookings/${bookingId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (result.success) {
            showNotification('Бронирование отменено', 'success');
            await loadUserBookings();
            await loadUserSpending();
        } else {
            throw new Error(result.message || 'Ошибка отмены бронирования');
        }
        
    } catch (error) {
        console.error('Ошибка отмены бронирования:', error);
        showNotification('Ошибка отмены бронирования', 'error');
    }
}

// Управление платежными картами
async function loadPaymentCards() {
    try {
        const response = await fetch(`${API_BASE}/payment-cards/user`);
        const cards = await response.json();
        
        const container = document.getElementById('payment-methods');
        if (container) {
            if (cards.length === 0) {
                container.innerHTML = '<div class="no-data">Нет добавленных карт</div>';
                return;
            }
            
            container.innerHTML = cards.map(card => `
                <div class="payment-card">
                    <div class="card-info">
                        <i class="fab fa-cc-${getCardType(card.card_number)}"></i>
                        <span>•••• •••• •••• ${card.card_number}</span>
                        <small>Держатель: ${card.card_holder}</small>
                        <small>Срок: ${card.expiry_date}</small>
                    </div>
                    <button class="btn btn-outline remove-card" data-id="${card.id}">Удалить</button>
                </div>
            `).join('');
            
            // Обработчики для удаления карт
            container.querySelectorAll('.remove-card').forEach(btn => {
                btn.addEventListener('click', function() {
                    const cardId = parseInt(this.dataset.id);
                    deletePaymentCard(cardId);
                });
            });
        }
        
    } catch (error) {
        console.error('Ошибка загрузки карт:', error);
    }
}

function getCardType(lastDigits) {
    // Простая логика определения типа карты по последним цифрам
    return 'visa'; // В реальном приложении здесь была бы сложная логика
}

// Добавление платежной карты
function showAddCardModal() {
    const modal = document.getElementById('add-card-modal') || createAddCardModal();
    modal.style.display = 'flex';
}

function createAddCardModal() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'add-card-modal';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close-modal">&times;</span>
            <h2>Добавить банковскую карту</h2>
            <form id="add-card-form">
                <div class="form-group">
                    <label>Номер карты</label>
                    <input type="text" id="card-number" class="form-control" placeholder="1234 5678 9012 3456" maxlength="19" required>
                </div>
                <div class="form-group">
                    <label>Держатель карты</label>
                    <input type="text" id="card-holder" class="form-control" placeholder="IVAN IVANOV" required>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Срок действия</label>
                        <input type="text" id="card-expiry" class="form-control" placeholder="MM/YY" maxlength="5" required>
                    </div>
                    <div class="form-group">
                        <label>CVV</label>
                        <input type="text" id="card-cvv" class="form-control" placeholder="123" maxlength="3" required>
                    </div>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-outline" id="cancel-add-card">Отмена</button>
                    <button type="submit" class="btn btn-primary">Добавить карту</button>
                </div>
            </form>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Обработчики событий
    modal.querySelector('.close-modal').addEventListener('click', () => modal.style.display = 'none');
    modal.querySelector('#cancel-add-card').addEventListener('click', () => modal.style.display = 'none');
    
    document.getElementById('add-card-form').addEventListener('submit', function(e) {
        e.preventDefault();
        addPaymentCard();
    });
    
    // Маска для номера карты
    const cardNumberInput = document.getElementById('card-number');
    if (cardNumberInput) {
        cardNumberInput.addEventListener('input', function(e) {
            let value = e.target.value.replace(/\D/g, '');
            value = value.replace(/(.{4})/g, '$1 ').trim();
            e.target.value = value.substring(0, 19);
        });
    }
    
    // Маска для срока действия
    const cardExpiryInput = document.getElementById('card-expiry');
    if (cardExpiryInput) {
        cardExpiryInput.addEventListener('input', function(e) {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length >= 2) {
                value = value.substring(0, 2) + '/' + value.substring(2, 4);
            }
            e.target.value = value.substring(0, 5);
        });
    }
    
    return modal;
}

async function addPaymentCard() {
    const cardNumber = document.getElementById('card-number').value.replace(/\s/g, '');
    const cardHolder = document.getElementById('card-holder').value;
    const expiryDate = document.getElementById('card-expiry').value;
    const cvv = document.getElementById('card-cvv').value;
    
    if (!cardNumber || !cardHolder || !expiryDate || !cvv) {
        showNotification('Заполните все поля', 'error');
        return;
    }
    
    if (cardNumber.length !== 16) {
        showNotification('Некорректный номер карты', 'error');
        return;
    }
    
    // Проверка срока действия
    const [month, year] = expiryDate.split('/');
    const currentYear = new Date().getFullYear() % 100;
    const currentMonth = new Date().getMonth() + 1;
    
    if (parseInt(year) < currentYear || (parseInt(year) === currentYear && parseInt(month) < currentMonth)) {
        showNotification('Срок действия карты истек', 'error');
        return;
    }
    
    try {
        const cardData = {
            card_number: cardNumber,
            card_holder: cardHolder.toUpperCase(),
            expiry_date: expiryDate,
            is_default: true
        };
        
        console.log('Добавление карты:', cardData);
        
        const response = await fetch(`${API_BASE}/payment-cards`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(cardData)
        });
        
        const result = await response.json();
        
        if (result.success) {
            document.getElementById('add-card-modal').style.display = 'none';
            document.getElementById('add-card-form').reset();
            await loadPaymentCards();
            showNotification('Карта успешно добавлена', 'success');
        } else {
            throw new Error(result.message || 'Ошибка добавления карты');
        }
        
    } catch (error) {
        console.error('Ошибка добавления карты:', error);
        showNotification('Ошибка добавления карты', 'error');
    }
}

async function deletePaymentCard(cardId) {
    if (!confirm('Вы уверены, что хотите удалить эту карту?')) return;
    
    try {
        const response = await fetch(`${API_BASE}/payment-cards/${cardId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (result.success) {
            await loadPaymentCards();
            showNotification('Карта удалена', 'success');
        } else {
            throw new Error(result.message || 'Ошибка удаления карты');
        }
        
    } catch (error) {
        console.error('Ошибка удаления карты:', error);
        showNotification('Ошибка удаления карты', 'error');
    }
}

// Статистика трат
async function loadUserSpending() {
    try {
        const response = await fetch(`${API_BASE}/stats/user-spending`);
        const stats = await response.json();
        
        const spendingContainer = document.getElementById('user-spending');
        if (spendingContainer) {
            spendingContainer.innerHTML = `
                <div class="stats-card">
                    <h4>💰 Общие траты на поездки</h4>
                    <div class="stat-number">${stats.total_spent || 0} ₽</div>
                    <div class="stat-label">За все время</div>
                </div>
                <div class="stats-card">
                    <h4>🚌 Количество поездок</h4>
                    <div class="stat-number">${stats.trips_count || 0}</div>
                    <div class="stat-label">Забронировано</div>
                </div>
            `;
        }
        
    } catch (error) {
        console.error('Ошибка загрузки статистики:', error);
    }
}

// Обновление loadAccountData
async function loadAccountData() {
    if (!currentUser) return;
    
    const accountUsername = document.getElementById('account-username');
    const accountEmail = document.getElementById('account-email');
    const profileName = document.getElementById('profile-name');
    
    if (accountUsername) accountUsername.textContent = currentUser.name;
    if (accountEmail) accountEmail.textContent = currentUser.email;
    if (profileName) profileName.value = currentUser.name;
    
    // Загружаем поездки пользователя
    await loadUserBookings();
    await loadPaymentCards();
    await loadUserSpending();
}

// Обновление вкладки оплаты в личном кабинете
function updatePaymentTab() {
    const paymentTab = document.getElementById('payment-tab');
    if (paymentTab) {
        paymentTab.innerHTML = `
            <h4>💳 Мои карты</h4>
            <div class="payment-methods" id="payment-methods">
                <div class="loading">Загрузка карт...</div>
            </div>
            <button class="btn btn-primary" id="add-card-btn">
                <i class="fas fa-plus"></i> Добавить карту
            </button>
            
            <div class="spending-stats" style="margin-top: 30px; padding-top: 20px; border-top: 1px solid var(--border-color);">
                <h4>💰 Статистика трат</h4>
                <div id="user-spending" class="spending-container"></div>
            </div>
        `;
        
        document.getElementById('add-card-btn').addEventListener('click', showAddCardModal);
    }
}

// Загрузка данных
async function loadRoutesFromServer() {
    try {
        const response = await fetch(`${API_BASE}/routes`);
        const routes = await response.json();
        localStorage.setItem('routes', JSON.stringify(routes));
        renderRoutes(routes);
    } catch (error) {
        console.error('Ошибка загрузки маршрутов:', error);
        // Используем локальные данные как запасной вариант
        const localRoutes = getDefaultRoutes();
        localStorage.setItem('routes', JSON.stringify(localRoutes));
        renderRoutes(localRoutes);
    }
}

async function loadBlogPostsFromServer() {
    try {
        const response = await fetch(`${API_BASE}/blog/posts`);
        const posts = await response.json();
        localStorage.setItem('blogPosts', JSON.stringify(posts));
        renderBlogPosts(posts);
    } catch (error) {
        console.error('Ошибка загрузки статей:', error);
        // Используем локальные данные как запасной вариант
        const localPosts = getDefaultBlogPosts();
        localStorage.setItem('blogPosts', JSON.stringify(localPosts));
        renderBlogPosts(localPosts);
    }
}

// Рендеринг данных
function renderRoutes(routes) {
    const routesList = document.getElementById('routes-list');
    if (!routesList) return;
    
    routesList.innerHTML = routes.map(route => `
        <div class="route-card">
            <div class="route-image" style="background-image: url('${route.image_url || route.image}')"></div>
            <div class="route-details">
                <div class="route-header">
                    <h3 class="route-title">${route.departure} → ${route.arrival}</h3>
                    <div class="route-price">${route.price} ₽</div>
                </div>
                <div class="route-info">
                    <div class="route-info-item">
                        <i class="far fa-clock"></i> ${route.duration}
                    </div>
                    <div class="route-info-item">
                        <i class="fas fa-bus"></i> ${route.bus_type || route.busType}
                    </div>
                </div>
                <div class="route-footer">
                    <div class="route-info-item">
                        <i class="fas fa-chair"></i> ${route.seats} мест
                    </div>
                    <button class="btn btn-primary book-btn" data-id="${route.id}">Купить билет</button>
                </div>
            </div>
        </div>
    `).join('');
    
    // Обновляем обработчики для новых кнопок
    document.querySelectorAll('.book-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const routeId = parseInt(this.dataset.id);
            const routes = JSON.parse(localStorage.getItem('routes') || '[]');
            selectedRoute = routes.find(r => r.id === routeId);

            if (selectedRoute) {
                const bookingModal = document.getElementById('booking-modal');
                if (bookingModal) {
                    document.getElementById('booking-route').textContent = 
                        `${selectedRoute.departure} → ${selectedRoute.arrival}`;
                    document.getElementById('booking-time').textContent = 
                        `${formatDate(selectedRoute.route_date || selectedRoute.date)}, ${selectedRoute.departure_time || selectedRoute.departureTime}`;
                    document.getElementById('booking-price').textContent = 
                        `${selectedRoute.price} ₽`;
                    
                    renderSeats();
                    bookingModal.style.display = 'flex';
                }
            }
        });
    });
}

function renderBlogPosts(posts) {
    const blogGrid = document.querySelector('.blog-grid');
    if (!blogGrid) return;
    
    blogGrid.innerHTML = posts.map(post => `
        <div class="blog-card">
            <div class="blog-image" style="background-image: url('${post.image_url || post.image}')"></div>
            <div class="blog-content">
                <div class="blog-date">${formatDate(post.post_date || post.date)}</div>
                <h3>${post.title}</h3>
                <p class="blog-excerpt">${post.excerpt}</p>
                <div class="blog-footer">
                    <a href="#" class="btn btn-primary read-more" data-id="${post.id}">Читать далее</a>
                </div>
            </div>
        </div>
    `).join('');
    
    // Обработчики для кнопок "Читать далее"
    document.querySelectorAll('.read-more').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            const postId = parseInt(this.dataset.id);
            showFullBlogPost(postId);
        });
    });
}

function renderSeats() {
    const seatsContainer = document.getElementById('seats-container');
    if (!seatsContainer || !selectedRoute) return;
    
    seatsContainer.innerHTML = '';
    
    for (let i = 1; i <= selectedRoute.seats; i++) {
        const seat = document.createElement('div');
        seat.className = 'seat';
        seat.textContent = i;
        
        if (occupiedSeats.has(i)) {
            seat.classList.add('occupied');
        } else {
            seat.classList.add('available');
            seat.addEventListener('click', function() {
                const seats = document.querySelectorAll('.seat');
                seats.forEach(s => s.classList.remove('selected'));
                
                this.classList.add('selected');
                selectedSeat = this.textContent;
            });
        }
        
        seatsContainer.appendChild(seat);
    }
}

function showFullBlogPost(postId) {
    const posts = JSON.parse(localStorage.getItem('blogPosts') || '[]');
    const post = posts.find(p => p.id === postId);
    
    if (post) {
        const newsModal = document.getElementById('news-modal') || createNewsModal();
        document.getElementById('news-modal-title').textContent = post.title;
        document.getElementById('news-modal-content').innerHTML = `
            <div class="news-image">
                <img src="${post.image_url || post.image}" alt="${post.title}" style="width: 100%; max-height: 300px; object-fit: cover;">
            </div>
            <div class="news-text">
                <p>${post.content}</p>
            </div>
        `;
        document.getElementById('news-modal-date').textContent = formatDate(post.post_date || post.date);
        document.getElementById('news-modal-category').textContent = post.category;
        
        newsModal.style.display = 'flex';
    }
}

function createNewsModal() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'news-modal';
    modal.innerHTML = `
        <div class="modal-content news-modal-content">
            <span class="close-modal">&times;</span>
            <div class="news-modal-header">
                <div class="news-meta">
                    <span id="news-modal-date" class="news-date"></span>
                    <span id="news-modal-category" class="news-category"></span>
                </div>
            </div>
            <div class="news-modal-body">
                <h2 id="news-modal-title"></h2>
                <div id="news-modal-content" class="news-content"></div>
            </div>
            <div class="news-modal-footer">
                <button class="btn btn-primary" id="share-news">
                    <i class="fas fa-share-alt"></i> Поделиться
                </button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    document.querySelector('#news-modal .close-modal').addEventListener('click', function() {
        modal.style.display = 'none';
    });
    
    return modal;
}

function formatDate(dateString) {
    if (!dateString) return '';
    const options = { day: 'numeric', month: 'long', year: 'numeric' };
    return new Date(dateString).toLocaleDateString('ru-RU', options);
}

async function logout() {
    try {
        await fetch(`${API_BASE}/logout`);
    } catch (error) {
        console.error('Ошибка выхода:', error);
    } finally {
        localStorage.removeItem('isAuthenticated');
        localStorage.removeItem('isAdmin');
        localStorage.removeItem('userData');
        isAuthenticated = false;
        isAdmin = false;
        currentUser = {};
        updateAuthUI();
        
        // Безопасное скрытие модальных окон
        const accountModal = document.getElementById('account-modal');
        const adminModal = document.getElementById('admin-modal');
        if (accountModal) accountModal.style.display = 'none';
        if (adminModal) adminModal.style.display = 'none';
        
        showNotification('Вы успешно вышли из системы', 'success');
    }
}

// Данные по умолчанию
function getDefaultRoutes() {
    return [
        {
            id: 1,
            departure: 'Москва',
            arrival: 'Казань',
            departureTime: '08:00',
            arrivalTime: '14:00',
            duration: '6 часов',
            price: 700,
            busType: 'Комфорт',
            seats: 40,
            image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?ixlib=rb-1.2.1&auto=format&fit=crop&w=1350&q=80',
            date: '2025-06-15'
        },
        {
            id: 2,
            departure: 'Москва',
            arrival: 'Новосибирск',
            departureTime: '10:30',
            arrivalTime: '16:30',
            duration: '6 часов',
            price: 550,
            busType: 'Стандарт',
            seats: 50,
            image: 'img/132.jpg',
            date: '2025-06-16'
        }
    ];
}

function getDefaultBlogPosts() {
    return [
        {
            id: 1,
            title: 'Как подготовиться к длительной поездке на автобусе',
            excerpt: 'Полезные советы для комфортного путешествия на дальние расстояния.',
            content: 'Полное содержание статьи о подготовке к поездке...',
            image: 'img/12.jpg',
            date: '2025-06-15',
            category: 'Советы'
        },
        {
            id: 2,
            title: 'Топ 5 самых живописных маршрутов этого лета',
            excerpt: 'Подборка самых красивых дорог, которые стоит проехать на автобусе.',
            content: 'Полное содержание статьи о живописных маршрутах...',
            image: 'img/123.jpg',
            date: '2025-06-10',
            category: 'Маршруты'
        }
    ];
}

// Функция для отладки - проверяет состояние аутентификации
function debugAuthState() {
    console.log('=== DEBUG AUTH STATE ===');
    console.log('isAuthenticated:', isAuthenticated);
    console.log('isAdmin:', isAdmin);
    console.log('currentUser:', currentUser);
    console.log('Admin button exists:', !!document.getElementById('admin-btn'));
    console.log('Admin button visible:', document.getElementById('admin-btn')?.style.display !== 'none');
    console.log('=======================');
}

// АДМИН-ПАНЕЛЬ - ПОЛНАЯ ВЕРСИЯ
function showAdminPanel() {
    const adminModal = document.getElementById('admin-modal') || createAdminModal();
    adminModal.style.display = 'flex';
    loadAdminData();
}

function createAdminModal() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'admin-modal';
    modal.style.display = 'none';
    modal.innerHTML = `
        <div class="modal-content admin-modal-content">
            <span class="close-modal" id="close-admin-modal">&times;</span>
            <h2><i class="fas fa-cog"></i> Административная панель</h2>
            
            <div class="admin-tabs">
                <button class="admin-tab active" data-tab="stats">📊 Статистика</button>
                <button class="admin-tab" data-tab="users">👥 Пользователи</button>
                <button class="admin-tab" data-tab="bookings">🎫 Бронирования</button>
                <button class="admin-tab" data-tab="routes">🚌 Маршруты</button>
                <button class="admin-tab" data-tab="blog">📰 Блог</button>
            </div>
            
            <div class="admin-tab-content active" id="stats-tab">
                <div class="admin-header">
                    <h3>Общая статистика</h3>
                    <button class="btn btn-outline" id="refresh-stats">🔄 Обновить</button>
                </div>
                <div class="stats-grid" id="admin-stats-grid">
                    <div class="loading">Загрузка статистики...</div>
                </div>
            </div>
            
            <div class="admin-tab-content" id="users-tab">
                <div class="admin-header">
                    <h3>Управление пользователями</h3>
                    <div>
                        <button class="btn btn-outline" id="refresh-users">🔄 Обновить</button>
                        <button class="btn btn-primary" id="add-user">➕ Добавить пользователя</button>
                    </div>
                </div>
                <div class="users-list" id="admin-users-list">
                    <div class="loading">Загрузка пользователей...</div>
                </div>
            </div>
            
            <div class="admin-tab-content" id="bookings-tab">
                <div class="admin-header">
                    <h3>Все бронирования</h3>
                    <button class="btn btn-outline" id="refresh-bookings">🔄 Обновить</button>
                </div>
                <div class="bookings-admin-list" id="admin-bookings-list">
                    <div class="loading">Загрузка бронирований...</div>
                </div>
            </div>
            
            <div class="admin-tab-content" id="routes-tab">
                <div class="admin-header">
                    <h3>Управление маршрутами</h3>
                    <button class="btn btn-primary" id="add-route">➕ Новый маршрут</button>
                </div>
                <div class="routes-admin-list" id="admin-routes-list">
                    <div class="loading">Загрузка маршрутов...</div>
                </div>
            </div>
            
            <div class="admin-tab-content" id="blog-tab">
                <div class="admin-header">
                    <h3>Управление статьями блога</h3>
                    <button class="btn btn-primary" id="add-blog-post">➕ Новая статья</button>
                </div>
                <div class="blog-posts-list" id="admin-blog-list">
                    <div class="loading">Загрузка статей...</div>
                </div>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Обработчики событий для админ-панели
    document.getElementById('close-admin-modal').addEventListener('click', function() {
        modal.style.display = 'none';
    });
    
    // Переключение вкладок
    document.querySelectorAll('.admin-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.admin-tab-content').forEach(c => c.classList.remove('active'));
            
            this.classList.add('active');
            document.getElementById(`${this.dataset.tab}-tab`).classList.add('active');
            
            // Загружаем данные для активной вкладки
            if (this.dataset.tab === 'stats') loadAdminStats();
            if (this.dataset.tab === 'users') loadAdminUsers();
            if (this.dataset.tab === 'bookings') loadAdminBookings();
            if (this.dataset.tab === 'routes') loadAdminRoutes();
            if (this.dataset.tab === 'blog') loadAdminBlog();
        });
    });
    
    // Кнопки обновления
    document.getElementById('refresh-stats')?.addEventListener('click', loadAdminStats);
    document.getElementById('refresh-users')?.addEventListener('click', loadAdminUsers);
    document.getElementById('refresh-bookings')?.addEventListener('click', loadAdminBookings);
    
    // Кнопки добавления
    document.getElementById('add-user')?.addEventListener('click', () => showUserEditor());
    document.getElementById('add-route')?.addEventListener('click', () => showRouteEditor());
    document.getElementById('add-blog-post')?.addEventListener('click', () => showBlogEditor());
    
    return modal;
}

// Загрузка данных для админ-панели
async function loadAdminData() {
    await loadAdminStats();
    await loadAdminUsers();
    await loadAdminBookings();
    await loadAdminRoutes();
    await loadAdminBlog();
}

async function loadAdminStats() {
    try {
        const statsGrid = document.getElementById('admin-stats-grid');
        if (!statsGrid) return;
        
        // Загружаем данные из API
        const [usersResponse, routesResponse, blogResponse] = await Promise.all([
            fetch(`${API_BASE}/users`),
            fetch(`${API_BASE}/routes`),
            fetch(`${API_BASE}/blog/posts`)
        ]);
        
        const users = await usersResponse.json();
        const routes = await routesResponse.json();
        const blogPosts = await blogResponse.json();
        
        // Загружаем бронирования для расчета дохода
        const bookingsResponse = await fetch(`${API_BASE}/bookings/admin`).catch(() => null);
        const bookings = bookingsResponse ? await bookingsResponse.json() : [];
        const totalRevenue = bookings.reduce((sum, booking) => sum + (booking.total_price || 0), 0);
        
        statsGrid.innerHTML = `
            <div class="stat-card">
                <div class="stat-icon">👥</div>
                <div class="stat-info">
                    <div class="stat-number">${users.length}</div>
                    <div class="stat-label">Пользователей</div>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">🎫</div>
                <div class="stat-info">
                    <div class="stat-number">${bookings.length}</div>
                    <div class="stat-label">Бронирований</div>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">🚌</div>
                <div class="stat-info">
                    <div class="stat-number">${routes.length}</div>
                    <div class="stat-label">Маршрутов</div>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">📰</div>
                <div class="stat-info">
                    <div class="stat-number">${blogPosts.length}</div>
                    <div class="stat-label">Статей</div>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">💰</div>
                <div class="stat-info">
                    <div class="stat-number">${totalRevenue} ₽</div>
                    <div class="stat-label">Общий доход</div>
                </div>
            </div>
        `;
        
    } catch (error) {
        console.error('Ошибка загрузки статистики:', error);
        document.getElementById('admin-stats-grid').innerHTML = '<div class="error">Ошибка загрузки статистики</div>';
    }
}

async function loadAdminUsers() {
    try {
        const usersList = document.getElementById('admin-users-list');
        if (!usersList) return;
        
        const response = await fetch(`${API_BASE}/users`);
        const users = await response.json();
        
        usersList.innerHTML = users.map(user => `
            <div class="user-card ${user.role === 'admin' ? 'admin-user' : ''}">
                <div class="user-avatar">
                    <i class="fas fa-user"></i>
                </div>
                <div class="user-info">
                    <h4>${user.name} ${user.role === 'admin' ? '<span class="badge admin-badge">ADMIN</span>' : ''}</h4>
                    <p class="user-email">📧 ${user.email}</p>
                    <p class="user-phone">📞 ${user.phone || 'Не указан'}</p>
                    <small class="user-meta">ID: ${user.id} • Зарегистрирован: ${formatDate(user.created_at)}</small>
                </div>
                <div class="user-actions">
                    ${user.email !== currentUser.email ? `
                        <button class="btn btn-outline edit-user" data-id="${user.id}">✏️ Редактировать</button>
                        <button class="btn btn-danger delete-user" data-id="${user.id}">🗑️ Удалить</button>
                    ` : '<span class="current-user">👤 Это вы</span>'}
                </div>
            </div>
        `).join('');
        
        // Обработчики для кнопок
        document.querySelectorAll('.delete-user').forEach(btn => {
            btn.addEventListener('click', function() {
                const userId = parseInt(this.dataset.id);
                deleteUser(userId);
            });
        });
        
        document.querySelectorAll('.edit-user').forEach(btn => {
            btn.addEventListener('click', function() {
                const userId = parseInt(this.dataset.id);
                showUserEditor(userId);
            });
        });
        
    } catch (error) {
        console.error('Ошибка загрузки пользователей:', error);
        document.getElementById('admin-users-list').innerHTML = '<div class="error">Ошибка загрузки пользователей</div>';
    }
}

async function loadAdminBookings() {
    try {
        const bookingsList = document.getElementById('admin-bookings-list');
        if (!bookingsList) return;
        
        const response = await fetch(`${API_BASE}/bookings/admin`);
        const bookings = await response.json();
        
        if (bookings.length === 0) {
            bookingsList.innerHTML = '<div class="no-data">Бронирования не найдены</div>';
            return;
        }
        
        bookingsList.innerHTML = bookings.map(booking => `
            <div class="trip-card ${booking.status === 'cancelled' ? 'cancelled' : ''}">
                <div class="trip-info">
                    <h4>${booking.route_info?.departure} → ${booking.route_info?.arrival}</h4>
                    <p>📅 ${formatDate(booking.route_info?.route_date)} • 🕐 ${booking.route_info?.departure_time}</p>
                    <p>💺 Место ${booking.seat_number} • 👤 ${booking.passenger_name}</p>
                    <p>📞 ${booking.passenger_phone} • 📧 ${booking.passenger_email}</p>
                    <p class="trip-status ${booking.status}">${getStatusText(booking.status)}</p>
                </div>
                <div class="trip-actions">
                    <div class="trip-price">${booking.total_price} ₽</div>
                    <small>ID: ${booking.id} • User: ${booking.user_id}</small>
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Ошибка загрузки бронирований:', error);
        document.getElementById('admin-bookings-list').innerHTML = '<div class="error">Ошибка загрузки бронирований</div>';
    }
}

async function loadAdminRoutes() {
    try {
        const routesList = document.getElementById('admin-routes-list');
        if (!routesList) return;
        
        const routes = JSON.parse(localStorage.getItem('routes') || '[]');
        
        if (routes.length === 0) {
            routesList.innerHTML = '<div class="no-data">Маршруты не найдены</div>';
            return;
        }
        
        routesList.innerHTML = routes.map(route => `
            <div class="route-admin-card">
                <div class="route-admin-preview">
                    <img src="${route.image_url || route.image}" alt="${route.departure} - ${route.arrival}"
                         onerror="this.src='https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?ixlib=rb-1.2.1&auto=format&fit=crop&w=1350&q=80'">
                    <div class="route-admin-info">
                        <h4>${route.departure} → ${route.arrival}</h4>
                        <p class="route-time">🕐 ${route.departure_time || route.departureTime} - ${route.arrival_time || route.arrivalTime}</p>
                        <p class="route-details">⏱️ ${route.duration} • 🚌 ${route.bus_type || route.busType} • 💺 ${route.seats} мест</p>
                        <p class="route-price">💰 ${route.price} ₽</p>
                        <small class="route-date">📅 ${formatDate(route.route_date || route.date)}</small>
                    </div>
                </div>
                <div class="route-admin-actions">
                    <button class="btn btn-outline edit-route" data-id="${route.id}">✏️ Редактировать</button>
                    <button class="btn btn-danger delete-route" data-id="${route.id}">🗑️ Удалить</button>
                </div>
            </div>
        `).join('');
        
        // Обработчики для кнопок
        document.querySelectorAll('.edit-route').forEach(btn => {
            btn.addEventListener('click', function() {
                const routeId = parseInt(this.dataset.id);
                showRouteEditor(routeId);
            });
        });
        
        document.querySelectorAll('.delete-route').forEach(btn => {
            btn.addEventListener('click', function() {
                const routeId = parseInt(this.dataset.id);
                deleteRoute(routeId);
            });
        });
        
    } catch (error) {
        console.error('Ошибка загрузки маршрутов:', error);
        document.getElementById('admin-routes-list').innerHTML = '<div class="error">Ошибка загрузки маршрутов</div>';
    }
}

async function loadAdminBlog() {
    try {
        const blogList = document.getElementById('admin-blog-list');
        if (!blogList) return;
        
        const posts = JSON.parse(localStorage.getItem('blogPosts') || '[]');
        
        if (posts.length === 0) {
            blogList.innerHTML = '<div class="no-data">Статьи не найдены</div>';
            return;
        }
        
        blogList.innerHTML = posts.map(post => `
            <div class="blog-post-card">
                <div class="post-preview">
                    <img src="${post.image_url || post.image}" alt="${post.title}" 
                         onerror="this.src='https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?ixlib=rb-1.2.1&auto=format&fit=crop&w=1350&q=80'">
                    <div class="post-info">
                        <h4>${post.title}</h4>
                        <p class="post-excerpt">${post.excerpt}</p>
                        <div class="post-meta">
                            <span class="post-date">📅 ${formatDate(post.post_date || post.date)}</span>
                            <span class="post-category">🏷️ ${post.category}</span>
                        </div>
                    </div>
                </div>
                <div class="post-actions">
                    <button class="btn btn-outline edit-post" data-id="${post.id}">✏️ Редактировать</button>
                    <button class="btn btn-danger delete-post" data-id="${post.id}">🗑️ Удалить</button>
                </div>
            </div>
        `).join('');
        
        // Обработчики для кнопок
        document.querySelectorAll('.edit-post').forEach(btn => {
            btn.addEventListener('click', function() {
                const postId = parseInt(this.dataset.id);
                showBlogEditor(postId);
            });
        });
        
        document.querySelectorAll('.delete-post').forEach(btn => {
            btn.addEventListener('click', function() {
                const postId = parseInt(this.dataset.id);
                deleteBlogPost(postId);
            });
        });
        
    } catch (error) {
        console.error('Ошибка загрузки статей:', error);
        document.getElementById('admin-blog-list').innerHTML = '<div class="error">Ошибка загрузки статей</div>';
    }
}

// Функции редактирования
function showUserEditor(userId = null) {
    const modal = document.getElementById('user-editor-modal') || createUserEditorModal();
    
    if (userId) {
        // Режим редактирования
        fetch(`${API_BASE}/users`)
            .then(response => response.json())
            .then(users => {
                const user = users.find(u => u.id === userId);
                if (user) {
                    document.getElementById('user-editor-title').textContent = 'Редактировать пользователя';
                    document.getElementById('user-id').value = user.id;
                    document.getElementById('user-name').value = user.name;
                    document.getElementById('user-email').value = user.email;
                    document.getElementById('user-phone').value = user.phone || '';
                    document.getElementById('user-role').value = user.role;
                    document.getElementById('user-password').value = '';
                    document.getElementById('user-password').placeholder = 'Оставьте пустым, чтобы не менять';
                }
            });
    } else {
        // Режим создания
        document.getElementById('user-editor-title').textContent = 'Добавить пользователя';
        document.getElementById('user-id').value = '';
        document.getElementById('user-name').value = '';
        document.getElementById('user-email').value = '';
        document.getElementById('user-phone').value = '';
        document.getElementById('user-role').value = 'user';
        document.getElementById('user-password').value = '';
        document.getElementById('user-password').placeholder = 'Введите пароль';
    }
    
    modal.style.display = 'flex';
}

function createUserEditorModal() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'user-editor-modal';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close-modal">&times;</span>
            <h2 id="user-editor-title">Добавить пользователя</h2>
            <form id="user-editor-form">
                <input type="hidden" id="user-id">
                <div class="form-group">
                    <label>Имя</label>
                    <input type="text" id="user-name" class="form-control" required>
                </div>
                <div class="form-group">
                    <label>Email</label>
                    <input type="email" id="user-email" class="form-control" required>
                </div>
                <div class="form-group">
                    <label>Телефон</label>
                    <input type="tel" id="user-phone" class="form-control">
                </div>
                <div class="form-group">
                    <label>Роль</label>
                    <select id="user-role" class="form-control" required>
                        <option value="user">Пользователь</option>
                        <option value="admin">Администратор</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Пароль</label>
                    <input type="password" id="user-password" class="form-control">
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-outline" id="cancel-user">Отмена</button>
                    <button type="submit" class="btn btn-primary">Сохранить</button>
                </div>
            </form>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Обработчики событий
    modal.querySelector('.close-modal').addEventListener('click', () => modal.style.display = 'none');
    modal.querySelector('#cancel-user').addEventListener('click', () => modal.style.display = 'none');
    
    document.getElementById('user-editor-form').addEventListener('submit', function(e) {
        e.preventDefault();
        saveUser();
    });
    
    return modal;
}

async function saveUser() {
    const userId = document.getElementById('user-id').value;
    const name = document.getElementById('user-name').value;
    const email = document.getElementById('user-email').value;
    const phone = document.getElementById('user-phone').value;
    const role = document.getElementById('user-role').value;
    const password = document.getElementById('user-password').value;
    
    if (!name || !email || !role) {
        showNotification('Заполните обязательные поля', 'error');
        return;
    }
    
    try {
        const userData = {
            name: name,
            email: email,
            phone: phone,
            role: role
        };
        
        if (password) {
            userData.password = password;
        }
        
        let response;
        if (userId) {
            // Обновление пользователя
            response = await fetch(`${API_BASE}/users/${userId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(userData)
            });
        } else {
            // Создание пользователя
            if (!password) {
                showNotification('Для нового пользователя требуется пароль', 'error');
                return;
            }
            response = await fetch(`${API_BASE}/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(userData)
            });
        }
        
        const result = await response.json();
        
        if (result.success) {
            document.getElementById('user-editor-modal').style.display = 'none';
            document.getElementById('user-editor-form').reset();
            await loadAdminUsers();
            await loadAdminStats();
            showNotification(`Пользователь ${userId ? 'обновлен' : 'создан'}`, 'success');
        } else {
            throw new Error(result.message || 'Ошибка сохранения пользователя');
        }
        
    } catch (error) {
        console.error('Ошибка сохранения пользователя:', error);
        showNotification('Ошибка сохранения пользователя', 'error');
    }
}

function showRouteEditor(routeId = null) {
    const modal = document.getElementById('route-editor-modal') || createRouteEditorModal();
    
    if (routeId) {
        // Режим редактирования
        const routes = JSON.parse(localStorage.getItem('routes') || '[]');
        const route = routes.find(r => r.id === routeId);
        if (route) {
            document.getElementById('route-editor-title').textContent = 'Редактировать маршрут';
            document.getElementById('route-id').value = route.id;
            document.getElementById('route-departure').value = route.departure;
            document.getElementById('route-arrival').value = route.arrival;
            document.getElementById('route-departure-time').value = route.departure_time || route.departureTime;
            document.getElementById('route-arrival-time').value = route.arrival_time || route.arrivalTime;
            document.getElementById('route-duration').value = route.duration;
            document.getElementById('route-price').value = route.price;
            document.getElementById('route-bus-type').value = route.bus_type || route.busType;
            document.getElementById('route-seats').value = route.seats;
            document.getElementById('route-image-url').value = route.image_url || route.image;
            document.getElementById('route-date').value = route.route_date || route.date;
        }
    } else {
        // Режим создания
        document.getElementById('route-editor-title').textContent = 'Добавить маршрут';
        document.getElementById('route-id').value = '';
        document.getElementById('route-departure').value = '';
        document.getElementById('route-arrival').value = '';
        document.getElementById('route-departure-time').value = '';
        document.getElementById('route-arrival-time').value = '';
        document.getElementById('route-duration').value = '';
        document.getElementById('route-price').value = '';
        document.getElementById('route-bus-type').value = 'Комфорт';
        document.getElementById('route-seats').value = '40';
        document.getElementById('route-image-url').value = '';
        document.getElementById('route-date').value = '';
    }
    
    modal.style.display = 'flex';
}

function createRouteEditorModal() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'route-editor-modal';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close-modal">&times;</span>
            <h2 id="route-editor-title">Добавить маршрут</h2>
            <form id="route-editor-form">
                <input type="hidden" id="route-id">
                <div class="form-row">
                    <div class="form-group">
                        <label>Город отправления</label>
                        <input type="text" id="route-departure" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label>Город прибытия</label>
                        <input type="text" id="route-arrival" class="form-control" required>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Время отправления</label>
                        <input type="time" id="route-departure-time" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label>Время прибытия</label>
                        <input type="time" id="route-arrival-time" class="form-control" required>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Длительность</label>
                        <input type="text" id="route-duration" class="form-control" placeholder="6 часов" required>
                    </div>
                    <div class="form-group">
                        <label>Цена (₽)</label>
                        <input type="number" id="route-price" class="form-control" min="0" step="0.01" required>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Тип автобуса</label>
                        <select id="route-bus-type" class="form-control" required>
                            <option value="Стандарт">Стандарт</option>
                            <option value="Комфорт">Комфорт</option>
                            <option value="Премиум">Премиум</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Количество мест</label>
                        <input type="number" id="route-seats" class="form-control" min="1" required>
                    </div>
                </div>
                <div class="form-group">
                    <label>URL изображения</label>
                    <input type="url" id="route-image-url" class="form-control">
                </div>
                <div class="form-group">
                    <label>Дата маршрута</label>
                    <input type="date" id="route-date" class="form-control" required>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-outline" id="cancel-route">Отмена</button>
                    <button type="submit" class="btn btn-primary">Сохранить</button>
                </div>
            </form>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Обработчики событий
    modal.querySelector('.close-modal').addEventListener('click', () => modal.style.display = 'none');
    modal.querySelector('#cancel-route').addEventListener('click', () => modal.style.display = 'none');
    
    document.getElementById('route-editor-form').addEventListener('submit', function(e) {
        e.preventDefault();
        saveRoute();
    });
    
    return modal;
}

async function saveRoute() {
    const routeId = document.getElementById('route-id').value;
    const departure = document.getElementById('route-departure').value;
    const arrival = document.getElementById('route-arrival').value;
    const departureTime = document.getElementById('route-departure-time').value;
    const arrivalTime = document.getElementById('route-arrival-time').value;
    const duration = document.getElementById('route-duration').value;
    const price = document.getElementById('route-price').value;
    const busType = document.getElementById('route-bus-type').value;
    const seats = document.getElementById('route-seats').value;
    const imageUrl = document.getElementById('route-image-url').value;
    const routeDate = document.getElementById('route-date').value;
    
    if (!departure || !arrival || !departureTime || !arrivalTime || !duration || !price || !busType || !seats || !routeDate) {
        showNotification('Заполните все обязательные поля', 'error');
        return;
    }
    
    try {
        const routeData = {
            departure: departure,
            arrival: arrival,
            departure_time: departureTime,
            arrival_time: arrivalTime,
            duration: duration,
            price: parseFloat(price),
            bus_type: busType,
            seats: parseInt(seats),
            image_url: imageUrl,
            route_date: routeDate
        };
        
        let response;
        if (routeId) {
            // Обновление маршрута
            response = await fetch(`${API_BASE}/routes/${routeId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(routeData)
            });
        } else {
            // Создание маршрута
            response = await fetch(`${API_BASE}/routes`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(routeData)
            });
        }
        
        const result = await response.json();
        
        if (result.success) {
            document.getElementById('route-editor-modal').style.display = 'none';
            document.getElementById('route-editor-form').reset();
            await loadAdminRoutes();
            await loadAdminStats();
            await loadRoutesFromServer(); // Обновляем список маршрутов на главной
            showNotification(`Маршрут ${routeId ? 'обновлен' : 'создан'}`, 'success');
        } else {
            throw new Error(result.message || 'Ошибка сохранения маршрута');
        }
        
    } catch (error) {
        console.error('Ошибка сохранения маршрута:', error);
        showNotification('Ошибка сохранения маршрута', 'error');
    }
}

function showBlogEditor(postId = null) {
    const modal = document.getElementById('blog-editor-modal') || createBlogEditorModal();
    
    if (postId) {
        // Режим редактирования
        const posts = JSON.parse(localStorage.getItem('blogPosts') || '[]');
        const post = posts.find(p => p.id === postId);
        if (post) {
            document.getElementById('blog-editor-title').textContent = 'Редактировать статью';
            document.getElementById('blog-id').value = post.id;
            document.getElementById('blog-title').value = post.title;
            document.getElementById('blog-excerpt').value = post.excerpt;
            document.getElementById('blog-content').value = post.content;
            document.getElementById('blog-image-url').value = post.image_url || post.image;
            document.getElementById('blog-category').value = post.category;
            document.getElementById('blog-date').value = post.post_date || post.date;
        }
    } else {
        // Режим создания
        document.getElementById('blog-editor-title').textContent = 'Добавить статью';
        document.getElementById('blog-id').value = '';
        document.getElementById('blog-title').value = '';
        document.getElementById('blog-excerpt').value = '';
        document.getElementById('blog-content').value = '';
        document.getElementById('blog-image-url').value = '';
        document.getElementById('blog-category').value = 'Советы';
        document.getElementById('blog-date').value = new Date().toISOString().split('T')[0];
    }
    
    modal.style.display = 'flex';
}

function createBlogEditorModal() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'blog-editor-modal';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="close-modal">&times;</span>
            <h2 id="blog-editor-title">Добавить статью</h2>
            <form id="blog-editor-form">
                <input type="hidden" id="blog-id">
                <div class="form-group">
                    <label>Заголовок</label>
                    <input type="text" id="blog-title" class="form-control" required>
                </div>
                <div class="form-group">
                    <label>Краткое описание</label>
                    <textarea id="blog-excerpt" class="form-control" rows="3" required></textarea>
                </div>
                <div class="form-group">
                    <label>Содержание</label>
                    <textarea id="blog-content" class="form-control" rows="6" required></textarea>
                </div>
                <div class="form-group">
                    <label>URL изображения</label>
                    <input type="url" id="blog-image-url" class="form-control">
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Категория</label>
                        <select id="blog-category" class="form-control" required>
                            <option value="Советы">Советы</option>
                            <option value="Маршруты">Маршруты</option>
                            <option value="Новости">Новости</option>
                            <option value="Акции">Акции</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Дата публикации</label>
                        <input type="date" id="blog-date" class="form-control" required>
                    </div>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-outline" id="cancel-blog">Отмена</button>
                    <button type="submit" class="btn btn-primary">Сохранить</button>
                </div>
            </form>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Обработчики событий
    modal.querySelector('.close-modal').addEventListener('click', () => modal.style.display = 'none');
    modal.querySelector('#cancel-blog').addEventListener('click', () => modal.style.display = 'none');
    
    document.getElementById('blog-editor-form').addEventListener('submit', function(e) {
        e.preventDefault();
        saveBlogPost();
    });
    
    return modal;
}

async function saveBlogPost() {
    const postId = document.getElementById('blog-id').value;
    const title = document.getElementById('blog-title').value;
    const excerpt = document.getElementById('blog-excerpt').value;
    const content = document.getElementById('blog-content').value;
    const imageUrl = document.getElementById('blog-image-url').value;
    const category = document.getElementById('blog-category').value;
    const postDate = document.getElementById('blog-date').value;
    
    if (!title || !excerpt || !content || !category || !postDate) {
        showNotification('Заполните все обязательные поля', 'error');
        return;
    }
    
    try {
        const postData = {
            title: title,
            excerpt: excerpt,
            content: content,
            image_url: imageUrl,
            category: category,
            post_date: postDate
        };
        
        let response;
        if (postId) {
            // Обновление статьи
            response = await fetch(`${API_BASE}/blog/posts/${postId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(postData)
            });
        } else {
            // Создание статьи
            response = await fetch(`${API_BASE}/blog/posts`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(postData)
            });
        }
        
        const result = await response.json();
        
        if (result.success) {
            document.getElementById('blog-editor-modal').style.display = 'none';
            document.getElementById('blog-editor-form').reset();
            await loadAdminBlog();
            await loadAdminStats();
            await loadBlogPostsFromServer(); // Обновляем список статей на главной
            showNotification(`Статья ${postId ? 'обновлена' : 'создана'}`, 'success');
        } else {
            throw new Error(result.message || 'Ошибка сохранения статьи');
        }
        
    } catch (error) {
        console.error('Ошибка сохранения статьи:', error);
        showNotification('Ошибка сохранения статьи', 'error');
    }
}

async function deleteUser(userId) {
    if (!confirm('Вы уверены, что хотите удалить этого пользователя?')) return;
    
    try {
        const response = await fetch(`${API_BASE}/users/${userId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (result.success) {
            showNotification('Пользователь удален', 'success');
            await loadAdminUsers();
            await loadAdminStats();
        } else {
            throw new Error(result.message || 'Ошибка удаления пользователя');
        }
    } catch (error) {
        console.error('Ошибка удаления пользователя:', error);
        showNotification('Ошибка удаления пользователя', 'error');
    }
}

async function deleteRoute(routeId) {
    if (!confirm('Вы уверены, что хотите удалить этот маршрут?')) return;
    
    try {
        const response = await fetch(`${API_BASE}/routes/${routeId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (result.success) {
            showNotification('Маршрут удален', 'success');
            await loadAdminRoutes();
            await loadAdminStats();
        } else {
            throw new Error(result.message || 'Ошибка удаления маршрута');
        }
    } catch (error) {
        console.error('Ошибка удаления маршрута:', error);
        showNotification('Ошибка удаления маршрута', 'error');
    }
}

async function deleteBlogPost(postId) {
    if (!confirm('Вы уверены, что хотите удалить эту статью?')) return;
    
    try {
        const response = await fetch(`${API_BASE}/blog/posts/${postId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (result.success) {
            showNotification('Статья удалена', 'success');
            await loadAdminBlog();
            await loadAdminStats();
        } else {
            throw new Error(result.message || 'Ошибка удаления статьи');
        }
    } catch (error) {
        console.error('Ошибка удаления статьи:', error);
        showNotification('Ошибка удаления статьи', 'error');
    }
}

// Вспомогательная функция для уведомлений
function showNotification(message, type = 'info') {
    // Создаем уведомление
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: white;
        border: 1px solid #e0e0e0;
        border-radius: 8px;
        padding: 15px 20px;
        display: flex;
        align-items: center;
        gap: 12px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        max-width: 400px;
        animation: slideIn 0.3s ease;
    `;
    
    notification.innerHTML = `
        <span class="notification-icon">${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'}</span>
        <span class="notification-text">${message}</span>
        <button class="notification-close" style="background: none; border: none; font-size: 18px; cursor: pointer; color: #999; padding: 0; width: 20px; height: 20px;">&times;</button>
    `;
    
    document.body.appendChild(notification);
    
    // Автоматическое скрытие
    setTimeout(() => {
        if (notification.parentNode) {
            notification.remove();
        }
    }, 5000);
    
    // Закрытие по клику
    notification.querySelector('.notification-close').addEventListener('click', () => {
        if (notification.parentNode) {
            notification.remove();
        }
    });
}

// Добавляем стили для анимации уведомлений
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
`;
document.head.appendChild(style);

function initializeAvatarUpload() {
    const avatarUpload = document.getElementById('avatar-upload');
    const changeAvatarBtn = document.getElementById('change-avatar-btn');
    const userAvatar = document.getElementById('user-avatar');
    
    if (changeAvatarBtn && avatarUpload) {
        changeAvatarBtn.addEventListener('click', function() {
            avatarUpload.click();
        });
    }
    
    if (avatarUpload) {
        avatarUpload.addEventListener('change', handleAvatarUpload);
    }
    
    if (userAvatar) {
        userAvatar.addEventListener('click', function() {
            avatarUpload.click();
        });
    }
}

function handleAvatarUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    // Проверяем тип файла
    if (!file.type.match('image.*')) {
        showNotification('Пожалуйста, выберите изображение', 'error');
        return;
    }
    
    // Проверяем размер файла (максимум 5MB)
    if (file.size > 5 * 1024 * 1024) {
        showNotification('Размер изображения не должен превышать 5MB', 'error');
        return;
    }
    
    const reader = new FileReader();
    
    reader.onload = function(e) {
        const avatarImg = document.getElementById('account-avatar');
        if (avatarImg) {
            // Сохраняем аватар в localStorage
            localStorage.setItem('userAvatar', e.target.result);
            avatarImg.src = e.target.result;
            showNotification('Аватар успешно обновлен', 'success');
        }
    };
    
    reader.onerror = function() {
        showNotification('Ошибка при загрузке изображения', 'error');
    };
    
    reader.readAsDataURL(file);
}

function loadUserAvatar() {
    const savedAvatar = localStorage.getItem('userAvatar');
    const avatarImg = document.getElementById('account-avatar');
    
    if (savedAvatar && avatarImg) {
        avatarImg.src = savedAvatar;
    }
}

// Функции для работы с видео
function initializeVideoPlayer() {
    const videoPlayer = document.querySelector('.video-player');
    const playButton = document.getElementById('play-video');
    const qualitySelector = document.getElementById('quality-selector');
    
    if (playButton && videoPlayer) {
        playButton.addEventListener('click', function() {
            videoPlayer.play();
            playButton.style.display = 'none';
        });
    }
    
    if (qualitySelector) {
        qualitySelector.addEventListener('change', function() {
            // В реальном приложении здесь была бы логика смены качества видео
            showNotification(`Качество видео изменено на ${this.value}`, 'info');
        });
    }
    
    if (videoPlayer) {
        videoPlayer.addEventListener('click', function() {
            if (videoPlayer.paused) {
                videoPlayer.play();
                playButton.style.display = 'none';
            } else {
                videoPlayer.pause();
                playButton.style.display = 'block';
            }
        });
        
        videoPlayer.addEventListener('play', function() {
            playButton.style.display = 'none';
        });
        
        videoPlayer.addEventListener('pause', function() {
            playButton.style.display = 'block';
        });
    }
}

// Обновленная функция initializeApp
async function initializeApp() {
    updateAuthUI();
    
    if (isAuthenticated) {
        await loadAccountData();
        await loadUserBookings();
        await loadPaymentCards();
        await loadUserSpending();
        loadUserAvatar(); // Загружаем аватар
    }
    
    // Загружаем данные с сервера
    await loadRoutesFromServer();
    await loadBlogPostsFromServer();
    
    // Инициализация обработчиков событий
    initializeEventHandlers();
    initializeAvatarUpload(); // Инициализируем загрузку аватара
    initializeVideoPlayer(); // Инициализируем видеоплеер
    
    // Инициализация занятых мест
    for (let i = 0; i < 20; i++) {
        occupiedSeats.add(Math.floor(Math.random() * 40) + 1);
    }
    
    // Принудительная привязка обработчика для админ-кнопки
    setTimeout(() => {
        const adminBtn = document.getElementById('admin-btn');
        if (adminBtn) {
            console.log('Привязываем обработчик к админ-кнопке');
            adminBtn.onclick = showAdminPanel;
        }
    }, 1000);
    
    // Отладочная информация
    debugAuthState();
}

// Обновленная функция loadAccountData
async function loadAccountData() {
    if (!currentUser) return;
    
    const accountUsername = document.getElementById('account-username');
    const accountEmail = document.getElementById('account-email');
    const profileName = document.getElementById('profile-name');
    
    if (accountUsername) accountUsername.textContent = currentUser.name;
    if (accountEmail) accountEmail.textContent = currentUser.email;
    if (profileName) profileName.value = currentUser.name;
    
    // Загружаем поездки пользователя
    await loadUserBookings();
    await loadPaymentCards();
    await loadUserSpending();
    loadUserAvatar(); // Загружаем аватар
}