require('dotenv').config();
const db = require('../config/database');

const seedData = async () => {
  try {
    console.log('🌱 Seeding database with sample data...');

    // Clear existing data (in correct order due to foreign key constraints)
    await db.query('DELETE FROM book_authors');
    await db.query('DELETE FROM books');
    await db.query('DELETE FROM authors');
    await db.query('DELETE FROM categories');

    // Reset sequences
    await db.query('ALTER SEQUENCE categories_id_seq RESTART WITH 1');
    await db.query('ALTER SEQUENCE authors_id_seq RESTART WITH 1');
    await db.query('ALTER SEQUENCE books_id_seq RESTART WITH 1');

    // Insert Categories
    const categories = [
      { name: 'Fiction', description: 'Imaginative and narrative literature' },
      { name: 'Non-Fiction', description: 'Factual and informative books' },
      { name: 'Science Fiction', description: 'Futuristic and speculative fiction' },
      { name: 'Mystery', description: 'Crime and detective stories' },
      { name: 'Romance', description: 'Love stories and romantic fiction' },
      { name: 'Biography', description: 'Life stories of real people' },
      { name: 'History', description: 'Historical events and periods' },
      { name: 'Technology', description: 'Technology and computer science books' }
    ];

    for (const category of categories) {
      await db.query(
        'INSERT INTO categories (name, description) VALUES ($1, $2)',
        [category.name, category.description]
      );
    }
    console.log('✅ Categories seeded');

    // Insert Authors
    const authors = [
      { first_name: 'George', last_name: 'Orwell', biography: 'English novelist and journalist known for his dystopian novels.', birth_date: '1903-06-25' },
      { first_name: 'J.K.', last_name: 'Rowling', biography: 'British author best known for the Harry Potter series.', birth_date: '1965-07-31' },
      { first_name: 'Stephen', last_name: 'King', biography: 'American author known for horror, supernatural fiction, and suspense.', birth_date: '1947-09-21' },
      { first_name: 'Agatha', last_name: 'Christie', biography: 'English writer known for detective novels featuring Hercule Poirot and Miss Marple.', birth_date: '1890-09-15' },
      { first_name: 'Isaac', last_name: 'Asimov', biography: 'American writer and professor of biochemistry, known for science fiction works.', birth_date: '1920-01-02' },
      { first_name: 'Jane', last_name: 'Austen', biography: 'English novelist known for romantic fiction set among the landed gentry.', birth_date: '1775-12-16' },
      { first_name: 'Ernest', last_name: 'Hemingway', biography: 'American novelist, short-story writer, and journalist.', birth_date: '1899-07-21' },
      { first_name: 'Harper', last_name: 'Lee', biography: 'American novelist widely known for To Kill a Mockingbird.', birth_date: '1926-04-28' }
    ];

    for (const author of authors) {
      await db.query(
        'INSERT INTO authors (first_name, last_name, biography, birth_date) VALUES ($1, $2, $3, $4)',
        [author.first_name, author.last_name, author.biography, author.birth_date]
      );
    }
    console.log('✅ Authors seeded');

    // Insert Books
    const books = [
      { title: '1984', isbn: '978-0-452-28423-4', description: 'A dystopian social science fiction novel.', publication_date: '1949-06-08', price: 12.99, stock_quantity: 50, category_id: 1 },
      { title: 'Animal Farm', isbn: '978-0-452-28424-1', description: 'An allegorical novella about farm animals.', publication_date: '1945-08-17', price: 10.99, stock_quantity: 35, category_id: 1 },
      { title: 'Harry Potter and the Philosopher\'s Stone', isbn: '978-0-7475-3269-9', description: 'The first novel in the Harry Potter series.', publication_date: '1997-06-26', price: 15.99, stock_quantity: 25, category_id: 1 },
      { title: 'The Shining', isbn: '978-0-385-12167-5', description: 'A horror novel about a haunted hotel.', publication_date: '1977-01-28', price: 13.99, stock_quantity: 30, category_id: 1 },
      { title: 'Murder on the Orient Express', isbn: '978-0-00-816494-5', description: 'A detective novel featuring Hercule Poirot.', publication_date: '1934-01-01', price: 11.99, stock_quantity: 20, category_id: 4 },
      { title: 'Foundation', isbn: '978-0-553-29335-0', description: 'A science fiction novel about psychohistory.', publication_date: '1951-05-01', price: 14.99, stock_quantity: 15, category_id: 3 },
      { title: 'Pride and Prejudice', isbn: '978-0-14-143951-8', description: 'A romantic novel about Elizabeth Bennet.', publication_date: '1813-01-28', price: 9.99, stock_quantity: 40, category_id: 5 },
      { title: 'The Old Man and the Sea', isbn: '978-0-684-80122-3', description: 'A short novel about an aging Cuban fisherman.', publication_date: '1952-09-01', price: 8.99, stock_quantity: 25, category_id: 1 },
      { title: 'To Kill a Mockingbird', isbn: '978-0-06-112008-4', description: 'A novel about racial injustice in the American South.', publication_date: '1960-07-11', price: 12.99, stock_quantity: 45, category_id: 1 }
    ];

    for (const book of books) {
      await db.query(
        'INSERT INTO books (title, isbn, description, publication_date, price, stock_quantity, category_id) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [book.title, book.isbn, book.description, book.publication_date, book.price, book.stock_quantity, book.category_id]
      );
    }
    console.log('✅ Books seeded');

    // Insert Book-Author relationships
    const bookAuthors = [
      { book_id: 1, author_id: 1 }, // 1984 - George Orwell
      { book_id: 2, author_id: 1 }, // Animal Farm - George Orwell
      { book_id: 3, author_id: 2 }, // Harry Potter - J.K. Rowling
      { book_id: 4, author_id: 3 }, // The Shining - Stephen King
      { book_id: 5, author_id: 4 }, // Murder on Orient Express - Agatha Christie
      { book_id: 6, author_id: 5 }, // Foundation - Isaac Asimov
      { book_id: 7, author_id: 6 }, // Pride and Prejudice - Jane Austen
      { book_id: 8, author_id: 7 }, // Old Man and Sea - Hemingway
      { book_id: 9, author_id: 8 }  // To Kill a Mockingbird - Harper Lee
    ];

    for (const relation of bookAuthors) {
      await db.query(
        'INSERT INTO book_authors (book_id, author_id) VALUES ($1, $2)',
        [relation.book_id, relation.author_id]
      );
    }
    console.log('✅ Book-Author relationships seeded');

    console.log('🎉 Database seeded successfully!');
    process.exit(0);

  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  }
};

seedData();