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

// GET /categories - List all categories
router.get('/', async (req, res) => {
  try {
    const result = await db.query(`
      SELECT c.*, COUNT(b.id) as book_count 
      FROM categories c 
      LEFT JOIN books b ON c.id = b.category_id 
      GROUP BY c.id 
      ORDER BY c.name
    `);

    res.render('categories/index', {
      title: 'Categories',
      categories: result.rows
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to fetch categories',
      statusCode: 500
    });
  }
});

// GET /categories/new - Show create category form
router.get('/new', (req, res) => {
  res.render('categories/form', {
    title: 'Add New Category',
    category: {},
    errors: []
  });
});

// GET /categories/:id - View single category
router.get('/:id', async (req, res) => {
  try {
    const categoryId = parseInt(req.params.id);
    
    // Get category details
    const categoryResult = await db.query('SELECT * FROM categories WHERE id = $1', [categoryId]);
    
    if (categoryResult.rows.length === 0) {
      return res.status(404).render('error', {
        title: 'Category Not Found',
        error: 'The category you are looking for does not exist.',
        statusCode: 404
      });
    }

    // Get books in this category
    const booksResult = await db.query(`
      SELECT b.*, STRING_AGG(a.first_name || ' ' || a.last_name, ', ') as authors
      FROM books b
      LEFT JOIN book_authors ba ON b.id = ba.book_id
      LEFT JOIN authors a ON ba.author_id = a.id
      WHERE b.category_id = $1
      GROUP BY b.id
      ORDER BY b.title
    `, [categoryId]);

    res.render('categories/show', {
      title: categoryResult.rows[0].name,
      category: categoryResult.rows[0],
      books: booksResult.rows
    });

  } catch (error) {
    console.error('Error fetching category:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to fetch category details',
      statusCode: 500
    });
  }
});

// POST /categories - Create new category
router.post('/', [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required')
    .isLength({ max: 100 })
    .withMessage('Category name must be less than 100 characters'),
  body('description')
    .trim()
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Description must be less than 1000 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
      return res.render('categories/form', {
        title: 'Add New Category',
        category: req.body,
        errors: errors.array()
      });
    }

    const { name, description } = req.body;

    await db.query(
      'INSERT INTO categories (name, description) VALUES ($1, $2)',
      [name, description || null]
    );

    res.redirect('/categories');

  } catch (error) {
    console.error('Error creating category:', error);
    
    if (error.code === '23505') { // Unique constraint violation
      return res.render('categories/form', {
        title: 'Add New Category',
        category: req.body,
        errors: [{ msg: 'A category with this name already exists' }]
      });
    }

    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to create category',
      statusCode: 500
    });
  }
});

// GET /categories/:id/edit - Show edit category form
router.get('/:id/edit', async (req, res) => {
  try {
    const categoryId = parseInt(req.params.id);
    const result = await db.query('SELECT * FROM categories WHERE id = $1', [categoryId]);
    
    if (result.rows.length === 0) {
      return res.status(404).render('error', {
        title: 'Category Not Found',
        error: 'The category you are trying to edit does not exist.',
        statusCode: 404
      });
    }

    res.render('categories/form', {
      title: 'Edit Category',
      category: result.rows[0],
      errors: []
    });

  } catch (error) {
    console.error('Error fetching category for edit:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to fetch category for editing',
      statusCode: 500
    });
  }
});

// PUT /categories/:id - Update category
router.put('/:id', [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required')
    .isLength({ max: 100 })
    .withMessage('Category name must be less than 100 characters'),
  body('description')
    .trim()
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Description must be less than 1000 characters')
], checkAdminPassword, async (req, res) => {
  try {
    const categoryId = parseInt(req.params.id);
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
      return res.render('categories/form', {
        title: 'Edit Category',
        category: { ...req.body, id: categoryId },
        errors: errors.array()
      });
    }

    const { name, description } = req.body;

    const result = await db.query(
      'UPDATE categories SET name = $1, description = $2 WHERE id = $3 RETURNING *',
      [name, description || null, categoryId]
    );

    if (result.rows.length === 0) {
      return res.status(404).render('error', {
        title: 'Category Not Found',
        error: 'The category you are trying to update does not exist.',
        statusCode: 404
      });
    }

    res.redirect(`/categories/${categoryId}`);

  } catch (error) {
    console.error('Error updating category:', error);
    
    if (error.code === '23505') { // Unique constraint violation
      return res.render('categories/form', {
        title: 'Edit Category',
        category: { ...req.body, id: req.params.id },
        errors: [{ msg: 'A category with this name already exists' }]
      });
    }

    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to update category',
      statusCode: 500
    });
  }
});

// DELETE /categories/:id - Delete category
router.delete('/:id', checkAdminPassword, async (req, res) => {
  try {
    const categoryId = parseInt(req.params.id);

    // Check if category has books
    const booksCheck = await db.query('SELECT COUNT(*) as count FROM books WHERE category_id = $1', [categoryId]);
    
    if (parseInt(booksCheck.rows[0].count) > 0) {
      return res.status(400).render('error', {
        title: 'Cannot Delete Category',
        error: 'This category cannot be deleted because it contains books. Please remove or reassign all books first.',
        statusCode: 400
      });
    }

    const result = await db.query('DELETE FROM categories WHERE id = $1 RETURNING *', [categoryId]);

    if (result.rows.length === 0) {
      return res.status(404).render('error', {
        title: 'Category Not Found',
        error: 'The category you are trying to delete does not exist.',
        statusCode: 404
      });
    }

    res.redirect('/categories');

  } catch (error) {
    console.error('Error deleting category:', error);
    res.status(500).render('error', {
      title: 'Database Error',
      error: 'Unable to delete category',
      statusCode: 500
    });
  }
});

module.exports = router;