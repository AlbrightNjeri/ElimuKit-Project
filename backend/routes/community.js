/ backend/routes/community.js
const express = require('express');
const router = express.Router();
const admin = require('../config/firebase');
const db = admin.firestore();

// Create post
router.post('/', async (req, res) => {
  try {
    const { authorId, content, title } = req.body;
    
    const postRef = await db.collection('community_posts').add({
      authorId,
      title,
      content,
      likes: 0,
      comments: 0,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    res.json({ success: true, postId: postRef.id });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get all posts
router.get('/', async (req, res) => {
  try {
    const { limit = 50 } = req.query;
    
    const snapshot = await db.collection('community_posts')
      .orderBy('createdAt', 'desc')
      .limit(parseInt(limit))
      .get();
    
    const posts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    
    res.json({ success: true, posts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Add comment
router.post('/:postId/comments', async (req, res) => {
  try {
    const { postId } = req.params;
    const { authorId, comment } = req.body;
    
    const commentRef = await db.collection('comments').add({
      postId,
      authorId,
      comment,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    // Increment comment count
    await db.collection('community_posts').doc(postId).update({
      comments: admin.firestore.FieldValue.increment(1)
    });
    
    res.json({ success: true, commentId: commentRef.id });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

// =====================================================