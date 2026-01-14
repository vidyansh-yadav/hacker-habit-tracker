const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static('public'));

// Database Models
const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    level: { type: Number, default: 1 },
    experience: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now }
});

const habitSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    category: { type: String, default: 'productivity' },
    color: { type: String, default: '#00ff00' },
    streak: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
    completedDates: [{
        date: { type: Date, required: true },
        completed: { type: Boolean, default: false }
    }]
});

const User = mongoose.model('User', userSchema);
const Habit = mongoose.model('Habit', habitSchema);

// MongoDB Connection for Vercel
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/habit-tracker';

// Optimized MongoDB connection for Vercel
let isConnected = false;

const connectDB = async () => {
    if (isConnected) {
        console.log('✅ Using existing MongoDB connection');
        return;
    }

    try {
        // Optimized connection settings for serverless
        await mongoose.connect(MONGODB_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
            maxPoolSize: 10,
            minPoolSize: 1
        });
        
        isConnected = mongoose.connection.readyState === 1;
        
        if (isConnected) {
            console.log('✅ MongoDB Connected Successfully');
        } else {
            console.log('⚠️ MongoDB connection not ready');
        }
    } catch (err) {
        console.error('❌ MongoDB connection error:', err.message);
        // For Vercel, we'll continue without database
        isConnected = false;
    }
};

// Connect to DB on server start
connectDB();

// Handle MongoDB connection events
mongoose.connection.on('connected', () => {
    console.log('✅ MongoDB connected');
    isConnected = true;
});

mongoose.connection.on('error', (err) => {
    console.error('❌ MongoDB connection error:', err);
    isConnected = false;
});

mongoose.connection.on('disconnected', () => {
    console.log('⚠️ MongoDB disconnected');
    isConnected = false;
});

// In-memory fallback for Vercel (if MongoDB fails)
const memoryUsers = new Map();
const memoryHabits = new Map();

// Authentication Middleware
const authenticate = async (req, res, next) => {
    try {
        const token = req.cookies.token;
        
        if (!token) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'hacker-secret-2024');
        req.userId = decoded.userId;
        next();
    } catch (error) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

// Serve HTML files
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'index.html'));
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'login.html'));
});

app.get('/register', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'register.html'));
});

app.get('/dashboard', (req, res) => {
    // Check if user is authenticated via token
    const token = req.cookies.token;
    if (!token) {
        return res.redirect('/login');
    }
    
    try {
        jwt.verify(token, process.env.JWT_SECRET || 'hacker-secret-2024');
        res.sendFile(path.join(__dirname, 'views', 'dashboard.html'));
    } catch (error) {
        res.redirect('/login');
    }
});

// API Routes
// Register
app.post('/api/register', async (req, res) => {
    try {
        console.log('Registration attempt:', req.body.email);
        
        const { username, email, password } = req.body;

        // Validate input
        if (!username || !email || !password) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        if (password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters' });
        }

        let user;
        
        if (isConnected) {
            // Check if user exists in MongoDB
            const existingUser = await User.findOne({ 
                $or: [{ email: email.toLowerCase() }, { username }] 
            });
            
            if (existingUser) {
                return res.status(400).json({ 
                    error: existingUser.email === email.toLowerCase() ? 
                        'Email already registered' : 'Username already taken'
                });
            }

            // Hash password
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);

            // Create user in MongoDB
            user = new User({
                username,
                email: email.toLowerCase(),
                password: hashedPassword
            });

            await user.save();
        } else {
            // Fallback to memory storage
            const userId = Date.now().toString();
            const hashedPassword = await bcrypt.hash(password, 10);
            
            user = {
                _id: userId,
                username,
                email: email.toLowerCase(),
                password: hashedPassword,
                level: 1,
                experience: 0,
                createdAt: new Date()
            };
            
            memoryUsers.set(userId, user);
        }

        console.log('✅ User created:', username);

        // Generate token
        const token = jwt.sign(
            { 
                userId: user._id || user.id, 
                username: user.username,
                email: user.email 
            },
            process.env.JWT_SECRET || 'hacker-secret-2024',
            { expiresIn: '7d' }
        );

        // Set cookie (HTTP only for security)
        res.cookie('token', token, {
            httpOnly: true,
            maxAge: 7 * 24 * 60 * 60 * 1000,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict'
        });

        res.json({
            success: true,
            message: 'Registration successful',
            user: {
                id: user._id || user.id,
                username: user.username,
                email: user.email,
                level: user.level
            }
        });

    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Server error during registration' });
    }
});

