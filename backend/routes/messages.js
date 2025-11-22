// backend/routes/messages.js
const express = require('express');
const router = express.Router();
const admin = require('../config/firebase');
const db = admin.firestore();

// Send message
router.post('/', async (req, res) => {
  try {
    const { senderId, receiverId, message, chatId } = req.body;
    
    const messageRef = await db.collection('messages').add({
      senderId,
      receiverId,
      message,
      chatId: chatId || `${senderId}_${receiverId}`,
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    res.json({ success: true, messageId: messageRef.id });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get chat messages
router.get('/chat/:chatId', async (req, res) => {
  try {
    const { chatId } = req.params;
    
    const snapshot = await db.collection('messages')
      .where('chatId', '==', chatId)
      .orderBy('createdAt', 'asc')
      .get();
    
    const messages = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    
    res.json({ success: true, messages });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

// =====================================================