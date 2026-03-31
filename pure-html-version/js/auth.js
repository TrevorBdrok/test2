// Инициализация пользователей в localStorage, если их там нет
if (!localStorage.getItem('users')) {
    localStorage.setItem('users', JSON.stringify(users));
}

function getCurrentUser() {
    const userJson = localStorage.getItem('currentUser');
    return userJson ? JSON.parse(userJson) : null;
}

function login(email, password) {
    const allUsers = JSON.parse(localStorage.getItem('users'));
    const user = allUsers.find(u => u.email === email && u.password === password);
    if (user) {
        localStorage.setItem('currentUser', JSON.stringify(user));
        return true;
    }
    return false;
}

function register(name, email, password) {
    const allUsers = JSON.parse(localStorage.getItem('users'));
    if (allUsers.find(u => u.email === email)) {
        return { success: false, message: 'Пользователь с таким email уже существует' };
    }
    const newUser = {
        id: 'user_' + Date.now(),
        name,
        email,
        password,
        role: 'user',
        tickets: []
    };
    allUsers.push(newUser);
    localStorage.setItem('users', JSON.stringify(allUsers));
    localStorage.setItem('currentUser', JSON.stringify(newUser));
    return { success: true };
}

function logout() {
    localStorage.removeItem('currentUser');
    window.location.href = 'index.html';
}

// Обновление хедера в зависимости от авторизации
function updateHeader() {
    const user = getCurrentUser();
    const authLinks = document.getElementById('auth-links');
    const userInfo = document.getElementById('user-info');
    const userNameLink = document.getElementById('user-name');
    const mainNav = document.getElementById('main-nav');

    if (user) {
        if (authLinks) authLinks.style.display = 'none';
        if (userInfo) {
            userInfo.style.display = 'inline';
            userNameLink.textContent = user.name;
            
            // Если админ или сотрудник - добавляем ссылку на админку
            if (user.role === 'admin' || user.role === 'staff') {
                if (!document.getElementById('admin-link')) {
                    const adminLink = document.createElement('a');
                    adminLink.href = 'admin.html';
                    adminLink.textContent = 'Админ-панель';
                    adminLink.id = 'admin-link';
                    mainNav.insertBefore(adminLink, userInfo);
                }
            }
        }
        
        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.onclick = (e) => {
                e.preventDefault();
                logout();
            };
        }
    } else {
        if (authLinks) authLinks.style.display = 'inline';
        if (userInfo) userInfo.style.display = 'none';
        const adminLink = document.getElementById('admin-link');
        if (adminLink) adminLink.remove();
    }
}

document.addEventListener('DOMContentLoaded', updateHeader);
