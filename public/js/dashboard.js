class RealHabitTracker {
    constructor() {
        this.user = null;
        this.habits = [];
        this.achievements = [];
        this.analytics = null;
        this.calendarData = null;
        this.currentView = 'dashboard';
        this.init();
    }

    async init() {
        await this.checkAuth();
        await this.loadUserData();
        await this.loadHabits();
        await this.loadAnalytics();
        this.setupEventListeners();
        this.startParallaxEffect();
        this.renderDashboard();
        console.log('✅ Real Habit Tracker Initialized');
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/auth/status');
            const data = await response.json();
            
            if (!data.authenticated) {
                window.location.href = '/login';
                return;
            }
            
            this.user = data.user;
        } catch (error) {
            console.error('Auth check failed:', error);
            window.location.href = '/login';
        }
    }

    async loadUserData() {
        try {
            const response = await fetch('/api/user/profile');
            const data = await response.json();
            
            this.user = data.user;
            this.achievements = data.achievements || [];
            this.userStats = data.stats;
        } catch (error) {
            console.error('Failed to load user data:', error);
        }
    }

    async loadHabits() {
        try {
            const response = await fetch('/api/habits');
            this.habits = await response.json();
        } catch (error) {
            console.error('Failed to load habits:', error);
        }
    }

    async loadAnalytics() {
        try {
            const response = await fetch('/api/analytics');
            this.analytics = await response.json();
        } catch (error) {
            console.error('Failed to load analytics:', error);
        }
    }

    async loadCalendar(year = null, month = null) {
        const now = new Date();
        const targetYear = year || now.getFullYear();
        const targetMonth = month || now.getMonth();
        
        try {
            const response = await fetch(`/api/calendar/${targetYear}/${targetMonth}`);
            const data = await response.json();
            this.calendarData = data;
        } catch (error) {
            console.error('Failed to load calendar:', error);
        }
    }

    async toggleHabit(habitId) {
        try {
            const response = await fetch(`/api/habits/${habitId}/toggle`, {
                method: 'POST'
            });
            
            if (response.ok) {
                const updatedHabit = await response.json();
                
                // Update local data
                const index = this.habits.findIndex(h => h._id === habitId);
                if (index !== -1) {
                    this.habits[index] = updatedHabit;
                }
                
                // Reload data
                await this.loadUserData();
                await this.loadAnalytics();
                
                this.showNotification('Habit updated successfully!', 'success');
                this.renderDashboard();
            }
        } catch (error) {
            console.error('Failed to toggle habit:', error);
            this.showNotification('Failed to update habit', 'error');
        }
    }

    async addHabit() {
        const name = document.getElementById('newHabitName').value.trim();
        const description = document.getElementById('newHabitDescription').value.trim();
        const category = document.getElementById('newHabitCategory').value;
        const frequency = document.getElementById('newHabitFrequency').value;
        const color = document.getElementById('newHabitColor').value;
        const goal = parseInt(document.getElementById('newHabitGoal').value) || 30;

        if (!name) {
            this.showNotification('Please enter a habit name', 'error');
            return;
        }

        try {
            const response = await fetch('/api/habits', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ 
                    name, 
                    description, 
                    category, 
                    frequency, 
                    color, 
                    goal 
                })
            });

            if (response.ok) {
                const newHabit = await response.json();
                this.habits.push(newHabit);
                
                this.showNotification('Habit created successfully!', 'success');
                this.hideModal('addHabitModal');
                this.clearAddHabitForm();
                
                // Reload data
                await this.loadUserData();
                this.renderDashboard();
            }
        } catch (error) {
            console.error('Failed to create habit:', error);
            this.showNotification('Failed to create habit', 'error');
        }
    }

    async deleteHabit(habitId) {
        if (!confirm('Are you sure you want to delete this habit?')) return;

        try {
            const response = await fetch(`/api/habits/${habitId}`, {
                method: 'DELETE'
            });
            
            if (response.ok) {
                this.habits = this.habits.filter(h => h._id !== habitId);
                this.showNotification('Habit deleted successfully', 'success');
                
                // Reload data
                await this.loadUserData();
                this.renderDashboard();
            }
        } catch (error) {
            console.error('Failed to delete habit:', error);
            this.showNotification('Failed to delete habit', 'error');
        }
    }

    renderDashboard() {
        const container = document.querySelector('.dashboard-container');
        if (!container) return;

        switch(this.currentView) {
            case 'dashboard':
                this.renderMainDashboard();
                break;
            case 'calendar':
                this.renderCalendarView();
                break;
            case 'profile':
                this.renderProfileView();
                break;
            case 'analytics':
                this.renderAnalyticsView();
                break;
            case 'habits':
                this.renderHabitsView();
                break;
        }
    }

    renderMainDashboard() {
        const container = document.querySelector('.dashboard-container');
        const todayScore = this.calculateTodayScore();
        const levelProgress = (this.user.experience % 100);
        
        container.innerHTML = `
            <div class="dashboard-header">
                <h1 class="glitch-text" data-text="MISSION CONTROL">MISSION CONTROL</h1>
                <p class="subtitle">Welcome back, ${this.user.username}! Your journey continues...</p>
            </div>

            <!-- Quick Stats with Parallax -->
            <div class="parallax-stats">
                <div class="stat-card floating">
                    <div class="stat-icon">🎯</div>
                    <div class="stat-content">
                        <div class="stat-value">${this.habits.length}</div>
                        <div class="stat-label">Active Habits</div>
                    </div>
                    <div class="stat-glow"></div>
                </div>
                
                <div class="stat-card floating delay-1">
                    <div class="stat-icon">🔥</div>
                    <div class="stat-content">
                        <div class="stat-value">${this.user.currentStreak}</div>
                        <div class="stat-label">Current Streak</div>
                    </div>
                    <div class="stat-glow"></div>
                </div>
                
                <div class="stat-card floating delay-2">
                    <div class="stat-icon">📊</div>
                    <div class="stat-content">
                        <div class="stat-value">${todayScore}%</div>
                        <div class="stat-label">Today's Score</div>
                    </div>
                    <div class="stat-glow"></div>
                </div>
                
                <div class="stat-card floating delay-3">
                    <div class="stat-icon">⭐</div>
                    <div class="stat-content">
                        <div class="stat-value">Lvl ${this.user.level}</div>
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${levelProgress}%"></div>
                        </div>
                        <div class="stat-label">${levelProgress}% to next level</div>
                    </div>
                    <div class="stat-glow"></div>
                </div>
            </div>

            <!-- Daily Quick Check -->
            <div class="section-card">
                <div class="section-header">
                    <h2><span class="terminal-prompt">></span> TODAY'S MISSIONS</h2>
                    <span class="section-badge">${this.getTodayCompletions()}/${this.habits.length} Completed</span>
                </div>
                <div class="daily-check-grid">
                    ${this.renderDailyCheck()}
                </div>
            </div>

            <!-- Progress Overview -->
            <div class="section-card">
                <div class="section-header">
                    <h2><span class="terminal-prompt">></span> WEEKLY PERFORMANCE</h2>
                    <button onclick="tracker.switchView('analytics')" class="btn btn-outline">View Details</button>
                </div>
                <div class="chart-container">
                    ${this.renderWeeklyChart()}
                </div>
            </div>

            <!-- Top Habits -->
            <div class="section-card">
                <div class="section-header">
                    <h2><span class="terminal-prompt">></span> TOP PERFORMING HABITS</h2>
                    <button onclick="tracker.switchView('habits')" class="btn btn-outline">View All</button>
                </div>
                <div class="top-habits-grid">
                    ${this.renderTopHabits()}
                </div>
            </div>

            <!-- Recent Achievements -->
            <div class="section-card">
                <div class="section-header">
                    <h2><span class="terminal-prompt">></span> RECENT ACHIEVEMENTS</h2>
                </div>
                <div class="achievements-preview">
                    ${this.renderAchievementsPreview()}
                </div>
            </div>
        `;
    }

    calculateTodayScore() {
        if (this.habits.length === 0) return 0;
        const todayCompletions = this.getTodayCompletions();
        return Math.round((todayCompletions / this.habits.length) * 100);
    }

    getTodayCompletions() {
        const today = new Date().toDateString();
        return this.habits.filter(habit => 
            habit.completedDates.some(record => 
                new Date(record.date).toDateString() === today && record.completed
            )
        ).length;
    }

    renderDailyCheck() {
        if (this.habits.length === 0) {
            return `
                <div class="empty-state">
                    <div class="empty-icon">🎯</div>
                    <h3>No habits yet</h3>
                    <p>Create your first habit to start tracking!</p>
                    <button onclick="window.showAddHabitModal()" class="btn btn-primary">Create Habit</button>
                </div>
            `;
        }

        const today = new Date().toDateString();
        
        return this.habits.map(habit => {
            const isCompleted = habit.completedDates.some(record => 
                new Date(record.date).toDateString() === today && record.completed
            );
            
            const progressPercent = habit.goal > 0 ? Math.round((habit.progress / habit.goal) * 100) : 0;
            
            return `
                <div class="habit-check-card ${isCompleted ? 'completed' : ''}">
                    <div class="check-header">
                        <div class="habit-info">
                            <div class="habit-name" style="color: ${habit.color}">
                                ${habit.name}
                                <span class="habit-category">${habit.category}</span>
                            </div>
                            <div class="habit-progress-small">
                                <div class="progress-bar">
                                    <div class="progress-fill" style="width: ${progressPercent}%"></div>
                                </div>
                                <span class="progress-text">${progressPercent}%</span>
                            </div>
                        </div>
                        <div class="check-actions">
                            <button onclick="tracker.toggleHabit('${habit._id}')" 
                                    class="check-toggle ${isCompleted ? 'checked' : ''}"
                                    title="${isCompleted ? 'Mark as incomplete' : 'Mark as complete'}">
                                ${isCompleted ? '✓' : '○'}
                            </button>
                            <span class="streak-badge">${habit.streak}🔥</span>
                        </div>
                    </div>
                    ${habit.description ? `<p class="habit-desc">${habit.description}</p>` : ''}
                </div>
            `;
        }).join('');
    }

    renderWeeklyChart() {
        if (!this.analytics?.weeklyData) {
            return '<div class="loading-chart">Loading chart...</div>';
        }

        const maxCompletions = Math.max(...this.analytics.weeklyData.map(d => d.completions));
        const chartHeight = 120;
        
        return `
            <div class="week-chart">
                <div class="chart-bars">
                    ${this.analytics.weeklyData.map(day => {
                        const height = maxCompletions > 0 ? (day.completions / maxCompletions * chartHeight) : 0;
                        return `
                            <div class="chart-day">
                                <div class="bar-container">
                                    <div class="bar" style="height: ${height}px"></div>
                                    <div class="bar-glow" style="height: ${height}px"></div>
                                </div>
                                <div class="day-label">${day.day}</div>
                                <div class="day-value">${day.completions}</div>
                            </div>
                        `;
                    }).join('')}
                </div>
                <div class="chart-footer">
                    <div class="chart-legend">
                        <span class="legend-item"><span class="legend-dot"></span> Habit Completions</span>
                    </div>
                </div>
            </div>
        `;
    }

    renderTopHabits() {
        const sortedHabits = [...this.habits].sort((a, b) => b.streak - a.streak).slice(0, 3);
        
        if (sortedHabits.length === 0) {
            return '<div class="empty-state">No habits yet</div>';
        }
        
        return sortedHabits.map(habit => {
            const progressPercent = habit.goal > 0 ? Math.round((habit.progress / habit.goal) * 100) : 0;
            
            return `
                <div class="top-habit-card">
                    <div class="top-habit-header">
                        <div class="habit-icon" style="background: ${habit.color}20">
                            <span style="color: ${habit.color}">🎯</span>
                        </div>
                        <div class="habit-details">
                            <h4 style="color: ${habit.color}">${habit.name}</h4>
                            <p class="habit-category">${habit.category}</p>
                        </div>
                    </div>
                    <div class="top-habit-stats">
                        <div class="stat">
                            <div class="stat-value">${habit.streak}</div>
                            <div class="stat-label">Day Streak</div>
                        </div>
                        <div class="stat">
                            <div class="stat-value">${habit.totalCompletions}</div>
                            <div class="stat-label">Total</div>
                        </div>
                        <div class="stat">
                            <div class="stat-value">${progressPercent}%</div>
                            <div class="stat-label">Progress</div>
                        </div>
                    </div>
                    <div class="top-habit-progress">
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${progressPercent}%"></div>
                        </div>
                        <div class="progress-label">${habit.progress}/${habit.goal} days</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    renderAchievementsPreview() {
        const unlockedAchievements = this.achievements.filter(a => a.unlocked).slice(0, 4);
        
        if (unlockedAchievements.length === 0) {
            return `
                <div class="empty-achievements">
                    <div class="empty-icon">🏆</div>
                    <p>Complete habits to unlock achievements!</p>
                </div>
            `;
        }
        
        return unlockedAchievements.map(achievement => `
            <div class="achievement-card">
                <div class="achievement-icon">${achievement.icon}</div>
                <div class="achievement-info">
                    <h4>${achievement.title}</h4>
                    <p>${achievement.description}</p>
                </div>
                <div class="achievement-date">
                    ${new Date(achievement.unlockedAt).toLocaleDateString()}
                </div>
            </div>
        `).join('');
    }

    async renderCalendarView() {
        await this.loadCalendar();
        const container = document.querySelector('.dashboard-container');
        
        if (!this.calendarData) {
            container.innerHTML = '<div class="loading">Loading calendar...</div>';
            return;
        }

        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
                          'July', 'August', 'September', 'October', 'November', 'December'];
        const now = new Date();
        
        container.innerHTML = `
            <div class="calendar-container">
                <div class="calendar-header">
                    <h1 class="glitch-text" data-text="MISSION CALENDAR">MISSION CALENDAR</h1>
                    <div class="calendar-controls">
                        <button onclick="tracker.prevMonth()" class="btn btn-icon">
                            <span>←</span>
                        </button>
                        <h2>${monthNames[now.getMonth()]} ${now.getFullYear()}</h2>
                        <button onclick="tracker.nextMonth()" class="btn btn-icon">
                            <span>→</span>
                        </button>
                    </div>
                </div>
                
                <div class="calendar-grid">
                    <div class="calendar-weekdays">
                        <div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div><div>Sun</div>
                    </div>
                    
                    <div class="calendar-days">
                        ${this.renderCalendarDays()}
                    </div>
                </div>
                
                <div class="calendar-stats">
                    <div class="stat-card">
                        <div class="stat-value">${this.calendarData.stats.totalCompletions}</div>
                        <div class="stat-label">Total Completions</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value">${this.calendarData.stats.consistency}%</div>
                        <div class="stat-label">Consistency</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value">${this.calendarData.stats.bestDayCompletions}</div>
                        <div class="stat-label">Best Day (Day ${this.calendarData.stats.bestDay})</div>
                    </div>
                </div>
            </div>
        `;
    }

    renderCalendarDays() {
        // This is a simplified version - you would need to implement proper calendar generation
        let html = '';
        for (let i = 1; i <= 31; i++) {
            const dayData = this.calendarData?.calendarData?.find(d => d.day === i);
            const completions = dayData?.completions || 0;
            const isToday = dayData?.isToday || false;
            
            html += `
                <div class="calendar-day ${isToday ? 'today' : ''} ${completions > 0 ? 'has-completions' : ''}">
                    <div class="day-number">${i}</div>
                    ${completions > 0 ? `
                        <div class="day-dots">
                            ${Array(Math.min(completions, 3)).fill('<div class="dot"></div>').join('')}
                        </div>
                    ` : ''}
                </div>
            `;
        }
        return html;
    }

    renderProfileView() {
        const container = document.querySelector('.dashboard-container');
        const joinDate = new Date(this.user.createdAt);
        const consistency = this.userStats?.consistency || 0;
        
        container.innerHTML = `
            <div class="profile-container">
                <div class="profile-header">
                    <div class="profile-avatar">
                        <div class="avatar-glow"></div>
                        <div class="avatar-circle">
                            ${this.user.username.charAt(0).toUpperCase()}
                        </div>
                    </div>
                    <div class="profile-info">
                        <h1 class="glitch-text" data-text="${this.user.username}">${this.user.username}</h1>
                        <p class="profile-email">${this.user.email}</p>
                        <p class="profile-meta">Member since ${joinDate.toLocaleDateString()}</p>
                    </div>
                </div>
                
                <div class="profile-stats-grid">
                    <div class="profile-stat-card">
                        <div class="stat-icon">📅</div>
                        <div class="stat-content">
                            <div class="stat-value">${this.user.activeDays}</div>
                            <div class="stat-label">Active Days</div>
                        </div>
                    </div>
                    
                    <div class="profile-stat-card">
                        <div class="stat-icon">🔥</div>
                        <div class="stat-content">
                            <div class="stat-value">${this.user.longestStreak}</div>
                            <div class="stat-label">Longest Streak</div>
                        </div>
                    </div>
                    
                    <div class="profile-stat-card">
                        <div class="stat-icon">📈</div>
                        <div class="stat-content">
                            <div class="stat-value">${consistency}%</div>
                            <div class="stat-label">Consistency</div>
                        </div>
                    </div>
                    
                    <div class="profile-stat-card">
                        <div class="stat-icon">🏆</div>
                        <div class="stat-content">
                            <div class="stat-value">${this.user.level}</div>
                            <div class="stat-label">Level</div>
                        </div>
                    </div>
                </div>
                
                <div class="section-card">
                    <h2><span class="terminal-prompt">></span> ACHIEVEMENTS</h2>
                    <div class="achievements-grid">
                        ${this.renderAllAchievements()}
                    </div>
                </div>
            </div>
        `;
    }

    renderAllAchievements() {
        return this.achievements.map(achievement => `
            <div class="achievement-card-full ${achievement.unlocked ? 'unlocked' : 'locked'}">
                <div class="achievement-icon">${achievement.icon}</div>
                <div class="achievement-details">
                    <h4>${achievement.title}</h4>
                    <p>${achievement.description}</p>
                </div>
                <div class="achievement-status">
                    ${achievement.unlocked ? 
                        `<span class="unlocked-badge">✓ Unlocked</span>` : 
                        `<span class="locked-badge">○ Locked</span>`
                    }
                </div>
            </div>
        `).join('');
    }

    renderAnalyticsView() {
        const container = document.querySelector('.dashboard-container');
        
        container.innerHTML = `
            <div class="analytics-container">
                <div class="analytics-header">
                    <h1 class="glitch-text" data-text="PERFORMANCE ANALYTICS">PERFORMANCE ANALYTICS</h1>
                    <p class="subtitle">Deep insights into your habit tracking journey</p>
                </div>
                
                <div class="analytics-stats">
                    <div class="stat-card-large">
                        <div class="stat-value">${this.analytics?.successRate || 0}%</div>
                        <div class="stat-label">Success Rate</div>
                        <div class="stat-desc">Overall completion rate</div>
                    </div>
                    
                    <div class="stat-card-large">
                        <div class="stat-value">${this.analytics?.totalCompletions || 0}</div>
                        <div class="stat-label">Total Completions</div>
                        <div class="stat-desc">All-time habit completions</div>
                    </div>
                    
                    <div class="stat-card-large">
                        <div class="stat-value">${this.analytics?.averageDaily || 0}</div>
                        <div class="stat-label">Avg Daily</div>
                        <div class="stat-desc">Average completions per day</div>
                    </div>
                </div>
                
                <div class="analytics-charts">
                    <div class="chart-card">
                        <h3>Weekly Performance</h3>
                        ${this.renderDetailedChart()}
                    </div>
                    
                    <div class="chart-card">
                        <h3>Category Distribution</h3>
                        ${this.renderCategoryChart()}
                    </div>
                </div>
            </div>
        `;
    }

    renderDetailedChart() {
        // Implement detailed chart
        return '<div class="chart-placeholder">Detailed chart would go here</div>';
    }

    renderCategoryChart() {
        // Implement category chart
        return '<div class="chart-placeholder">Category chart would go here</div>';
    }

    renderHabitsView() {
        const container = document.querySelector('.dashboard-container');
        
        container.innerHTML = `
            <div class="habits-container">
                <div class="habits-header">
                    <h1 class="glitch-text" data-text="HABIT MANAGEMENT">HABIT MANAGEMENT</h1>
                    <button onclick="window.showAddHabitModal()" class="btn btn-primary btn-large">
                        <span>+</span> New Habit
                    </button>
                </div>
                
                <div class="habits-grid">
                    ${this.renderAllHabits()}
                </div>
            </div>
        `;
    }

    renderAllHabits() {
        if (this.habits.length === 0) {
            return `
                <div class="empty-state-large">
                    <div class="empty-icon">🎯</div>
                    <h3>No Habits Yet</h3>
                    <p>Start by creating your first habit!</p>
                    <button onclick="window.showAddHabitModal()" class="btn btn-primary">Create First Habit</button>
                </div>
            `;
        }
        
        return this.habits.map(habit => {
            const progressPercent = habit.goal > 0 ? Math.round((habit.progress / habit.goal) * 100) : 0;
            const today = new Date().toDateString();
            const isCompletedToday = habit.completedDates.some(record => 
                new Date(record.date).toDateString() === today && record.completed
            );
            
            return `
                <div class="habit-card-full">
                    <div class="habit-card-header">
                        <div class="habit-icon-large" style="background: ${habit.color}20; border-color: ${habit.color}">
                            <span style="color: ${habit.color}">🎯</span>
                        </div>
                        <div class="habit-info">
                            <h3 style="color: ${habit.color}">${habit.name}</h3>
                            <div class="habit-meta">
                                <span class="habit-category">${habit.category}</span>
                                <span class="habit-frequency">${habit.frequency}</span>
                                <span class="habit-streak">${habit.streak} day streak</span>
                            </div>
                        </div>
                        <div class="habit-actions">
                            <button onclick="tracker.toggleHabit('${habit._id}')" 
                                    class="toggle-btn ${isCompletedToday ? 'completed' : ''}">
                                ${isCompletedToday ? '✓' : '○'}
                            </button>
                            <button onclick="tracker.deleteHabit('${habit._id}')" class="btn btn-danger btn-small">
                                Delete
                            </button>
                        </div>
                    </div>
                    
                    ${habit.description ? `<p class="habit-desc-full">${habit.description}</p>` : ''}
                    
                    <div class="habit-progress-full">
                        <div class="progress-info">
                            <span>Progress</span>
                            <span>${progressPercent}% (${habit.progress}/${habit.goal} days)</span>
                        </div>
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${progressPercent}%"></div>
                        </div>
                    </div>
                    
                    <div class="habit-stats-full">
                        <div class="stat">
                            <div class="stat-value">${habit.totalCompletions}</div>
                            <div class="stat-label">Total</div>
                        </div>
                        <div class="stat">
                            <div class="stat-value">${habit.streak}</div>
                            <div class="stat-label">Streak</div>
                        </div>
                        <div class="stat">
                            <div class="stat-value">${progressPercent}%</div>
                            <div class="stat-label">Progress</div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    switchView(view) {
        this.currentView = view;
        
        // Update active tab
        document.querySelectorAll('.tab').forEach(tab => {
            tab.classList.remove('active');
        });
        
        const activeTab = document.querySelector(`[data-view="${view}"]`);
        if (activeTab) {
            activeTab.classList.add('active');
        }
        
        this.renderDashboard();
        
        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    startParallaxEffect() {
        window.addEventListener('scroll', () => {
            const scrolled = window.pageYOffset;
            const parallaxElements = document.querySelectorAll('.floating');
            
            parallaxElements.forEach((element, index) => {
                const speed = 0.1 + (index * 0.05);
                const yPos = -(scrolled * speed);
                element.style.transform = `translateY(${yPos}px)`;
            });
        });
    }

    showModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'flex';
            setTimeout(() => {
                modal.classList.add('show');
            }, 10);
        }
    }

    hideModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('show');
            setTimeout(() => {
                modal.style.display = 'none';
            }, 300);
        }
    }

    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <div class="notification-icon">${type === 'success' ? '✓' : type === 'error' ? '✗' : 'ℹ'}</div>
            <div class="notification-message">${message}</div>
            <button class="notification-close" onclick="this.parentElement.remove()">×</button>
        `;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.classList.add('show');
        }, 10);
        
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    clearAddHabitForm() {
        document.getElementById('newHabitName').value = '';
        document.getElementById('newHabitDescription').value = '';
        document.getElementById('newHabitCategory').value = 'productivity';
        document.getElementById('newHabitFrequency').value = 'daily';
        document.getElementById('newHabitColor').value = '#00ff00';
        document.getElementById('newHabitGoal').value = '30';
    }

    async logout() {
        try {
            await fetch('/api/logout', { method: 'POST' });
            window.location.href = '/login';
        } catch (error) {
            console.error('Logout failed:', error);
        }
    }

    setupEventListeners() {
        // Navigation tabs
        document.querySelectorAll('[data-view]').forEach(tab => {
            tab.addEventListener('click', (e) => {
                e.preventDefault();
                const view = tab.getAttribute('data-view');
                this.switchView(view);
            });
        });

        // Add habit form
        const addHabitForm = document.getElementById('addHabitForm');
        if (addHabitForm) {
            addHabitForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.addHabit();
            });
        }

        // Close modals
        document.querySelectorAll('.modal-close, .modal-overlay').forEach(element => {
            element.addEventListener('click', (e) => {
                if (e.target === element || e.target.classList.contains('modal-close')) {
                    const modal = element.closest('.modal');
                    if (modal) {
                        this.hideModal(modal.id);
                    }
                }
            });
        });

        // Escape key to close modals
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                document.querySelectorAll('.modal.show').forEach(modal => {
                    this.hideModal(modal.id);
                });
            }
        });
    }
}

// Global functions
window.showAddHabitModal = () => {
    tracker.showModal('addHabitModal');
};

window.logout = () => {
    tracker.logout();
};

// Initialize tracker when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.tracker = new RealHabitTracker();
});