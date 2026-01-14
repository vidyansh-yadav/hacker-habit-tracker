const express = require('express');
const router = express.Router();
const Habit = require('../models/Habit');
const auth = require('../middleware/auth');

// Get all habits for user
router.get('/', auth.verifyToken, async (req, res) => {
  try {
    const habits = await Habit.find({ userId: req.userId });
    res.json(habits);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Create new habit
router.post('/', auth.verifyToken, async (req, res) => {
  try {
    const { name, description, frequency, color } = req.body;
    
    const habit = new Habit({
      userId: req.userId,
      name,
      description,
      frequency,
      color: color || '#00ff00'
    });

    await habit.save();
    res.status(201).json(habit);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update habit
router.put('/:id', auth.verifyToken, async (req, res) => {
  try {
    const { name, description, frequency, color } = req.body;
    
    const habit = await Habit.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { name, description, frequency, color },
      { new: true }
    );

    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }

    res.json(habit);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Toggle habit completion for today
router.post('/:id/toggle', auth.verifyToken, async (req, res) => {
  try {
    const habit = await Habit.findOne({ _id: req.params.id, userId: req.userId });
    
    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Find today's completion record
    const todayRecord = habit.completedDates.find(record => {
      const recordDate = new Date(record.date);
      return recordDate >= today && recordDate < tomorrow;
    });

    if (todayRecord) {
      // Toggle completion
      todayRecord.completed = !todayRecord.completed;
      
      if (todayRecord.completed) {
        habit.streak += 1;
        habit.lastCompleted = new Date();
      } else {
        habit.streak = Math.max(0, habit.streak - 1);
      }
    } else {
      // Create new completion record
      habit.completedDates.push({
        date: today,
        completed: true
      });
      habit.streak += 1;
      habit.lastCompleted = new Date();
    }

    await habit.save();
    res.json(habit);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete habit
router.delete('/:id', auth.verifyToken, async (req, res) => {
  try {
    const habit = await Habit.findOneAndDelete({ 
      _id: req.params.id, 
      userId: req.userId 
    });

    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }

    res.json({ message: 'Habit deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;