const path = require('path');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env.local') });

const User = require('./models/User');

function assertLocalMongoUri(uri) {
  if (!uri) {
    throw new Error('Missing MONGODB_URI in backend/.env.local');
  }
  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error('Invalid MONGODB_URI format');
  }
  if (!['127.0.0.1', 'localhost'].includes(parsed.hostname)) {
    throw new Error('Refusing to seed non-local MongoDB host');
  }
}

async function upsertDemoAccount({ defaultId, username, password, role }) {
  if (!username || !password) {
    throw new Error(`Missing demo credentials for role=${role} in backend/.env.local`);
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const existingByUsername = await User.findOne({ username });

  if (existingByUsername) {
    existingByUsername.password = hashedPassword;
    existingByUsername.role = role;
    await existingByUsername.save();
    return existingByUsername;
  }

  let assignedId = defaultId;
  while (await User.findOne({ id: assignedId })) {
    assignedId += 1;
  }

  return User.create({
    id: assignedId,
    username,
    password: hashedPassword,
    role,
  });
}

async function seedDemoUsers() {
  const mongoUri = process.env.MONGODB_URI;
  assertLocalMongoUri(mongoUri);

  await mongoose.connect(mongoUri);
  try {
    const demoUser = await upsertDemoAccount({
      defaultId: 100001,
      username: (process.env.DEMO_USER_USERNAME || 'demo_user').trim(),
      password: process.env.DEMO_USER_PASSWORD,
      role: 'user',
    });

    const demoAdmin = await upsertDemoAccount({
      defaultId: 100002,
      username: (process.env.DEMO_ADMIN_USERNAME || 'demo_admin').trim(),
      password: process.env.DEMO_ADMIN_PASSWORD,
      role: 'admin',
    });

    console.log(`Seeded demo account: username=${demoUser.username} role=${demoUser.role} userId=${demoUser.id}`);
    console.log(`Seeded demo account: username=${demoAdmin.username} role=${demoAdmin.role} userId=${demoAdmin.id}`);
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  seedDemoUsers().catch((err) => {
    console.error('Seed error:', err.message);
    process.exit(1);
  });
}

module.exports = { seedDemoUsers };
