/**
 * 練習とらっかー (Practice Tracker) - Main Logic
 */

// State
let state = {
    items: [], // { id, name }
    logs: [],  // { id, itemId, startTime, endTime, duration }
    activeSession: null // { itemId, startTime }
};

// DOM Elements
const elements = {
    itemsList: document.getElementById('items-list'),
    addItemForm: document.getElementById('add-item-form'),
    newItemInput: document.getElementById('new-item-name'),
    todayTotalTime: document.getElementById('today-total-time'),
    historyList: document.getElementById('history-list'),
    chartCanvas: document.getElementById('practiceChart'),
    chartTabs: document.querySelectorAll('.chart-tab'),
    // Focus Mode Elements
    focusPanel: document.getElementById('focus-panel'),
    focusItemName: document.getElementById('focus-item-name'),
    bigTimerDisplay: document.getElementById('big-timer-display')
};

// Chart Instance
let practiceChart = null;
let currentChartPeriod = 'day';

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    loadData();
    renderApp();
    startTimerTicker();

    // Recover Focus Mode if active
    if (state.activeSession) {
        const item = state.items.find(i => i.id === state.activeSession.itemId);
        if (item) {
            enterFocusMode(item.name);
        }
    }

    // Event Listeners
    elements.addItemForm.addEventListener('submit', handleAddItem);

    elements.chartTabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            elements.chartTabs.forEach(t => t.classList.remove('active'));
            e.target.classList.add('active');
            currentChartPeriod = e.target.dataset.period;
            updateChart();
        });
    });
});

// --- Core Logic ---

function loadData() {
    const savedItems = localStorage.getItem('pt_items');
    const savedLogs = localStorage.getItem('pt_logs');
    const savedSession = localStorage.getItem('pt_activeSession');

    if (savedItems) state.items = JSON.parse(savedItems);
    if (savedLogs) state.logs = JSON.parse(savedLogs);
    if (savedSession) state.activeSession = JSON.parse(savedSession);
}

function saveData() {
    localStorage.setItem('pt_items', JSON.stringify(state.items));
    localStorage.setItem('pt_logs', JSON.stringify(state.logs));
    if (state.activeSession) {
        localStorage.setItem('pt_activeSession', JSON.stringify(state.activeSession));
    } else {
        localStorage.removeItem('pt_activeSession');
    }
}

function handleAddItem(e) {
    e.preventDefault();
    const name = elements.newItemInput.value.trim();
    if (!name) return;

    if (state.items.some(i => i.name === name)) {
        alert('その練習項目は既に存在します。');
        return;
    }

    const newItem = {
        id: Date.now().toString(),
        name: name
    };

    state.items.push(newItem);
    saveData();
    renderItems(); // Only re-render items list
    elements.newItemInput.value = '';
}

function deleteItem(id) {
    const hasLogs = state.logs.some(log => log.itemId === id);
    if (hasLogs) {
        if (!confirm('この項目には練習記録があります。本当に削除しますか？\n（記録は残りますが、項目としては選べなくなります）')) {
            return;
        }
    }

    state.items = state.items.filter(i => i.id !== id);
    saveData();
    renderItems();
}

function startPractice(itemId) {
    if (state.activeSession) {
        alert('他の練習が進行中です。先に終了してください。');
        return;
    }

    const item = state.items.find(i => i.id === itemId);
    if (!item) return;

    state.activeSession = {
        itemId: itemId,
        startTime: Date.now()
    };
    saveData();
    enterFocusMode(item.name);
    renderItems();
}

function stopPractice() {
    if (!state.activeSession) return;

    const endTime = Date.now();
    const startTime = state.activeSession.startTime;
    const duration = endTime - startTime;

    // Minimum 1 second record
    if (duration > 1000) {
        const newLog = {
            id: Date.now().toString(),
            itemId: state.activeSession.itemId,
            startTime: startTime,
            endTime: endTime,
            duration: duration
        };
        state.logs.push(newLog);
    }

    state.activeSession = null;
    saveData();
    exitFocusMode();
    renderApp(); // Full Re-render to update logs and charts
}

function enterFocusMode(itemName) {
    elements.focusItemName.textContent = itemName;
    elements.focusPanel.classList.remove('hidden');
    elements.bigTimerDisplay.textContent = "00:00:00";
}

