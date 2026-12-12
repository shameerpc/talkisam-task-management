import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/talkisam_erp';

// Demo defaults keep the assessment flow working. Override them in production
// with ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME environment variables.
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@talkisam.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '123456';
const ADMIN_NAME = process.env.ADMIN_NAME || 'Admin Demo';

const seedAdmin = async () => {
  try {
    await mongoose.connect(MONGO_URI);

    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 10);

    const admin = await User.findOneAndUpdate(
      { email: ADMIN_EMAIL.toLowerCase() },
      {
        name: ADMIN_NAME,
        email: ADMIN_EMAIL.toLowerCase(),
        password: hashedPassword,
        role: 'admin'
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );

    console.log(`Admin seeded successfully: ${admin.email}`);
    process.exit(0);
  } catch (err) {
    console.error('Admin seed failed:', err.message);
    process.exit(1);
  }
};

seedAdmin();