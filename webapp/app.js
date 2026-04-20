// Telegram Mini App Initialization
const tg = window.Telegram.WebApp;

// Expand to full height
tg.expand();
tg.ready();

// Apply Telegram theme colors
const applyTheme = () => {
    const root = document.documentElement;
    root.style.setProperty('--tg-theme-bg-color', tg.backgroundColor || '#1a1a1a');
    root.style.setProperty('--tg-theme-text-color', tg.textColor || '#ffffff');
    root.style.setProperty('--tg-theme-hint-color', tg.hintColor || '#98989e');
    root.style.setProperty('--tg-theme-link-color', tg.linkColor || '#2ea6ff');
    root.style.setProperty('--tg-theme-button-color', tg.buttonColor || '#2ea6ff');
    root.style.setProperty('--tg-theme-button-text-color', tg.buttonTextColor || '#ffffff');
    root.style.setProperty('--tg-theme-secondary-bg-color', tg.secondaryBackgroundColor || '#2c2c2e');
};

applyTheme();
tg.onEvent('themeChanged', applyTheme);

// State
let currentUser = null;
let currentTasks = [];
let currentZams = [];
let currentPeriod = 'overall';

// API Endpoint (adjust to your server URL)
const API_URL = 'https://your-server.com/webapp/api';

// Helper: Send data to bot
const sendToBot = (action, data) => {
    const payload = {
        action,
        data,
        initData: tg.initData,
        initDataUnsafe: tg.initDataUnsafe
    };
    tg.sendData(JSON.stringify(payload));
    showToast('Данные отправлены', 'success');
};

// Helper: Fetch with initData
const fetchAPI = async (endpoint, options = {}) => {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            'X-Telegram-InitData': tg.initData,
            ...options.headers
        }
    });
    
    if (!response.ok) {
        throw new Error(`API Error: ${response.status}`);
    }
    
    return response.json();
};

// Toast notification
const showToast = (message, type = 'info') => {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
};

// Tab switching
const switchTab = (tabId) => {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-pane').forEach(pane => {
        pane.classList.toggle('active', pane.id === tabId);
    });
    
    // Load data for the tab
    if (tabId === 'tasks') loadTasks();
    if (tabId === 'reports') loadZams();
    if (tabId === 'top') loadTop(currentPeriod);
    if (tabId === 'profile') loadProfile();
    if (tabId === 'dashboard') loadDashboard();
};

// Initialize app
const init = async () => {
    const user = tg.initDataUnsafe?.user;
    if (!user) {
        showToast('Не удалось получить данные пользователя', 'error');
        return;
    }
    
    document.getElementById('userName').textContent = user.first_name || user.username || 'Пользователь';
    
    // Load user data from bot
    await loadUserData();
    await loadDashboard();
    
    // Setup tab listeners
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    
    // Setup top period tabs
    document.querySelectorAll('.top-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.top-tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentPeriod = btn.dataset.period;
            loadTop(currentPeriod);
        });
    });
};

// Load user data
const loadUserData = async () => {
    try {
        const data = await fetchAPI('/user');
        currentUser = data;
        
        document.getElementById('starsCount').textContent = data.stars;
        document.getElementById('userEmoji').textContent = data.role_emoji || '👤';
        
        // Update progress bar
        updateProgressBar(data);
        
        // Update profile tab
        document.getElementById('profileStars').textContent = data.stars;
        document.getElementById('profileRoleFull').textContent = data.role_name;
        document.getElementById('profileEmoji').textContent = data.role_emoji || '👤';
        document.getElementById('profileName').textContent = data.display_name;
        document.getElementById('profileRole').textContent = data.role_name;
        
        const nicknameInput = document.getElementById('nicknameInput');
        nicknameInput.value = data.nickname || '';
        nicknameInput.placeholder = data.nickname ? 'Изменить никнейм' : 'Введите никнейм';
        
        if (data.week_growth !== undefined) {
            document.getElementById('weekGrowth').textContent = 
                data.week_growth >= 0 ? `+${data.week_growth}` : data.week_growth;
            document.getElementById('profileWeekGrowth').textContent = 
                data.week_growth >= 0 ? `+${data.week_growth}` : data.week_growth;
        }
        if (data.month_growth !== undefined) {
            document.getElementById('profileMonthGrowth').textContent = 
                data.month_growth >= 0 ? `+${data.month_growth}` : data.month_growth;
        }
        
    } catch (error) {
        console.error('Failed to load user data:', error);
    }
};

