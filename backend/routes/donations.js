// backend/routes/donations.js
const express = require('express');
const router = express.Router();
const admin = require('../config/firebase');
const axios = require('axios');
const db = admin.firestore();

// M-PESA STK Push
router.post('/mpesa/stkpush', async (req, res) => {
  try {
    const { phoneNumber, amount, category, donorName } = req.body;

    // Validate input
    if (!phoneNumber || !amount || !category) {
      return res.status(400).json({
        success: false,
        message: 'Phone number, amount, and category are required'
      });
    }

    // Validate phone number format
    if (!/^254\d{9}$/.test(phoneNumber)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid phone number format. Use 254XXXXXXXXX'
      });
    }

    console.log('📱 Initiating M-PESA STK Push...');
    console.log('Phone:', phoneNumber, 'Amount:', amount, 'Category:', category);

    // Get M-PESA access token
    const auth = Buffer.from(
      `${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`
    ).toString('base64');

    const tokenResponse = await axios.get(
      'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
      {
        headers: {
          Authorization: `Basic ${auth}`
        }
      }
    );

    const accessToken = tokenResponse.data.access_token;
    console.log('✅ M-PESA Access Token obtained');

    // Generate timestamp
    const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, -3);
    
    // Generate password
    const password = Buffer.from(
      `${process.env.MPESA_SHORTCODE}${process.env.MPESA_PASSKEY}${timestamp}`
    ).toString('base64');

    // STK Push request
    const stkResponse = await axios.post(
      'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
      {
        BusinessShortCode: process.env.MPESA_SHORTCODE,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: Math.floor(amount),
        PartyA: phoneNumber,
        PartyB: process.env.MPESA_SHORTCODE,
        PhoneNumber: phoneNumber,
        CallBackURL: process.env.MPESA_CALLBACK_URL,
        AccountReference: 'ElimuKit',
        TransactionDesc: `Donation - ${category}`
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    );

    console.log('✅ STK Push sent successfully');

    // Save to Firestore
    const donationRef = await db.collection('donations').add({
      phoneNumber,
      amount: parseFloat(amount),
      category,
      donorName: donorName || 'Anonymous',
      checkoutRequestID: stkResponse.data.CheckoutRequestID,
      merchantRequestID: stkResponse.data.MerchantRequestID,
      status: 'pending',
      paymentMethod: 'mpesa',
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    console.log('✅ Donation saved to Firestore:', donationRef.id);

    res.json({
      success: true,
      message: 'STK Push sent successfully. Check your phone to complete payment.',
      data: {
        CheckoutRequestID: stkResponse.data.CheckoutRequestID,
        donationId: donationRef.id
      }
    });

  } catch (error) {
    console.error('❌ M-PESA Error:', error.response?.data || error.message);
    res.status(500).json({
      success: false,
      message: error.response?.data?.errorMessage || 'Payment failed. Please try again.'
    });
  }
});

