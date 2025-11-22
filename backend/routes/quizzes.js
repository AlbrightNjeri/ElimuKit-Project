// backend/routes/quizzes.js
const express = require('express');
const router = express.Router();
const admin = require('../config/firebase');
const db = admin.firestore();

// Create quiz
router.post('/', async (req, res) => {
  try {
    const { teacherId, title, subject, classLevel, questions } = req.body;
    
    const quizRef = await db.collection('quizzes').add({
      teacherId,
      title,
      subject,
      classLevel,
      questions: questions || [],
      attempts: 0,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    res.json({ success: true, quizId: quizRef.id });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get all quizzes
router.get('/', async (req, res) => {
  try {
    const { subject, classLevel, limit = 50 } = req.query;
    let query = db.collection('quizzes');
    
    if (subject) query = query.where('subject', '==', subject);
    if (classLevel) query = query.where('classLevel', '==', classLevel);
    
    const snapshot = await query.limit(parseInt(limit)).get();
    const quizzes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    
    res.json({ success: true, quizzes });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

// =====================================================