// backend/routes/books.js
const express = require('express');
const router = express.Router();
const admin = require('../config/firebase');
const multer = require('multer');
const db = admin.firestore();
const storage = admin.storage();

const upload = multer({ storage: multer.memoryStorage() });

// Upload book
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    const { publisherId, title, category, description } = req.body;
    const file = req.file;
    
    if (!file) {
      return res.status(400).json({ success: false, message: 'File required' });
    }
    
    // Upload to Firebase Storage
    const bucket = storage.bucket();
    const blob = bucket.file(`books/${Date.now()}_${file.originalname}`);
    const blobStream = blob.createWriteStream({
      metadata: { contentType: file.mimetype }
    });
    
    blobStream.on('error', (error) => {
      res.status(500).json({ success: false, message: error.message });
    });
    
    blobStream.on('finish', async () => {
      const publicUrl = `https://storage.googleapis.com/${bucket.name}/${blob.name}`;
      
      // Save to Firestore
      const bookRef = await db.collection('books').add({
        publisherId,
        title,
        category,
        description,
        fileUrl: publicUrl,
        fileName: file.originalname,
        downloads: 0,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      
      res.json({ success: true, bookId: bookRef.id, url: publicUrl });
    });
    
    blobStream.end(file.buffer);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get all books
router.get('/', async (req, res) => {
  try {
    const { category, publisherId, limit = 50 } = req.query;
    let query = db.collection('books');
    
    if (category) query = query.where('category', '==', category);
    if (publisherId) query = query.where('publisherId', '==', publisherId);
    
    const snapshot = await query.limit(parseInt(limit)).get();
    const books = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    
    res.json({ success: true, books });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

// =====================================================