// Login
app.post('/api/login', async (req, res) => {
    try {
        console.log('Login attempt:', req.body.email);
        
        const { email, password } = req.body;

        // Validate input
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        let user;
        
        if (isConnected) {
            // Find user in MongoDB
            user = await User.findOne({ email: email.toLowerCase() });
        } else {
            // Find user in memory storage
            user = Array.from(memoryUsers.values()).find(
                u => u.email === email.toLowerCase()
            );
        }
        
        if (!user) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }

        // Check password
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }

        console.log('✅ Login successful:', user.username);

        // Generate token
        const token = jwt.sign(
            { 
                userId: user._id || user.id, 
                username: user.username,
                email: user.email 
            },
            process.env.JWT_SECRET || 'hacker-secret-2024',
            { expiresIn: '7d' }
        );

        // Set cookie
        res.cookie('token', token, {
            httpOnly: true,
            maxAge: 7 * 24 * 60 * 60 * 1000,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict'
        });

        res.json({
            success: true,
            message: 'Login successful',
            user: {
                id: user._id || user.id,
                username: user.username,
                email: user.email,
                level: user.level
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Server error during login' });
    }
});

// Logout
app.post('/api/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ success: true, message: 'Logged out successfully' });
});

// Check auth status
app.get('/api/auth/status', async (req, res) => {
    try {
        const token = req.cookies.token;
        
        if (!token) {
            return res.json({ authenticated: false });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'hacker-secret-2024');
        
        let user;
        if (isConnected) {
            user = await User.findById(decoded.userId).select('-password');
        } else {
            user = memoryUsers.get(decoded.userId);
            if (user) {
                delete user.password;
            }
        }
        
        if (!user) {
            return res.json({ authenticated: false });
        }

        res.json({ 
            authenticated: true, 
            user: {
                id: user._id || user.id,
                username: user.username,
                email: user.email,
                level: user.level,
                experience: user.experience
            }
        });
    } catch (error) {
        res.json({ authenticated: false });
    }
});

// Demo data for Vercel (when no DB)
const demoHabits = [
    {
        _id: '1',
        name: 'CODE FOR 1 HOUR',
        description: 'Practice coding daily',
        category: 'productivity',
        color: '#00ff00',
        streak: 7,
        completedDates: Array(7).fill().map((_, i) => ({
            date: new Date(Date.now() - i * 86400000),
            completed: true
        }))
    },
    {
        _id: '2',
        name: 'MORNING EXERCISE',
        description: '30 minutes workout',
        category: 'health',
        color: '#39ff14',
        streak: 3,
        completedDates: Array(3).fill().map((_, i) => ({
            date: new Date(Date.now() - i * 86400000),
            completed: true
        }))
    },
    {
        _id: '3',
        name: 'READ TECH NEWS',
        description: 'Stay updated with technology',
        category: 'learning',
        color: '#0ff0fc',
        streak: 5,
        completedDates: Array(5).fill().map((_, i) => ({
            date: new Date(Date.now() - i * 86400000),
            completed: i > 0
        }))
    }
];

