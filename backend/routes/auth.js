// backend/routes/auth.js
const express = require('express');
const router = express.Router();
const admin = require('../config/firebase');

const db = admin.firestore();
const auth = admin.auth();

// Register new user
router.post('/register', async (req, res) => {
  try {
    const { email, password, name, role, gradeLevel } = req.body;

    // Validation
    if (!email || !password || !name || !role) {
      return res.status(400).json({
        success: false,
        message: 'Email, password, name, and role are required'
      });
    }

    // Create user in Firebase Auth
    const userRecord = await auth.createUser({
      email,
      password,
      displayName: name
    });

    // Save user data to Firestore
    await db.collection('users').doc(userRecord.uid).set({
      uid: userRecord.uid,
      email,
      name,
      role,
      gradeLevel: gradeLevel || null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      lastActive: admin.firestore.FieldValue.serverTimestamp()
    });

    // Generate custom token
    const customToken = await auth.createCustomToken(userRecord.uid);

    res.json({
      success: true,
      message: 'User registered successfully',
      user: {
        uid: userRecord.uid,
        email,
        name,
        role
      },
      token: customToken
    });
  } catch (error) {
    console.error('Registration Error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Registration failed'
    });
  }
});

// Login user
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    // Get user by email
    const userRecord = await auth.getUserByEmail(email);

    // Get user data from Firestore
    const userDoc = await db.collection('users').doc(userRecord.uid).get();

    if (!userDoc.exists) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const userData = userDoc.data();

    // Update last active
    await db.collection('users').doc(userRecord.uid).update({
      lastActive: admin.firestore.FieldValue.serverTimestamp()
    });

    // Generate custom token
    const customToken = await auth.createCustomToken(userRecord.uid);

    res.json({
      success: true,
      message: 'Login successful',
      user: {
        uid: userRecord.uid,
        email: userData.email,
        name: userData.name,
        role: userData.role,
        gradeLevel: userData.gradeLevel
      },
      token: customToken
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid credentials'
    });
  }
});

// Verify token
router.post('/verify', async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'Token is required'
      });
    }

    const decodedToken = await auth.verifyIdToken(token);
    const userDoc = await db.collection('users').doc(decodedToken.uid).get();

    if (!userDoc.exists) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      user: {
        uid: decodedToken.uid,
        ...userDoc.data()
      }
    });
  } catch (error) {
    console.error('Verify Error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
});

// Password reset
router.post('/reset-password', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    // Generate password reset link
    const link = await auth.generatePasswordResetLink(email);

    res.json({
      success: true,
      message: 'Password reset link sent',
      link // In production, send this via email
    });
  } catch (error) {
    console.error('Password Reset Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send reset link'
    });
  }
});

// Get user profile
router.get('/profile/:uid', async (req, res) => {
  try {
    const { uid } = req.params;

    const userDoc = await db.collection('users').doc(uid).get();

    if (!userDoc.exists) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      user: userDoc.data()
    });
  } catch (error) {
    console.error('Profile Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch profile'
    });
  }
});

// Update user profile
router.put('/profile/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    const updates = req.body;

    // Remove sensitive fields
    delete updates.uid;
    delete updates.createdAt;

    await db.collection('users').doc(uid).update({
      ...updates,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({
      success: true,
      message: 'Profile updated successfully'
    });
  } catch (error) {
    console.error('Update Profile Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
});

module.exports = router;