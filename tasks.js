const express = require('express');
const db = require('./db');
const { protect, adminOnly } = require('./auth');

const router = express.Router();

// GET /api/tasks - Get all tasks (admin) or assigned tasks (employee)
router.get('/', protect, async (req, res) => {
  try {
    let query;
    const params = [];

    if (req.user.role === 'admin') {
      // Admin sees all tasks, joining with employees to get names
      query = `SELECT t.*, e.first_name, e.last_name 
               FROM tasks t 
               LEFT JOIN employees e ON t.assigned_to = e.id`;
    } else {
      // Employee sees only their tasks
      const [employeeRows] = await db.execute('SELECT id FROM employees WHERE user_id = ?', [req.user.userId]);
      if (employeeRows.length === 0) {
          return res.status(404).json({ message: 'Employee record not found for this user.' });
      }
      const employeeId = employeeRows[0].id;
      query = 'SELECT * FROM tasks WHERE assigned_to = ?';
      params.push(employeeId);
    }

    const [tasks] = await db.execute(query, params);
    // Return structure matching frontend expectation
    res.json({ tasks, total: tasks.length, page: 1, totalPages: 1 });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching tasks.' });
  }
});

// POST /api/tasks - Create a new task (admin only)
router.post('/', protect, adminOnly, async (req, res) => {
    const { title, description, assigned_to, due_date } = req.body;
    try {
        const [result] = await db.execute('INSERT INTO tasks (title, description, assigned_to, due_date) VALUES (?, ?, ?, ?)', [title, description, assigned_to, due_date]);
        res.status(201).json({ id: result.insertId, message: 'Task created successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error creating task.' });
    }
});

// PUT /api/tasks/:id/status - Update a task's status
router.put('/:id/status', protect, async (req, res) => {
    const { status } = req.body;
    const taskId = req.params.id;
    const { userId, role } = req.user;

    if (!status) {
        return res.status(400).json({ message: 'Status is required.' });
    }

    try {
        // To ensure employees can only update their own tasks, we add a WHERE clause
        // Admins can update any task, so the WHERE clause is conditional
        const [employeeRows] = await db.execute('SELECT id FROM employees WHERE user_id = ?', [userId]);
        const employeeId = (employeeRows[0]) ? employeeRows[0].id : null;

        const [result] = await db.execute('UPDATE tasks SET status = ? WHERE id = ?' + (role === 'admin' ? '' : ' AND assigned_to = ?'), [status, taskId, employeeId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Task not found or you do not have permission to update it.' });
        }
        res.json({ message: 'Task status updated successfully.' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error updating task status.' });
    }
});

// PUT /api/tasks/:id - Update task details (Admin)
router.put('/:id', protect, adminOnly, async (req, res) => {
    const { title, description, assigned_to, due_date } = req.body;
    try {
        await db.execute(
            'UPDATE tasks SET title=?, description=?, assigned_to=?, due_date=? WHERE id=?',
            [title, description, assigned_to, due_date, req.params.id]
        );
        res.json({ success: true, message: 'Task updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error updating task.' });
    }
});

// DELETE /api/tasks/:id - Delete task (Admin)
router.delete('/:id', protect, adminOnly, async (req, res) => {
    try {
        await db.execute('DELETE FROM tasks WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'Task deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error deleting task.' });
    }
});

module.exports = router;