// Get user profile
app.get('/api/user/profile', authenticate, async (req, res) => {
    try {
        let user;
        let habits = [];
        
        if (isConnected) {
            user = await User.findById(req.userId).select('-password');
            habits = await Habit.find({ userId: req.userId });
        } else {
            user = memoryUsers.get(req.userId);
            if (user) {
                delete user.password;
                // Get habits from memory
                habits = Array.from(memoryHabits.values())
                    .filter(h => h.userId === req.userId);
            }
            
            // If no habits, return demo data
            if (habits.length === 0) {
                habits = demoHabits.map(h => ({
                    ...h,
                    userId: req.userId
                }));
            }
        }
        
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const stats = {
            totalHabits: habits.length,
            totalCompletions: habits.reduce((sum, habit) => 
                sum + habit.completedDates.filter(d => d.completed).length, 0),
            currentStreak: Math.max(...habits.map(h => h.streak), 0)
        };

        res.json({
            user,
            stats,
            habits: habits.slice(0, 5)
        });
    } catch (error) {
        console.error('Profile error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Habits API
app.get('/api/habits', authenticate, async (req, res) => {
    try {
        let habits;
        
        if (isConnected) {
            habits = await Habit.find({ userId: req.userId }).sort({ createdAt: -1 });
        } else {
            habits = Array.from(memoryHabits.values())
                .filter(h => h.userId === req.userId);
            
            // If no habits, return demo data
            if (habits.length === 0) {
                habits = demoHabits.map(h => ({
                    ...h,
                    userId: req.userId
                }));
            }
        }
        
        res.json(habits);
    } catch (error) {
        console.error('Get habits error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/habits', authenticate, async (req, res) => {
    try {
        const { name, description, category, color } = req.body;
        
        if (!name) {
            return res.status(400).json({ error: 'Habit name is required' });
        }

        let habit;
        
        if (isConnected) {
            habit = new Habit({
                userId: req.userId,
                name,
                description: description || '',
                category: category || 'productivity',
                color: color || '#00ff00'
            });

            await habit.save();
        } else {
            const habitId = Date.now().toString();
            habit = {
                _id: habitId,
                userId: req.userId,
                name,
                description: description || '',
                category: category || 'productivity',
                color: color || '#00ff00',
                streak: 0,
                createdAt: new Date(),
                completedDates: []
            };
            
            memoryHabits.set(habitId, habit);
        }

        res.json(habit);
    } catch (error) {
        console.error('Create habit error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update habit
app.put('/api/habits/:id', authenticate, async (req, res) => {
    try {
        const { name, description, category, color } = req.body;
        
        let habit;
        
        if (isConnected) {
            habit = await Habit.findOneAndUpdate(
                { _id: req.params.id, userId: req.userId },
                { name, description, category, color },
                { new: true }
            );
        } else {
            habit = memoryHabits.get(req.params.id);
            if (habit && habit.userId === req.userId) {
                habit.name = name;
                habit.description = description;
                habit.category = category;
                habit.color = color;
                memoryHabits.set(req.params.id, habit);
            }
        }

        if (!habit) {
            return res.status(404).json({ error: 'Habit not found' });
        }

        res.json(habit);
    } catch (error) {
        console.error('Update habit error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Toggle habit completion
app.post('/api/habits/:id/toggle', authenticate, async (req, res) => {
    try {
        let habit;
        
        if (isConnected) {
            habit = await Habit.findOne({ _id: req.params.id, userId: req.userId });
        } else {
            habit = memoryHabits.get(req.params.id);
        }
        
        if (!habit || habit.userId !== req.userId) {
            return res.status(404).json({ error: 'Habit not found' });
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Find today's record
        const todayRecord = habit.completedDates.find(record => {
            const recordDate = new Date(record.date);
            recordDate.setHours(0, 0, 0, 0);
            return recordDate.getTime() === today.getTime();
        });

        if (todayRecord) {
            // Toggle completion
            todayRecord.completed = !todayRecord.completed;
            
            if (todayRecord.completed) {
                habit.streak += 1;
            } else {
                habit.streak = Math.max(0, habit.streak - 1);
            }
        } else {
            // Add new completion record
            habit.completedDates.push({
                date: today,
                completed: true
            });
            habit.streak += 1;
        }

        if (isConnected) {
            await habit.save();
        } else {
            memoryHabits.set(req.params.id, habit);
        }
        
        res.json(habit);
    } catch (error) {
        console.error('Toggle habit error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete habit
app.delete('/api/habits/:id', authenticate, async (req, res) => {
    try {
        let deleted = false;
        
        if (isConnected) {
            const habit = await Habit.findOneAndDelete({ _id: req.params.id, userId: req.userId });
            deleted = !!habit;
        } else {
            const habit = memoryHabits.get(req.params.id);
            if (habit && habit.userId === req.userId) {
                memoryHabits.delete(req.params.id);
                deleted = true;
            }
        }
        
        if (!deleted) {
            return res.status(404).json({ error: 'Habit not found' });
        }
        
        res.json({ success: true, message: 'Habit deleted' });
    } catch (error) {
        console.error('Delete habit error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Analytics API
app.get('/api/analytics', authenticate, async (req, res) => {
    try {
        let habits;
        
        if (isConnected) {
            habits = await Habit.find({ userId: req.userId });
        } else {
            habits = Array.from(memoryHabits.values())
                .filter(h => h.userId === req.userId);
            
            if (habits.length === 0) {
                habits = demoHabits.map(h => ({
                    ...h,
                    userId: req.userId
                }));
            }
        }
        
        // Weekly data
        const weeklyData = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            date.setHours(0, 0, 0, 0);
            
            const completions = habits.filter(habit => 
                habit.completedDates.some(record => {
                    const recordDate = new Date(record.date);
                    recordDate.setHours(0, 0, 0, 0);
                    return recordDate.getTime() === date.getTime() && record.completed;
                })
            ).length;
            
            weeklyData.push({
                day: date.toLocaleDateString('en-US', { weekday: 'short' }),
                completions
            });
        }

        // Category distribution
        const categoryData = {};
        habits.forEach(habit => {
            categoryData[habit.category] = (categoryData[habit.category] || 0) + 
                habit.completedDates.filter(d => d.completed).length;
        });

        res.json({
            weeklyData,
            categoryData,
            totalCompletions: habits.reduce((sum, habit) => 
                sum + habit.completedDates.filter(d => d.completed).length, 0),
            successRate: habits.length > 0 ? 
                Math.round((habits.filter(h => h.streak > 0).length / habits.length) * 100) : 0
        });
    } catch (error) {
        console.error('Analytics error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Health check endpoint for Vercel
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        database: isConnected ? 'connected' : 'disconnected',
        uptime: process.uptime()
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

// For Vercel, we need to export the app
module.exports = app;

// Only start server if not in Vercel environment
if (require.main === module) {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`🚀 Server running at http://localhost:${PORT}`);
        console.log('📋 Available Routes:');
        console.log(`   Home:        http://localhost:${PORT}/`);
        console.log(`   Login:       http://localhost:${PORT}/login`);
        console.log(`   Register:    http://localhost:${PORT}/register`);
        console.log(`   Dashboard:   http://localhost:${PORT}/dashboard`);
        console.log('\n✅ System ready!');
    });
}