// M-PESA Callback
router.post('/mpesa/callback', async (req, res) => {
  try {
    console.log('📥 M-PESA Callback received:', JSON.stringify(req.body, null, 2));

    const { Body } = req.body;
    
    if (!Body || !Body.stkCallback) {
      console.log('⚠️ Invalid callback structure');
      return res.json({ success: true });
    }

    const { stkCallback } = Body;
    const checkoutRequestID = stkCallback.CheckoutRequestID;
    const resultCode = stkCallback.ResultCode;

    console.log('🔍 Processing callback for:', checkoutRequestID);
    console.log('Result Code:', resultCode);

    // Find donation in Firestore
    const donationsRef = db.collection('donations');
    const snapshot = await donationsRef
      .where('checkoutRequestID', '==', checkoutRequestID)
      .limit(1)
      .get();

    if (!snapshot.empty) {
      const donationDoc = snapshot.docs[0];
      
      if (resultCode === 0) {
        // Payment successful
        console.log('✅ Payment successful!');
        
        const callbackMetadata = stkCallback.CallbackMetadata?.Item || [];
        const mpesaReceiptNumber = callbackMetadata.find(
          item => item.Name === 'MpesaReceiptNumber'
        )?.Value;

        const transactionDate = callbackMetadata.find(
          item => item.Name === 'TransactionDate'
        )?.Value;

        await donationDoc.ref.update({
          status: 'completed',
          mpesaReceiptNumber,
          transactionDate,
          completedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        console.log('✅ Donation updated to completed');
      } else {
        // Payment failed
        console.log('❌ Payment failed:', stkCallback.ResultDesc);
        
        await donationDoc.ref.update({
          status: 'failed',
          errorMessage: stkCallback.ResultDesc,
          failedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        console.log('✅ Donation updated to failed');
      }
    } else {
      console.log('⚠️ Donation not found in database');
    }

    res.json({ 
      ResultCode: 0,
      ResultDesc: "Success"
    });
  } catch (error) {
    console.error('❌ Callback Error:', error);
    res.json({ 
      ResultCode: 1,
      ResultDesc: "Failed"
    });
  }
});

// PayStack Initialize Payment
router.post('/paystack/initialize', async (req, res) => {
  try {
    const { email, amount, category, donorName } = req.body;

    if (!email || !amount || !category) {
      return res.status(400).json({
        success: false,
        message: 'Email, amount, and category are required'
      });
    }

    console.log('💳 Initializing PayStack payment...');
    console.log('Email:', email, 'Amount:', amount, 'Category:', category);

    // Initialize payment with PayStack
    const response = await axios.post(
      'https://api.paystack.co/transaction/initialize',
      {
        email,
        amount: Math.floor(amount * 100), // PayStack uses kobo (cents)
        currency: 'KES',
        callback_url: `${process.env.FRONTEND_URL || 'http://localhost:8080'}/donation-success.html`,
        metadata: {
          category,
          donorName: donorName || 'Anonymous',
          custom_fields: [
            {
              display_name: 'Donation Category',
              variable_name: 'donation_category',
              value: category
            }
          ]
        }
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    console.log('✅ PayStack payment initialized');

    // Save to Firestore
    await db.collection('donations').add({
      email,
      amount: parseFloat(amount),
      category,
      donorName: donorName || 'Anonymous',
      reference: response.data.data.reference,
      status: 'pending',
      paymentMethod: 'card',
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({
      success: true,
      authorization_url: response.data.data.authorization_url,
      reference: response.data.data.reference
    });

  } catch (error) {
    console.error('❌ PayStack Error:', error.response?.data || error.message);
    res.status(500).json({
      success: false,
      message: 'Payment initialization failed. Please try again.'
    });
  }
});

// PayStack Webhook
router.post('/paystack/webhook', async (req, res) => {
  try {
    console.log('📥 PayStack webhook received');
    
    const event = req.body;

    if (event.event === 'charge.success') {
      const { reference } = event.data;
      
      console.log('✅ Payment successful, Reference:', reference);

      // Find donation in Firestore
      const donationsRef = db.collection('donations');
      const snapshot = await donationsRef
        .where('reference', '==', reference)
        .limit(1)
        .get();

      if (!snapshot.empty) {
        await snapshot.docs[0].ref.update({
          status: 'completed',
          completedAt: admin.firestore.FieldValue.serverTimestamp()
        });
        console.log('✅ Donation updated to completed');
      }
    }

    res.json({ success: true });
  } catch (error) {
    console.error('❌ Webhook Error:', error);
    res.status(500).json({ success: false });
  }
});

// Verify PayStack payment
router.get('/paystack/verify/:reference', async (req, res) => {
  try {
    const { reference } = req.params;

    const response = await axios.get(
      `https://api.paystack.co/transaction/verify/${reference}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`
        }
      }
    );

    if (response.data.data.status === 'success') {
      // Update donation status
      const donationsRef = db.collection('donations');
      const snapshot = await donationsRef
        .where('reference', '==', reference)
        .limit(1)
        .get();

      if (!snapshot.empty) {
        await snapshot.docs[0].ref.update({
          status: 'completed',
          completedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      }
    }

    res.json({
      success: true,
      data: response.data.data
    });
  } catch (error) {
    console.error('Verify Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get donation statistics
router.get('/stats', async (req, res) => {
  try {
    const donationsSnapshot = await db.collection('donations')
      .where('status', '==', 'completed')
      .get();

    let totalRaised = 0;
    let totalDonors = 0;
    const categories = {};
    const monthlyData = {};

    donationsSnapshot.docs.forEach(doc => {
      const data = doc.data();
      totalRaised += data.amount || 0;
      totalDonors++;
      
      // Category totals
      if (data.category) {
        categories[data.category] = (categories[data.category] || 0) + data.amount;
      }

      // Monthly data
      if (data.completedAt) {
        const date = data.completedAt.toDate();
        const monthKey = `${date.getFullYear()}-${date.getMonth() + 1}`;
        monthlyData[monthKey] = (monthlyData[monthKey] || 0) + data.amount;
      }
    });

    res.json({
      success: true,
      stats: {
        totalRaised,
        totalDonors,
        studentsHelped: Math.floor(totalRaised / 1500), // Rough estimate
        categories,
        monthlyData
      }
    });
  } catch (error) {
    console.error('Stats Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get recent donations
router.get('/recent', async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const snapshot = await db.collection('donations')
      .where('status', '==', 'completed')
      .orderBy('completedAt', 'desc')
      .limit(parseInt(limit))
      .get();

    const donations = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        amount: data.amount,
        category: data.category,
        donorName: data.donorName,
        createdAt: data.createdAt,
        completedAt: data.completedAt
      };
    });

    res.json({ success: true, donations });
  } catch (error) {
    console.error('Recent Donations Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get user's donations
router.get('/user/:identifier', async (req, res) => {
  try {
    const { identifier } = req.params; // Can be email or phone

    let donations = [];
    
    // Try to find by email
    const emailSnapshot = await db.collection('donations')
      .where('email', '==', identifier)
      .get();
    
    emailSnapshot.docs.forEach(doc => {
      donations.push({ id: doc.id, ...doc.data() });
    });
    
    // Try to find by phone
    const phoneSnapshot = await db.collection('donations')
      .where('phoneNumber', '==', identifier)
      .get();
    
    phoneSnapshot.docs.forEach(doc => {
      donations.push({ id: doc.id, ...doc.data() });
    });

    // Remove duplicates
    donations = Array.from(new Map(donations.map(d => [d.id, d])).values());

    res.json({ success: true, donations });
  } catch (error) {
    console.error('User Donations Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get single donation
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const donationDoc = await db.collection('donations').doc(id).get();
    
    if (!donationDoc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Donation not found'
      });
    }

    res.json({
      success: true,
      donation: { id: donationDoc.id, ...donationDoc.data() }
    });
  } catch (error) {
    console.error('Get Donation Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;