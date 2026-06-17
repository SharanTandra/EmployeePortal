// Import Express framework to create the server and handle routes
const express = require('express');
// Import CORS to allow requests from different origins (frontend to backend)
const cors = require('cors');
// Path module helps in working with file and directory paths
const path = require('path');
// JSON Web Token library used for authentication
const jwt = require('jsonwebtoken');
// bcrypt library used for hashing and comparing passwords securely
const bcrypt = require('bcryptjs');
// Import database connection pool from database.js
const db = require('./database');
// Load environment variables from .env file
require('dotenv').config();
// Create an Express application instance
const app = express();
// Define server port
const PORT = 3000;
// Secret key used to sign JWT tokens
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_key';
// Enable CORS for all routes
app.use(cors());
// Parse incoming JSON requests and allow up to 50MB payload
app.use(express.json({ limit: '50mb' }));
// Serve static files from the project directory (frontend files)
app.use(express.static(path.join(__dirname, '.')));
// ===================== REQUEST LOGGER =====================
app.use((req, res, next) => {console.log(`[${new Date().toISOString()}] ${req.method} ${req.url} - Path: ${req.path}`);next();});
// ===================== AUTH ROUTES =====================
app.post('/api/auth/login', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required.' });
    }
    try {
        const [users] = await db.query('SELECT * FROM users WHERE username = ?', [username]);
        if (users.length === 0) {
            return res.status(401).json({ error: 'Invalid username or password.' });
        }
        const user = users[0];
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid username or password.' });
        }
        const token = jwt.sign(
            { id: user.id, username: user.username, role: user.role },
            JWT_SECRET,
            { expiresIn: '24h' }
        );
        res.json({ token, username: user.username, role: user.role });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Server error during login.' });
    }
});

// ===================== AUTH MIDDLEWARE =====================
function authMiddleware(req, res, next) {
    // Only protect /api routes, except login (which is already handled above, but just in case)
    if (req.path === '/api/auth/login') return next();
    
    // Static files and other non-api routes pass through
    if (!req.path.startsWith('/api/')) return next();

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    try {
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Invalid or expired token.' });
    }
}

app.use(authMiddleware);

// GET /api/auth/verify (Protected)
app.get('/api/auth/verify', (req, res) => {
    res.json({ valid: true, user: req.user });
});

// ===================== EMPLOYEE ROUTES =====================

// GET all employees
app.get('/api/employees', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM employees ORDER BY joinDate DESC');
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch employees' });
    }
});

// GET single employee by id
app.get('/api/employees/:id', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM employees WHERE id = ?', [req.params.id]);
        if (rows.length === 0) {
            return res.status(404).json({ error: 'Employee not found' });
        }
        res.json(rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch employee' });
    }
});

// GET department stats
app.get('/api/departments', async (req, res) => {
    try {
        const query = `
            SELECT department, COUNT(*) as count 
            FROM employees 
            GROUP BY department
        `;
        const [rows] = await db.query(query);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch department stats' });
    }
});

// POST new employee
app.post('/api/employees', async (req, res) => {
    const { id, name, empId, email, phone, role, department, status, joinDate } = req.body;
    try {
        const query = 'INSERT INTO employees (id, name, empId, email, phone, role, department, status, joinDate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';
        const formattedDate = new Date(joinDate).toISOString().split('T')[0];
        
        await db.query(query, [id, name, empId, email, phone, role, department, status, formattedDate]);
        res.status(201).json({ message: 'Employee added successfully', id });
    } catch (error) {
        console.error(error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'Employee ID already exists' });
        }
        res.status(500).json({ error: 'Failed to add employee' });
    }
});

// PUT update employee
app.put('/api/employees/:id', async (req, res) => {
    const { id } = req.params;
    const { name, empId, email, phone, role, department, status, joinDate } = req.body;
    try {
        const query = 'UPDATE employees SET name=?, empId=?, email=?, phone=?, role=?, department=?, status=?, joinDate=? WHERE id=?';
        const formattedDate = new Date(joinDate).toISOString().split('T')[0];
        
        const [result] = await db.query(query, [name, empId, email, phone, role, department, status, formattedDate, id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Employee not found' });
        }
        res.json({ message: 'Employee updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to update employee' });
    }
});

// DELETE employee
app.delete('/api/employees/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const [result] = await db.query('DELETE FROM employees WHERE id=?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Employee not found' });
        }
        res.json({ message: 'Employee deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to delete employee' });
    }
});

// ===================== ATTENDANCE ROUTES =====================

