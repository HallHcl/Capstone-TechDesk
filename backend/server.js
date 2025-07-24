const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env.local') });

const authRoutes = require('./routes/auth');
const ticketRoutes = require('./routes/tickets');
const ebookRoutes = require('./routes/ebooks');
const newsRoutes = require('./routes/news');
const userRoutes = require('./routes/users');
const announcementRoutes = require('./routes/announcements');
const siteContentRoutes = require('./routes/siteContent');
const staffRoutes = require('./routes/staff');

const app = express();
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT) || 5000;
const mongoUri = process.env.MONGODB_URI;

app.use(express.json());
app.use(cors());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.get('/api/health', async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ status: 'degraded', mongodb: 'disconnected' });
  }
  try {
    await mongoose.connection.db.admin().ping();
    return res.status(200).json({ status: 'ok', mongodb: 'connected' });
  } catch (err) {
    return res.status(503).json({ status: 'degraded', mongodb: 'ping_failed' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/admin/users', userRoutes);
app.use('/api', ebookRoutes);
app.use('/api', announcementRoutes);
app.use('/api', siteContentRoutes);
app.use('/api', staffRoutes);

if (require.main === module) {
  if (!mongoUri || !process.env.JWT_SECRET) {
    console.error('Missing required config in backend/.env.local (MONGODB_URI, JWT_SECRET)');
    process.exit(1);
  }

  mongoose
    .connect(mongoUri)
    .then(() => {
      console.log('MongoDB connected (local)');
      app.listen(port, host, () => {
        console.log(`Server running on http://${host}:${port}`);
      });
    })
    .catch((err) => {
      console.error('MongoDB connection error:', err.message);
      process.exit(1);
    });
}

module.exports = app;
