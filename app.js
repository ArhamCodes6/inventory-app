require('dotenv').config();
const express = require('express');
const path = require('path');
const methodOverride = require('method-override');

// Import routes
const indexRoutes = require('./routes/index');
const categoryRoutes = require('./routes/categories');
const authorRoutes = require('./routes/authors');
const bookRoutes = require('./routes/books');

const app = express();
const PORT = process.env.PORT || 3000;

// View engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/', indexRoutes);
app.use('/categories', categoryRoutes);
app.use('/authors', authorRoutes);
app.use('/books', bookRoutes);

// 404 Error handler
app.use((req, res) => {
  res.status(404).render('error', {
    title: '404 - Page Not Found',
    error: 'The page you are looking for does not exist.',
    statusCode: 404
  });
});

// General error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).render('error', {
    title: '500 - Server Error',
    error: 'Something went wrong on our end. Please try again later.',
    statusCode: 500
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Bookstore Inventory Server running on http://localhost:${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV}`);
});

module.exports = app;