function exitFocusMode() {
    elements.focusPanel.classList.add('hidden');
}

// --- Rendering ---

function renderApp() {
    renderItems();
    renderHistory();
    renderTotalTime();
    updateChart();
}

const formatTime = (ms) => {
    const totalSeconds = Math.floor(ms / 1000);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

function renderItems() {
    elements.itemsList.innerHTML = '';

    if (state.items.length === 0) {
        elements.itemsList.innerHTML = '<div style="text-align:center; color: var(--text-secondary); padding: 20px;">練習項目を追加してください</div>';
        return;
    }

    state.items.forEach(item => {
        const div = document.createElement('div');
        div.className = 'practice-item';

        const isPracticingThis = state.activeSession && state.activeSession.itemId === item.id;
        const isPracticingOther = state.activeSession && state.activeSession.itemId !== item.id;

        // Note: With Focus Mode, list buttons are less relevant during practice, 
        // but we keep them for state/resume context if focus mode is dismissed (though current logic forces overlay).

        let statusHtml = '';
        if (isPracticingThis) {
            div.style.background = 'rgba(34, 197, 94, 0.1)';
            div.style.borderColor = 'var(--success-color)';
            statusHtml = `<span class="item-status" style="color: var(--success-color)">練習中...</span>`;
        }

        div.innerHTML = `
            <div class="item-info">
                <span class="item-name">${item.name}</span>
                ${statusHtml}
            </div>
            <div class="item-controls">
                ${isPracticingThis
                ? `<button class="btn btn-stop" onclick="stopPractice()">終了</button>` /* Fallback stop */
                : `<button class="btn btn-start" onclick="startPractice('${item.id}')" ${isPracticingOther ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''}>開始</button>`
            }
                <button class="btn btn-delete" onclick="deleteItem('${item.id}')" ${state.activeSession ? 'disabled style="opacity:0.3"' : ''}>🗑️</button>
            </div>
        `;
        elements.itemsList.appendChild(div);
    });
}

function renderHistory() {
    // Filter logs for today
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayLogs = state.logs
        .filter(log => log.startTime >= today.getTime())
        .sort((a, b) => b.startTime - a.startTime); // Newest first

    elements.historyList.innerHTML = '';

    if (todayLogs.length === 0) {
        elements.historyList.innerHTML = '<li style="color: var(--text-secondary); text-align: center; padding: 10px;">本日の記録はありません</li>';
        return;
    }

    todayLogs.forEach(log => {
        const item = state.items.find(i => i.id === log.itemId);
        const itemName = item ? item.name : '削除済みの項目';

        const li = document.createElement('li');
        li.className = 'history-item';

        const timeString = new Date(log.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        li.innerHTML = `
            <div>
                <span style="font-weight:600; margin-right: 10px;">${itemName}</span>
                <span class="history-time">${timeString} 開始</span>
            </div>
            <span class="history-duration">${formatTime(log.duration)}</span>
        `;
        elements.historyList.appendChild(li);
    });
}

function renderTotalTime() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const totalMs = state.logs
        .filter(log => log.startTime >= today.getTime())
        .reduce((sum, log) => sum + log.duration, 0);

    elements.todayTotalTime.textContent = formatTime(totalMs);
}

// Timer Ticker
function startTimerTicker() {
    setInterval(() => {
        if (!state.activeSession) return;

        const now = Date.now();
        const currentDuration = now - state.activeSession.startTime;

        // Update Focus Timer
        elements.bigTimerDisplay.textContent = formatTime(currentDuration);

        // Update Total Timer (if active today)
        // ... (Optional: dynamic update of total time header, kept same logic)

    }, 100); // 100ms for smoother update feel
}

// --- Chart Logic ---

function updateChart() {
    if (!state.logs.length && !state.activeSession) return;

    // Destroy existing chart if it exists
    if (practiceChart) {
        practiceChart.destroy();
    }

    const ctx = elements.chartCanvas.getContext('2d');

    // Aggregate Data
    const data = aggregateData(currentChartPeriod); const isDoughnut = true;

    // Custom Plugin for Center Text
    const centerTextPlugin = {
        id: 'centerText',
        beforeDraw: function (chart) {
            if (chart.config.type !== 'doughnut') return;

            const w = chart.width;
            const h = chart.height;
            const ctx = chart.ctx;

            ctx.restore();

            // Calculate Total
            const data = chart.data.datasets[0].data;
            const totalMinutes = data.reduce((a, b) => a + b, 0);

            // Format Text
            let text = '';
            if (totalMinutes === 1 && chart.data.labels[0] === 'データなし') {
                // Don't show total if dummy data
                text = '0分';
            } else {
                const totalSec = Math.round(totalMinutes * 60);
                const hrs = Math.floor(totalSec / 3600);
                const mins = Math.floor((totalSec % 3600) / 60);

                if (hrs > 0) {
                    text = `${hrs}時間 ${mins}分`;
                } else {
                    text = `${mins}分`;
                }
            }

            // Font Settings
            const fontSize = (h / 10).toFixed(2);
            ctx.font = `bold ${fontSize}px -apple-system, sans-serif`;
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ffffff';

            const textX = Math.round((w - ctx.measureText(text).width) / 2);
            const textY = h / 2;

            ctx.fillText(text, textX, textY);

            // Add "Total" label below
            ctx.font = `500 ${(h / 25).toFixed(2)}px -apple-system, sans-serif`;
            ctx.fillStyle = '#8e8e93';
            const label = '合計';
            const labelX = Math.round((w - ctx.measureText(label).width) / 2);
            const labelY = h / 2 + (h / 7);
            ctx.fillText(label, labelX, labelY);

            ctx.save();
        }
    };

    practiceChart = new Chart(ctx, {
        type: 'doughnut',
        data: data,
        plugins: [centerTextPlugin],
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '60%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#ffffff',
                        font: { size: 12, family: '-apple-system' },
                        padding: 20,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(28, 28, 30, 0.9)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    padding: 12,
                    cornerRadius: 10,
                    callbacks: {
                        label: function (context) {
                            let label = context.label || '';
                            if (label) {
                                label += ': ';
                            }
                            const val = context.parsed;
                            // Convert back to meaningful string from decimal minutes
                            const min = Math.floor(val);
                            const sec = Math.round((val - min) * 60);
                            label += `${min}分 ${sec}秒`;
                            return label;
                        }
                    }
                }
            },
            elements: {
                arc: {
                    borderWidth: 0
                }
            }
        }
    });
}

