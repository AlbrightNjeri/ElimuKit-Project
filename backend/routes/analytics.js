// backend/routes/analytics.js
const express = require('express');
const router = express.Router();
const admin = require('../config/firebase');
const db = admin.firestore();

// Get user analytics
router.get('/user/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    
    // Get lessons created (for teachers)
    const lessonsSnapshot = await db.collection('lessons')
      .where('teacherId', '==', uid)
      .get();
    
    // Get books uploaded (for publishers)
    const booksSnapshot = await db.collection('books')
      .where('publisherId', '==', uid)
      .get();
    
    let totalViews = 0;
    let totalLikes = 0;
    
    lessonsSnapshot.docs.forEach(doc => {
      const data = doc.data();
      totalViews += data.views || 0;
      totalLikes += data.likes || 0;
    });
    
    res.json({
      success: true,
      analytics: {
        totalLessons: lessonsSnapshot.size,
        totalBooks: booksSnapshot.size,
        totalViews,
        totalLikes
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;