const dotenv = require('dotenv');
const connectDB = require('./config/db');

// Load environment variables before configuring the Express app
dotenv.config();

const app = require('./app');

// Connect to Database
connectDB();

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