function aggregateData(period) {
    // Apple-like Colors
    const colors = [
        '#0a84ff', '#30d158', '#ff9f0a', '#ff453a', '#bf5af2', '#64d2ff', '#ffd60a', '#ff375f'
    ];

    let startTime = 0;
    const now = new Date();

    if (period === 'day') {
        startTime = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    } else if (period === 'month') {
        startTime = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    } else if (period === 'year') {
        startTime = new Date(now.getFullYear(), 0, 1).getTime();
    } else {
        startTime = 0;
    }

    const filteredLogs = state.logs.filter(l => l.startTime >= startTime);
    const involvedItemIds = [...new Set(filteredLogs.map(l => l.itemId))];

    if (involvedItemIds.length === 0) {
        return {
            labels: ['データなし'],
            datasets: [{
                data: [1],
                backgroundColor: ['#2c2c2e'],
                hoverBackgroundColor: ['#2c2c2e']
            }]
        };
    }

    const labels = [];
    const dataValues = [];
    const bgColors = [];

    involvedItemIds.forEach((itemId, idx) => {
        const item = state.items.find(i => i.id === itemId);
        if (!item) return;

        const totalDurationMs = filteredLogs
            .filter(l => l.itemId === itemId)
            .reduce((sum, l) => sum + l.duration, 0);

        labels.push(item.name);
        // Use floating point minutes for precision
        // e.g. 30 sec = 0.5 min. 
        dataValues.push(totalDurationMs / 1000 / 60);
        bgColors.push(colors[idx % colors.length]);
    });

    return {
        labels: labels,
        datasets: [{
            data: dataValues,
            backgroundColor: bgColors,
            hoverOffset: 10
        }]
    };
}


// Make functions global for HTML onClick handlers
window.startPractice = startPractice;
window.stopPractice = stopPractice;
window.deleteItem = deleteItem;