// GET attendance records for an employee
app.get('/api/attendance/:empId', async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT a.*, e.name as employeeName, e.empId as employeeEmpId 
             FROM attendance a 
             JOIN employees e ON a.employee_id = e.id 
             WHERE a.employee_id = ? 
             ORDER BY a.date DESC`,
            [req.params.empId]
        );
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch attendance records' });
    }
});

// GET all attendance for a date range
app.get('/api/attendance', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        let query = `
            SELECT a.*, e.name as employeeName, e.empId as employeeEmpId 
            FROM attendance a 
            JOIN employees e ON a.employee_id = e.id
        `;
        const params = [];
        if (startDate && endDate) {
            query += ' WHERE a.date BETWEEN ? AND ?';
            params.push(startDate, endDate);
        }
        query += ' ORDER BY a.date DESC, e.name ASC';
        const [rows] = await db.query(query, params);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch attendance' });
    }
});

// POST check-in
app.post('/api/attendance/checkin', async (req, res) => {
    const { employee_id, date, notes } = req.body;
    const checkDate = date || new Date().toISOString().split('T')[0];
    const checkTime = new Date().toTimeString().split(' ')[0];
    try {
        await db.query(
            `INSERT INTO attendance (employee_id, date, check_in, status, notes) 
             VALUES (?, ?, ?, 'Present', ?)
             ON DUPLICATE KEY UPDATE check_in = ?, status = 'Present', notes = ?`,
            [employee_id, checkDate, checkTime, notes || '', checkTime, notes || '']
        );
        res.json({ message: 'Check-in recorded', date: checkDate, time: checkTime });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to record check-in' });
    }
});

// POST check-out
app.post('/api/attendance/checkout', async (req, res) => {
    const { employee_id, date } = req.body;
    const checkDate = date || new Date().toISOString().split('T')[0];
    const checkTime = new Date().toTimeString().split(' ')[0];
    try {
        const [result] = await db.query(
            `UPDATE attendance SET check_out = ? WHERE employee_id = ? AND date = ?`,
            [checkTime, employee_id, checkDate]
        );
        if (result.affectedRows === 0) {
            return res.status(400).json({ error: 'No check-in found for today. Please check-in first.' });
        }
        res.json({ message: 'Check-out recorded', date: checkDate, time: checkTime });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to record check-out' });
    }
});

// GET attendance summary for an employee (monthly)
app.get('/api/attendance/summary/:empId', async (req, res) => {
    try {
        const { month, year } = req.query;
        const m = month || (new Date().getMonth() + 1);
        const y = year || new Date().getFullYear();
        const [rows] = await db.query(
            `SELECT 
                COUNT(*) as totalDays,
                SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as present,
                SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) as absent,
                SUM(CASE WHEN check_out IS NOT NULL THEN TIMESTAMPDIFF(MINUTE, check_in, check_out) ELSE 0 END) as totalMinutes
             FROM attendance 
             WHERE employee_id = ? AND MONTH(date) = ? AND YEAR(date) = ?`,
            [req.params.empId, m, y]
        );
        res.json(rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch attendance summary' });
    }
});

// ===================== BACKUP & RESTORE =====================

// GET /api/backup - export all data as JSON
app.get('/api/backup', async (req, res) => {
    try {
        const [employees] = await db.query('SELECT * FROM employees');
        const [attendance] = await db.query('SELECT * FROM attendance');
        const backup = {
            version: '1.0',
            timestamp: new Date().toISOString(),
            data: { employees, attendance }
        };
        res.setHeader('Content-Disposition', 'attachment; filename=empportal_backup.json');
        res.setHeader('Content-Type', 'application/json');
        res.json(backup);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create backup' });
    }
});

// POST /api/restore - import JSON backup
app.post('/api/restore', async (req, res) => {
    const { data } = req.body;
    if (!data || !data.employees) {
        return res.status(400).json({ error: 'Invalid backup file format.' });
    }
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // Clear existing data (attendance first due to FK)
        await connection.query('DELETE FROM attendance');
        await connection.query('DELETE FROM employees');

        // Re-insert employees
        for (const emp of data.employees) {
            await connection.query(
                'INSERT INTO employees (id, name, empId, email, phone, role, department, status, joinDate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [emp.id, emp.name, emp.empId, emp.email, emp.phone || '', emp.role, emp.department, emp.status, emp.joinDate]
            );
        }

        // Re-insert attendance
        if (data.attendance && data.attendance.length > 0) {
            for (const att of data.attendance) {
                await connection.query(
                    'INSERT INTO attendance (employee_id, date, check_in, check_out, status, notes) VALUES (?, ?, ?, ?, ?, ?)',
                    [att.employee_id, att.date, att.check_in, att.check_out, att.status, att.notes || '']
                );
            }
        }

        await connection.commit();
        res.json({ message: 'Database restored successfully', employeeCount: data.employees.length });
    } catch (error) {
        await connection.rollback();
        console.error('Restore error:', error);
        res.status(500).json({ error: 'Failed to restore backup. Transaction rolled back.' });
    } finally {
        connection.release();
    }
});

// ===================== START SERVER =====================
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}
module.exports = app;