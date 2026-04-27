// Netlify Serverless Function - Complete API
// Save as: netlify/functions/api.js

// Simple in-memory storage (Netlify Blob storage ke liye)
let users = [];
let deposits = [];
let sessions = {};

// Admin credentials
const ADMIN_USERNAME = 'nikunj_bhai';
const ADMIN_PASSWORD = 'Nikunj143';

exports.handler = async (event, context) => {
    const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Content-Type': 'application/json'
    };

    // Handle preflight
    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 204, headers, body: '' };
    }

    const params = new URLSearchParams(event.queryStringParameters || {});
    const action = params.get('action');

    console.log(`Action: ${action}, Method: ${event.httpMethod}`);

    // GET requests
    if (event.httpMethod === 'GET') {
        switch(action) {
            case 'getAllUsers':
                return {
                    statusCode: 200,
                    headers,
                    body: JSON.stringify({ success: true, users: users })
                };
            case 'getAllDeposits':
                return {
                    statusCode: 200,
                    headers,
                    body: JSON.stringify({ success: true, deposits: deposits })
                };
            case 'getStats':
                const totalDeposits = deposits.filter(d => d.status === 'approved').reduce((sum, d) => sum + d.amount, 0);
                return {
                    statusCode: 200,
                    headers,
                    body: JSON.stringify({ success: true, total_deposits: totalDeposits, today_collection: 0 })
                };
            default:
                return {
                    statusCode: 404,
                    headers,
                    body: JSON.stringify({ error: 'Invalid action' })
                };
        }
    }

    // POST requests
    if (event.httpMethod === 'POST') {
        let body = {};
        try {
            body = JSON.parse(event.body || '{}');
        } catch(e) {
            return {
                statusCode: 400,
                headers,
                body: JSON.stringify({ error: 'Invalid JSON' })
            };
        }

        switch(action) {
            case 'register':
                const existingUser = users.find(u => u.email === body.email);
                if (existingUser) {
                    return {
                        statusCode: 200,
                        headers,
                        body: JSON.stringify({ success: false, error: 'Email already registered' })
                    };
                }
                
                const newUser = {
                    id: users.length + 1,
                    name: body.name,
                    email: body.email,
                    password: body.password, // In production, hash this!
                    balance: 0,
                    is_admin: false,
                    created_at: new Date().toISOString()
                };
                users.push(newUser);
                
                return {
                    statusCode: 200,
                    headers,
                    body: JSON.stringify({ 
                        success: true, 
                        user: { id: newUser.id, email: newUser.email, name: newUser.name } 
                    })
                };

            case 'login':
                const user = users.find(u => u.email === body.email && u.password === body.password);
                if (!user) {
                    return {
                        statusCode: 200,
                        headers,
                        body: JSON.stringify({ success: false, error: 'Invalid credentials' })
                    };
                }
                
                const sessionId = Math.random().toString(36).substring(2);
                sessions[sessionId] = { userId: user.id, expires: Date.now() + 86400000 };
                
                const { password, ...userWithoutPassword } = user;
                return {
                    statusCode: 200,
                    headers,
                    body: JSON.stringify({ 
                        success: true, 
                        user: userWithoutPassword,
                        sessionId: sessionId
                    })
                };

            case 'requestDeposit':
                const newDeposit = {
                    id: deposits.length + 1,
                    user_id: body.userId,
                    amount: parseFloat(body.amount),
                    transaction_id: body.transactionId,
                    status: 'pending',
                    created_at: new Date().toISOString()
                };
                deposits.push(newDeposit);
                return {
                    statusCode: 200,
                    headers,
                    body: JSON.stringify({ success: true })
                };

            case 'approveDeposit':
                const deposit = deposits.find(d => d.id === body.id);
                if (deposit && deposit.status === 'pending') {
                    deposit.status = 'approved';
                    const userToUpdate = users.find(u => u.id === deposit.user_id);
                    if (userToUpdate) {
                        userToUpdate.balance = (userToUpdate.balance || 0) + deposit.amount;
                    }
                }
                return {
                    statusCode: 200,
                    headers,
                    body: JSON.stringify({ success: true })
                };

            case 'rejectDeposit':
                const depositToReject = deposits.find(d => d.id === body.id);
                if (depositToReject) {
                    depositToReject.status = 'rejected';
                }
                return {
                    statusCode: 200,
                    headers,
                    body: JSON.stringify({ success: true })
                };

            default:
                return {
                    statusCode: 404,
                    headers,
                    body: JSON.stringify({ error: 'Invalid action' })
                };
        }
    }

    return {
        statusCode: 405,
        headers,
        body: JSON.stringify({ error: 'Method not allowed' })
    };
};