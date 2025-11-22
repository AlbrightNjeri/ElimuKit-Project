// backend/routes/lessons.js
const express = require('express');
const router = express.Router();
const admin = require('../config/firebase');
const db = admin.firestore();

// Create lesson
router.post('/', async (req, res) => {
  try {
    const { teacherId, title, subject, classLevel, content, description } = req.body;
    
    if (!teacherId || !title || !subject || !classLevel) {
      return res.status(400).json({
        success: false,
        message: 'Teacher ID, title, subject, and class level are required'
      });
    }
    
    const lessonRef = await db.collection('lessons').add({
      teacherId,
      title,
      subject,
      classLevel,
      content: content || '',
      description: description || '',
      views: 0,
      likes: 0,
      status: 'published',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    res.json({ 
      success: true, 
      lessonId: lessonRef.id,
      message: 'Lesson created successfully'
    });
  } catch (error) {
    console.error('Create Lesson Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get all lessons
router.get('/', async (req, res) => {
  try {
    const { subject, classLevel, teacherId, limit = 50 } = req.query;
    
    let query = db.collection('lessons');
    
    if (subject) {
      query = query.where('subject', '==', subject);
    }
    if (classLevel) {
      query = query.where('classLevel', '==', classLevel);
    }
    if (teacherId) {
      query = query.where('teacherId', '==', teacherId);
    }
    
    const snapshot = await query
      .orderBy('createdAt', 'desc')
      .limit(parseInt(limit))
      .get();
    
    const lessons = snapshot.docs.map(doc => ({ 
      id: doc.id, 
      ...doc.data() 
    }));
    
    res.json({ success: true, lessons });
  } catch (error) {
    console.error('Get Lessons Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get single lesson
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const lessonDoc = await db.collection('lessons').doc(id).get();
    
    if (!lessonDoc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Lesson not found'
      });
    }
    
    // Increment view count
    await lessonDoc.ref.update({
      views: admin.firestore.FieldValue.increment(1)
    });
    
    res.json({ 
      success: true, 
      lesson: { 
        id: lessonDoc.id, 
        ...lessonDoc.data() 
      }
    });
  } catch (error) {
    console.error('Get Lesson Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update lesson
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Remove fields that shouldn't be updated
    delete updates.teacherId;
    delete updates.createdAt;
    delete updates.views;
    delete updates.likes;
    
    await db.collection('lessons').doc(id).update({
      ...updates,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    res.json({ 
      success: true, 
      message: 'Lesson updated successfully' 
    });
  } catch (error) {
    console.error('Update Lesson Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete lesson
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    await db.collection('lessons').doc(id).delete();
    
    res.json({ 
      success: true, 
      message: 'Lesson deleted successfully' 
    });
  } catch (error) {
    console.error('Delete Lesson Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Like/Unlike lesson
router.post('/:id/like', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, action } = req.body; // action: 'like' or 'unlike'
    
    const lessonRef = db.collection('lessons').doc(id);
    
    if (action === 'like') {
      await lessonRef.update({
        likes: admin.firestore.FieldValue.increment(1)
      });
      
      // Track who liked
      await db.collection('lesson_likes').add({
        lessonId: id,
        userId,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
    } else {
      await lessonRef.update({
        likes: admin.firestore.FieldValue.increment(-1)
      });
      
      // Remove like record
      const likesSnapshot = await db.collection('lesson_likes')
        .where('lessonId', '==', id)
        .where('userId', '==', userId)
        .limit(1)
        .get();
      
      if (!likesSnapshot.empty) {
        await likesSnapshot.docs[0].ref.delete();
      }
    }
    
    res.json({ success: true, message: `Lesson ${action}d` });
  } catch (error) {
    console.error('Like Lesson Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Search lessons
router.get('/search/:query', async (req, res) => {
  try {
    const { query } = req.params;
    const searchTerm = query.toLowerCase();
    
    // Get all lessons (in production, use a proper search service)
    const snapshot = await db.collection('lessons').get();
    
    const lessons = snapshot.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(lesson => 
        lesson.title.toLowerCase().includes(searchTerm) ||
        lesson.description?.toLowerCase().includes(searchTerm) ||
        lesson.subject.toLowerCase().includes(searchTerm)
      );
    
    res.json({ success: true, lessons });
  } catch (error) {
    console.error('Search Lessons Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;