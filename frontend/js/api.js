// frontend/js/api.js
// API Configuration and Helper Functions

const API_CONFIG = {
    BASE_URL: 'http://localhost:3000/api',
    // For production, use: window.location.origin + '/api'
};

// Helper function to get auth token
function getAuthToken() {
    return localStorage.getItem('userToken');
}

// Helper function to make API calls
async function apiCall(endpoint, options = {}) {
    const token = getAuthToken();
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    try {
        const response = await fetch(`${API_CONFIG.BASE_URL}${endpoint}`, {
            ...options,
            headers
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Request failed');
        }

        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// Auth API
const AuthAPI = {
    register: async (userData) => {
        return apiCall('/auth/register', {
            method: 'POST',
            body: JSON.stringify(userData)
        });
    },

    login: async (credentials) => {
        return apiCall('/auth/login', {
            method: 'POST',
            body: JSON.stringify(credentials)
        });
    },

    verify: async (token) => {
        return apiCall('/auth/verify', {
            method: 'POST',
            body: JSON.stringify({ token })
        });
    },

    getProfile: async (uid) => {
        return apiCall(`/auth/profile/${uid}`);
    },

    updateProfile: async (uid, updates) => {
        return apiCall(`/auth/profile/${uid}`, {
            method: 'PUT',
            body: JSON.stringify(updates)
        });
    },

    resetPassword: async (email) => {
        return apiCall('/auth/reset-password', {
            method: 'POST',
            body: JSON.stringify({ email })
        });
    }
};

// Lessons API
const LessonsAPI = {
    create: async (lessonData) => {
        return apiCall('/lessons', {
            method: 'POST',
            body: JSON.stringify(lessonData)
        });
    },

    getAll: async (filters = {}) => {
        const query = new URLSearchParams(filters).toString();
        return apiCall(`/lessons?${query}`);
    },

    getById: async (id) => {
        return apiCall(`/lessons/${id}`);
    },

    update: async (id, updates) => {
        return apiCall(`/lessons/${id}`, {
            method: 'PUT',
            body: JSON.stringify(updates)
        });
    },

    delete: async (id) => {
        return apiCall(`/lessons/${id}`, {
            method: 'DELETE'
        });
    },

    like: async (id, userId, action) => {
        return apiCall(`/lessons/${id}/like`, {
            method: 'POST',
            body: JSON.stringify({ userId, action })
        });
    },

    search: async (query) => {
        return apiCall(`/lessons/search/${query}`);
    }
};

// Quizzes API
const QuizzesAPI = {
    create: async (quizData) => {
        return apiCall('/quizzes', {
            method: 'POST',
            body: JSON.stringify(quizData)
        });
    },

    getAll: async (filters = {}) => {
        const query = new URLSearchParams(filters).toString();
        return apiCall(`/quizzes?${query}`);
    }
};

// Books API
const BooksAPI = {
    upload: async (formData) => {
        const token = getAuthToken();
        const response = await fetch(`${API_CONFIG.BASE_URL}/books/upload`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        });
        return response.json();
    },

    getAll: async (filters = {}) => {
        const query = new URLSearchParams(filters).toString();
        return apiCall(`/books?${query}`);
    }
};

// Messages API
const MessagesAPI = {
    send: async (messageData) => {
        return apiCall('/messages', {
            method: 'POST',
            body: JSON.stringify(messageData)
        });
    },

    getChat: async (chatId) => {
        return apiCall(`/messages/chat/${chatId}`);
    }
};

// Community API
const CommunityAPI = {
    createPost: async (postData) => {
        return apiCall('/community', {
            method: 'POST',
            body: JSON.stringify(postData)
        });
    },

    getPosts: async (limit = 50) => {
        return apiCall(`/community?limit=${limit}`);
    },

    addComment: async (postId, commentData) => {
        return apiCall(`/community/${postId}/comments`, {
            method: 'POST',
            body: JSON.stringify(commentData)
        });
    }
};

// Donations API
const DonationsAPI = {
    mpesaSTKPush: async (donationData) => {
        return apiCall('/donations/mpesa/stkpush', {
            method: 'POST',
            body: JSON.stringify(donationData)
        });
    },

    paystackInitialize: async (donationData) => {
        return apiCall('/donations/paystack/initialize', {
            method: 'POST',
            body: JSON.stringify(donationData)
        });
    },

    verifyPaystack: async (reference) => {
        return apiCall(`/donations/paystack/verify/${reference}`);
    },

    getStats: async () => {
        return apiCall('/donations/stats');
    },

    getRecent: async (limit = 10) => {
        return apiCall(`/donations/recent?limit=${limit}`);
    },

    getUserDonations: async (identifier) => {
        return apiCall(`/donations/user/${identifier}`);
    },

    getById: async (id) => {
        return apiCall(`/donations/${id}`);
    }
};

// Admin API
const AdminAPI = {
    getUsers: async (filters = {}) => {
        const query = new URLSearchParams(filters).toString();
        return apiCall(`/admin/users?${query}`);
    },

    updateUserRole: async (uid, role) => {
        return apiCall(`/admin/users/${uid}/role`, {
            method: 'PUT',
            body: JSON.stringify({ role })
        });
    },

    deleteUser: async (uid) => {
        return apiCall(`/admin/users/${uid}`, {
            method: 'DELETE'
        });
    },

    getStats: async () => {
        return apiCall('/admin/stats');
    }
};

// Analytics API
const AnalyticsAPI = {
    getUserAnalytics: async (uid) => {
        return apiCall(`/analytics/user/${uid}`);
    }
};

// Export all APIs
window.API = {
    Auth: AuthAPI,
    Lessons: LessonsAPI,
    Quizzes: QuizzesAPI,
    Books: BooksAPI,
    Messages: MessagesAPI,
    Community: CommunityAPI,
    Donations: DonationsAPI,
    Admin: AdminAPI,
    Analytics: AnalyticsAPI
};

console.log('✅ API Module loaded successfully');