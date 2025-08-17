const express = require('express');
const router = express.Router();
const db = require('../config/database');

// Home page - Dashboard with statistics
router.get('/', async (req, res) => {
  try {
    // Get statistics
    const totalBooks = await db.query('SELECT COUNT(*) as count FROM books');
    const totalAuthors = await db.query('SELECT COUNT(*) as count FROM authors');
    const totalCategories = await db.query('SELECT COUNT(*) as count FROM categories');
    const totalStock = await db.query('SELECT SUM(stock_quantity) as total FROM books');
    const totalValue = await db.query('SELECT SUM(price * stock_quantity) as total FROM books');

    // Get recent books
    const recentBooks = await db.query(`
      SELECT b.id, b.title, b.price, b.stock_quantity, c.name as category,
             STRING_AGG(a.first_name || ' ' || a.last_name, ', ') as authors
      FROM books b
      LEFT JOIN categories c ON b.category_id = c.id
      LEFT JOIN book_authors ba ON b.id = ba.book_id
      LEFT JOIN authors a ON ba.author_id = a.id
      GROUP BY b.id, b.title, b.price, b.stock_quantity, c.name
      ORDER BY b.created_at DESC
      LIMIT 5
    `);

    // Get low stock books (less than 10 items)
    const lowStockBooks = await db.query(`
      SELECT b.id, b.title, b.stock_quantity,
             STRING_AGG(a.first_name || ' ' || a.last_name, ', ') as authors
      FROM books b
      LEFT JOIN book_authors ba ON b.id = ba.book_id
      LEFT JOIN authors a ON ba.author_id = a.id
      WHERE b.stock_quantity < 10
      GROUP BY b.id, b.title, b.stock_quantity
      ORDER BY b.stock_quantity ASC
      LIMIT 5
    `);

    res.render('index', {
      title: 'Bookstore Inventory Dashboard',
      stats: {
        totalBooks: totalBooks.rows[0].count,
        totalAuthors: totalAuthors.rows[0].count,
        totalCategories: totalCategories.rows[0].count,
        totalStock: totalStock.rows[0].total || 0,
        totalValue: parseFloat(totalValue.rows[0].total || 0).toFixed(2)
      },
      recentBooks: recentBooks.rows,
      lowStockBooks: lowStockBooks.rows
    });

  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to load dashboard data',
      statusCode: 500
    });
  }
});

module.exports = router;