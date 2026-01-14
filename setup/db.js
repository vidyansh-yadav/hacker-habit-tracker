// setup-db.js
const mongoose = require('mongoose');
require('dotenv').config();

async function setupDatabase() {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/habit-tracker';
    console.log('Connecting to MongoDB...');
    
    await mongoose.connect(uri, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    
    console.log('✅ MongoDB connected successfully!');
    console.log('✅ Database setup complete!');
    console.log('✅ Now you can run: npm run dev');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    console.log('\n📋 Please install MongoDB or use MongoDB Atlas:');
    console.log('1. Install MongoDB locally OR');
    console.log('2. Create free cluster at: https://cloud.mongodb.com');
    console.log('3. Update .env file with your connection string');
    process.exit(1);
  }
}

setupDatabase();