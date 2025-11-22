// backend/routes/admin.js
const express = require('express');
const router = express.Router();
const admin = require('../config/firebase');
const db = admin.firestore();

// Get all users
router.get('/users', async (req, res) => {
  try {
    const { role, limit = 100 } = req.query;
    let query = db.collection('users');
    
    if (role) query = query.where('role', '==', role);
    
    const snapshot = await query.limit(parseInt(limit)).get();
    const users = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    
    res.json({ success: true, users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update user role
router.put('/users/:uid/role', async (req, res) => {
  try {
    const { uid } = req.params;
    const { role } = req.body;
    
    await db.collection('users').doc(uid).update({ role });
    
    res.json({ success: true, message: 'Role updated' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete user
router.delete('/users/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    
    // Delete from Auth
    await admin.auth().deleteUser(uid);
    
    // Delete from Firestore
    await db.collection('users').doc(uid).delete();
    
    res.json({ success: true, message: 'User deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Platform statistics
router.get('/stats', async (req, res) => {
  try {
    const usersSnapshot = await db.collection('users').get();
    const lessonsSnapshot = await db.collection('lessons').get();
    const booksSnapshot = await db.collection('books').get();
    const donationsSnapshot = await db.collection('donations')
      .where('status', '==', 'completed')
      .get();
    
    let totalDonations = 0;
    donationsSnapshot.docs.forEach(doc => {
      totalDonations += doc.data().amount || 0;
    });
    
    res.json({
      success: true,
      stats: {
        totalUsers: usersSnapshot.size,
        totalLessons: lessonsSnapshot.size,
        totalBooks: booksSnapshot.size,
        totalDonations: totalDonations,
        totalDonors: donationsSnapshot.size
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

// =====================================================