// Update progress bar
const updateProgressBar = (data) => {
    const progressSection = document.getElementById('progressSection');
    
    if (data.next_role_stars) {
        document.getElementById('currentRole').textContent = data.role_name;
        document.getElementById('nextRole').textContent = `→ ${data.next_role_name}`;
        
        const percent = Math.min(100, (data.stars / data.next_role_stars) * 100);
        document.getElementById('progressBar').style.width = `${percent}%`;
        document.getElementById('progressText').textContent = 
            `${data.stars}/${data.next_role_stars} ⭐`;
        document.getElementById('progressPercent').textContent = `${Math.round(percent)}%`;
        progressSection.style.display = 'block';
    } else {
        progressSection.style.display = 'none';
    }
};

// Load dashboard
const loadDashboard = async () => {
    try {
        const data = await fetchAPI('/dashboard');
        
        document.getElementById('activeTasksCount').textContent = data.active_tasks || 0;
        document.getElementById('todayReportsCount').textContent = data.today_reports || 0;
        document.getElementById('userRank').textContent = data.rank ? `#${data.rank}` : '-';
        
        // Recent activity
        const historyContainer = document.getElementById('recentHistory');
        if (data.recent_history && data.recent_history.length > 0) {
            historyContainer.innerHTML = data.recent_history.map(item => `
                <div class="activity-item">
                    ${item.action_emoji} ${item.description}
                    <span style="color: var(--tg-theme-hint-color); margin-left: 8px;">${item.time}</span>
                </div>
            `).join('');
        } else {
            historyContainer.innerHTML = '<div class="activity-item">Нет недавней активности</div>';
        }
        
    } catch (error) {
        console.error('Failed to load dashboard:', error);
    }
};

// Load tasks
const loadTasks = async () => {
    const container = document.getElementById('tasksList');
    container.innerHTML = '<div class="loading">Загрузка задач...</div>';
    
    try {
        const tasks = await fetchAPI('/tasks');
        currentTasks = tasks;
        
        if (tasks.length === 0) {
            container.innerHTML = '<div class="loading">✅ Нет активных задач</div>';
            return;
        }
        
        container.innerHTML = tasks.map(task => {
            const deadlineClass = task.is_overdue ? 'urgent' : 
                                 task.is_urgent ? 'urgent' : 'normal';
            
            return `
                <div class="task-card">
                    <div class="task-header">
                        <span class="task-number">#${task.task_number}</span>
                        <span class="task-deadline ${deadlineClass}">${task.time_left}</span>
                    </div>
                    <div class="task-description">${task.description}</div>
                    <div class="task-footer">
                        <span class="task-creator">👤 ${task.creator_name}</span>
                        <button class="complete-btn" onclick="completeTask(${task.task_number})">
                            ✅ Выполнить
                        </button>
                    </div>
                </div>
            `;
        }).join('');
        
    } catch (error) {
        console.error('Failed to load tasks:', error);
        container.innerHTML = '<div class="loading">❌ Ошибка загрузки задач</div>';
    }
};

// Complete task
const completeTask = async (taskNumber) => {
    try {
        await fetchAPI('/tasks/complete', {
            method: 'POST',
            body: JSON.stringify({ task_number: taskNumber })
        });
        
        showToast(`Задача #${taskNumber} выполнена!`, 'success');
        loadTasks();
        
        // Update dashboard count
        const countEl = document.getElementById('activeTasksCount');
        const current = parseInt(countEl.textContent) || 0;
        countEl.textContent = Math.max(0, current - 1);
        
    } catch (error) {
        console.error('Failed to complete task:', error);
        showToast('Ошибка при выполнении задачи', 'error');
    }
};

// Load zams for report form
const loadZams = async () => {
    try {
        const zams = await fetchAPI('/zams');
        currentZams = zams;
        
        const select = document.getElementById('zamSelect');
        select.innerHTML = '<option value="">Выберите зама...</option>' +
            zams.map(zam => `<option value="${zam.id}">${zam.display_name} [${zam.role_name}]</option>`).join('');
        
        // Set today's date
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, '0');
        const day = String(today.getDate()).padStart(2, '0');
        document.getElementById('reportDate').value = `${year}-${month}-${day}`;
        
    } catch (error) {
        console.error('Failed to load zams:', error);
    }
};

// Set invites value
const setInvites = (value) => {
    document.getElementById('invitesCount').value = value;
};

