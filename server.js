require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mainRouter = require('./index');

const app = express();

// Enable CORS for all requests
app.use(cors());

// Middleware to parse JSON bodies
app.use(express.json());

// Main router for all API endpoints
app.use('/api', mainRouter);

app.get('/', (req, res) => {
  res.send('Employee Task System API is running. Use Postman to send POST requests to /api/auth/login');
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});