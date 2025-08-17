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

// GET /authors - List all authors
router.get('/', async (req, res) => {
  try {
    const result = await db.query(`
      SELECT a.*, COUNT(ba.book_id) as book_count 
      FROM authors a 
      LEFT JOIN book_authors ba ON a.id = ba.author_id 
      GROUP BY a.id 
      ORDER BY a.last_name, a.first_name
    `);

    res.render('authors/index', {
      title: 'Authors',
      authors: result.rows
    });
  } catch (error) {
    console.error('Error fetching authors:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to fetch authors',
      statusCode: 500
    });
  }
});

// GET /authors/new - Show create author form
router.get('/new', (req, res) => {
  res.render('authors/form', {
    title: 'Add New Author',
    author: {},
    errors: []
  });
});

// GET /authors/:id - View single author
router.get('/:id', async (req, res) => {
  try {
    const authorId = parseInt(req.params.id);
    
    // Get author details
    const authorResult = await db.query('SELECT * FROM authors WHERE id = $1', [authorId]);
    
    if (authorResult.rows.length === 0) {
      return res.status(404).render('error', {
        title: 'Author Not Found',
        error: 'The author you are looking for does not exist.',
        statusCode: 404
      });
    }

    // Get books by this author
    const booksResult = await db.query(`
      SELECT b.*, c.name as category_name
      FROM books b
      JOIN book_authors ba ON b.id = ba.book_id
      LEFT JOIN categories c ON b.category_id = c.id
      WHERE ba.author_id = $1
      ORDER BY b.publication_date DESC
    `, [authorId]);

    const author = authorResult.rows[0];
    
    res.render('authors/show', {
      title: `${author.first_name} ${author.last_name}`,
      author: author,
      books: booksResult.rows
    });

  } catch (error) {
    console.error('Error fetching author:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to fetch author details',
      statusCode: 500
    });
  }
});

// POST /authors - Create new author
router.post('/', [
  body('first_name')
    .trim()
    .notEmpty()
    .withMessage('First name is required')
    .isLength({ max: 50 })
    .withMessage('First name must be less than 50 characters'),
  body('last_name')
    .trim()
    .notEmpty()
    .withMessage('Last name is required')
    .isLength({ max: 50 })
    .withMessage('Last name must be less than 50 characters'),
  body('biography')
    .trim()
    .optional()
    .isLength({ max: 2000 })
    .withMessage('Biography must be less than 2000 characters'),
  body('birth_date')
    .optional()
    .isISO8601()
    .withMessage('Birth date must be a valid date')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
      return res.render('authors/form', {
        title: 'Add New Author',
        author: req.body,
        errors: errors.array()
      });
    }

    const { first_name, last_name, biography, birth_date } = req.body;

    await db.query(
      'INSERT INTO authors (first_name, last_name, biography, birth_date) VALUES ($1, $2, $3, $4)',
      [first_name, last_name, biography || null, birth_date || null]
    );

    res.redirect('/authors');

  } catch (error) {
    console.error('Error creating author:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to create author',
      statusCode: 500
    });
  }
});

// GET /authors/:id/edit - Show edit author form
router.get('/:id/edit', async (req, res) => {
  try {
    const authorId = parseInt(req.params.id);
    const result = await db.query('SELECT * FROM authors WHERE id = $1', [authorId]);
    
    if (result.rows.length === 0) {
      return res.status(404).render('error', {
        title: 'Author Not Found',
        error: 'The author you are trying to edit does not exist.',
        statusCode: 404
      });
    }

    // Format date for form input
    const author = result.rows[0];
    if (author.birth_date) {
      author.birth_date = author.birth_date.toISOString().split('T')[0];
    }

    res.render('authors/form', {
      title: 'Edit Author',
      author: author,
      errors: []
    });

  } catch (error) {
    console.error('Error fetching author for edit:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to fetch author for editing',
      statusCode: 500
    });
  }
});

// PUT /authors/:id - Update author
router.put('/:id', [
  body('first_name')
    .trim()
    .notEmpty()
    .withMessage('First name is required')
    .isLength({ max: 50 })
    .withMessage('First name must be less than 50 characters'),
  body('last_name')
    .trim()
    .notEmpty()
    .withMessage('Last name is required')
    .isLength({ max: 50 })
    .withMessage('Last name must be less than 50 characters'),
  body('biography')
    .trim()
    .optional()
    .isLength({ max: 2000 })
    .withMessage('Biography must be less than 2000 characters'),
  body('birth_date')
    .optional()
    .isISO8601()
    .withMessage('Birth date must be a valid date')
], checkAdminPassword, async (req, res) => {
  try {
    const authorId = parseInt(req.params.id);
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
      return res.render('authors/form', {
        title: 'Edit Author',
        author: { ...req.body, id: authorId },
        errors: errors.array()
      });
    }

    const { first_name, last_name, biography, birth_date } = req.body;

    const result = await db.query(
      'UPDATE authors SET first_name = $1, last_name = $2, biography = $3, birth_date = $4 WHERE id = $5 RETURNING *',
      [first_name, last_name, biography || null, birth_date || null, authorId]
    );

    if (result.rows.length === 0) {
      return res.status(404).render('error', {
        title: 'Author Not Found',
        error: 'The author you are trying to update does not exist.',
        statusCode: 404
      });
    }

    res.redirect(`/authors/${authorId}`);

  } catch (error) {
    console.error('Error updating author:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to update author',
      statusCode: 500
    });
  }
});

// DELETE /authors/:id - Delete author
router.delete('/:id', checkAdminPassword, async (req, res) => {
  try {
    const authorId = parseInt(req.params.id);

    // Check if author has books
    const booksCheck = await db.query('SELECT COUNT(*) as count FROM book_authors WHERE author_id = $1', [authorId]);
    
    if (parseInt(booksCheck.rows[0].count) > 0) {
      return res.status(400).render('error', {
        title: 'Cannot Delete Author',
        error: 'This author cannot be deleted because they have books associated with them. Please remove all book associations first.',
        statusCode: 400
      });
    }

    const result = await db.query('DELETE FROM authors WHERE id = $1 RETURNING *', [authorId]);

    if (result.rows.length === 0) {
      return res.status(404).render('error', {
        title: 'Author Not Found',
        error: 'The author you are trying to delete does not exist.',
        statusCode: 404
      });
    }

    res.redirect('/authors');

  } catch (error) {
    console.error('Error deleting author:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to delete author',
      statusCode: 500
    });
  }
});

module.exports = router;