// Submit report
const submitReport = async () => {
    const zamId = document.getElementById('zamSelect').value;
    const date = document.getElementById('reportDate').value;
    const invites = parseInt(document.getElementById('invitesCount').value);
    
    if (!zamId) {
        showToast('Выберите зама', 'error');
        return;
    }
    
    if (!date) {
        showToast('Выберите дату', 'error');
        return;
    }
    
    if (isNaN(invites) || invites < 0 || invites > 1000) {
        showToast('Введите корректное количество инвайтов (0-1000)', 'error');
        return;
    }
    
    const resultDiv = document.getElementById('reportResult');
    resultDiv.className = 'report-result';
    resultDiv.textContent = 'Отправка...';
    
    try {
        const response = await fetchAPI('/reports/add', {
            method: 'POST',
            body: JSON.stringify({
                zam_id: parseInt(zamId),
                date: date,
                invites: invites
            })
        });
        
        resultDiv.className = 'report-result success';
        resultDiv.innerHTML = `
            ✅ Отчет добавлен!<br>
            <small>${response.message}</small>
        `;
        
        // Clear invites
        document.getElementById('invitesCount').value = 0;
        
        // Update dashboard count
        const countEl = document.getElementById('todayReportsCount');
        const current = parseInt(countEl.textContent) || 0;
        countEl.textContent = current + 1;
        
    } catch (error) {
        console.error('Failed to submit report:', error);
        resultDiv.className = 'report-result error';
        resultDiv.textContent = '❌ Ошибка при добавлении отчета';
    }
};

// Load top
const loadTop = async (period) => {
    const container = document.getElementById('topList');
    container.innerHTML = '<div class="loading">Загрузка топа...</div>';
    
    try {
        const data = await fetchAPI(`/top?period=${period}`);
        
        if (!data.users || data.users.length === 0) {
            container.innerHTML = '<div class="loading">Нет данных за период</div>';
            return;
        }
        
        container.innerHTML = data.users.map((user, index) => {
            const rank = index + 1;
            let rankClass = '';
            if (rank === 1) rankClass = 'gold';
            else if (rank === 2) rankClass = 'silver';
            else if (rank === 3) rankClass = 'bronze';
            
            let rankDisplay = rank;
            if (rank === 1) rankDisplay = '🥇';
            else if (rank === 2) rankDisplay = '🥈';
            else if (rank === 3) rankDisplay = '🥉';
            
            return `
                <div class="top-item">
                    <div class="top-rank ${rankClass}">${rankDisplay}</div>
                    <div class="top-info">
                        <div class="top-name">${user.display_name} ${user.role_emoji}</div>
                        <div class="top-stars">${user.stars} ⭐</div>
                    </div>
                    ${user.growth ? `<div class="top-growth">+${user.growth}</div>` : ''}
                </div>
            `;
        }).join('');
        
        // Add period info
        if (data.period_text) {
            container.insertAdjacentHTML('beforeend', 
                `<div style="text-align: center; margin-top: 16px; color: var(--tg-theme-hint-color);">
                    ${data.period_text}
                </div>`
            );
        }
        
    } catch (error) {
        console.error('Failed to load top:', error);
        container.innerHTML = '<div class="loading">❌ Ошибка загрузки топа</div>';
    }
};

// Load profile
const loadProfile = async () => {
    try {
        const data = await fetchAPI('/profile');
        
        // Update history
        const historyContainer = document.getElementById('profileHistory');
        if (data.history && data.history.length > 0) {
            historyContainer.innerHTML = data.history.map(item => `
                <div class="history-item">
                    ${item.action_emoji} ${item.description}
                    <span style="color: var(--tg-theme-hint-color); margin-left: 8px;">${item.time}</span>
                </div>
            `).join('');
        } else {
            historyContainer.innerHTML = '<div class="history-item">Нет истории операций</div>';
        }
        
    } catch (error) {
        console.error('Failed to load profile:', error);
    }
};

// Save nickname
const saveNickname = async () => {
    const nickname = document.getElementById('nicknameInput').value.trim();
    
    if (!nickname) {
        showToast('Введите никнейм', 'error');
        return;
    }
    
    if (nickname.length < 2) {
        showToast('Никнейм должен быть не менее 2 символов', 'error');
        return;
    }
    
    try {
        await fetchAPI('/user/nickname', {
            method: 'POST',
            body: JSON.stringify({ nickname })
        });
        
        showToast('Никнейм сохранен!', 'success');
        await loadUserData();
        
    } catch (error) {
        console.error('Failed to save nickname:', error);
        showToast('Ошибка при сохранении никнейма', 'error');
    }
};

// Make functions globally available
window.switchTab = switchTab;
window.completeTask = completeTask;
window.setInvites = setInvites;
window.submitReport = submitReport;
window.saveNickname = saveNickname;

// Initialize on load
document.addEventListener('DOMContentLoaded', init);