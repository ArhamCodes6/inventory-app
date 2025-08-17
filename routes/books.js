const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

// Middleware to check admin password for destructive actions
const checkAdminPassword = (req, res, next) => {
  const { adminPassword } = req.body;
  if (adminPassword !== process.env.ADMIN_PASSWORD) {
    return res.status(403).render('error', {
      title: 'Access Denied',
      error: 'Invalid admin password. Access denied.',
      statusCode: 403
    });
  }
  next();
};

// DELETE /books/:id - Delete book
router.delete('/:id', checkAdminPassword, async (req, res) => {
  try {
    const bookId = parseInt(req.params.id);

    // First delete book-author relationships
    await db.query('DELETE FROM book_authors WHERE book_id = $1', [bookId]);

    // Then delete the book
    const result = await db.query('DELETE FROM books WHERE id = $1 RETURNING *', [bookId]);

    if (result.rows.length === 0) {
      return res.status(404).render('error', {
        title: 'Book Not Found',
        error: 'The book you are trying to delete does not exist.',
        statusCode: 404
      });
    }

    res.redirect('/books');

  } catch (error) {
    console.error('Error deleting book:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to delete book',
      statusCode: 500
    });
  }
});

// GET /books - List all books with search and filter
router.get('/', async (req, res) => {
  try {
    const { search, category, sort = 'title' } = req.query;
    
    let query = `
      SELECT b.*, c.name as category_name,
             STRING_AGG(a.first_name || ' ' || a.last_name, ', ' ORDER BY a.last_name) as authors
      FROM books b
      LEFT JOIN categories c ON b.category_id = c.id
      LEFT JOIN book_authors ba ON b.id = ba.book_id
      LEFT JOIN authors a ON ba.author_id = a.id
    `;
    
    const conditions = [];
    const params = [];
    
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(b.title ILIKE $${params.length} OR b.description ILIKE $${params.length})`);
    }
    
    if (category && category !== '') {
      params.push(parseInt(category));
      conditions.push(`b.category_id = $${params.length}`);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    
    query += ' GROUP BY b.id, c.name ';
    
    switch (sort) {
      case 'title':
        query += 'ORDER BY b.title';
        break;
      case 'price_asc':
        query += 'ORDER BY b.price ASC';
        break;
      case 'price_desc':
        query += 'ORDER BY b.price DESC';
        break;
      case 'stock_asc':
        query += 'ORDER BY b.stock_quantity ASC';
        break;
      case 'stock_desc':
        query += 'ORDER BY b.stock_quantity DESC';
        break;
      case 'newest':
        query += 'ORDER BY b.created_at DESC';
        break;
      default:
        query += 'ORDER BY b.title';
    }

    const books = await db.query(query, params);
    const categories = await db.query('SELECT * FROM categories ORDER BY name');

    res.render('books/index', {
      title: 'Books',
      books: books.rows,
      categories: categories.rows,
      currentFilters: { search, category, sort }
    });
    
  } catch (error) {
    console.error('Error fetching books:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to fetch books',
      statusCode: 500
    });
  }
});

// GET /books/new - Show create book form
router.get('/new', async (req, res) => {
  try {
    const categories = await db.query('SELECT * FROM categories ORDER BY name');
    const authors = await db.query('SELECT * FROM authors ORDER BY last_name, first_name');
    
    res.render('books/form', {
      title: 'Add New Book',
      book: {},
      categories: categories.rows,
      authors: authors.rows,
      selectedAuthors: [],
      errors: []
    });
  } catch (error) {
    console.error('Error loading book form:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to load book form',
      statusCode: 500
    });
  }
});

// GET /books/:id - View single book
router.get('/:id', async (req, res) => {
  try {
    const bookId = parseInt(req.params.id);
    
    const bookResult = await db.query(`
      SELECT b.*, c.name as category_name
      FROM books b
      LEFT JOIN categories c ON b.category_id = c.id
      WHERE b.id = $1
    `, [bookId]);
    
    if (bookResult.rows.length === 0) {
      return res.status(404).render('error', {
        title: 'Book Not Found',
        error: 'The book you are looking for does not exist.',
        statusCode: 404
      });
    }

    const authorsResult = await db.query(`
      SELECT a.*
      FROM authors a
      JOIN book_authors ba ON a.id = ba.author_id
      WHERE ba.book_id = $1
      ORDER BY a.last_name, a.first_name
    `, [bookId]);

    const book = bookResult.rows[0];
    
    res.render('books/show', {
      title: book.title,
      book: book,
      authors: authorsResult.rows
    });

  } catch (error) {
    console.error('Error fetching book:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to fetch book details',
      statusCode: 500
    });
  }
});

// POST /books - Create new book
router.post('/', [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 200 }).withMessage('Title must be less than 200 characters'),
  body('isbn').trim().optional().isLength({ max: 17 }).withMessage('ISBN must be less than 17 characters'),
  body('description').trim().optional().isLength({ max: 2000 }).withMessage('Description must be less than 2000 characters'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('stock_quantity').isInt({ min: 0 }).withMessage('Stock quantity must be a non-negative integer'),
  body('category_id').optional().isInt().withMessage('Invalid category selected'),
  body('publication_date').optional().isISO8601().withMessage('Publication date must be a valid date')
], async (req, res) => {
  // ...keep your existing POST route code
});

// GET /books/:id/edit - Show edit book form
router.get('/:id/edit', async (req, res) => {
  // ...keep your existing GET edit route code
});

// PUT /books/:id - Update book
router.put('/:id', [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 200 }).withMessage('Title must be less than 200 characters'),
  body('isbn').trim().optional().isLength({ max: 17 }).withMessage('ISBN must be less than 17 characters'),
  body('description').trim().optional().isLength({ max: 2000 }).withMessage('Description must be less than 2000 characters'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('stock_quantity').isInt({ min: 0 }).withMessage('Stock quantity must be a non-negative integer'),
  body('category_id').optional().isInt().withMessage('Invalid category selected'),
  body('publication_date').optional().isISO8601().withMessage('Publication date must be a valid date')
], checkAdminPassword, async (req, res) => {
  // ...keep your existing PUT route code
});

module.exports = router;
