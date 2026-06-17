# Employee Portal

A full-stack web application for managing employee records and organizational data. This system provides a centralized platform for HR teams to track, manage, and organize employee information efficiently.

## Features

- **Authentication & Security**: JWT-based authentication with secure password hashing
- **Employee Management**: Add, edit, delete, and search employee records
- **Dashboard**: Key metrics including total employees, active employees, and department count
- **Department Management**: Organize and manage departments
- **Attendance Tracking**: Track employee attendance records
- **Directory**: Browse complete employee directory with filtering and search
- **Responsive Design**: Mobile-friendly interface with modern UI
- **Pagination**: Efficient data display with configurable page sizes

## Tech Stack

- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Backend**: Node.js with Express.js
- **Database**: MySQL
- **Authentication**: JWT (JSON Web Tokens)
- **Security**: bcryptjs for password hashing

## Project Structure

```
├── index.html              # Main dashboard page
├── login.html              # Login page
├── styles.css              # Frontend styles
├── login.css               # Login page styles
├── script.js               # Frontend logic
├── server.js               # Express server setup
├── database.js             # MySQL database setup and initialization
├── package.json            # Node.js dependencies
├── .env                    # Environment variables (not included in git)
└── README.md               # This file
```

## Installation

### Prerequisites
- Node.js (v14+)
- MySQL Server
- npm or yarn

### Setup Instructions

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd EmployeePortal
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Create a `.env` file in the root directory with the following variables:
   ```
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=your_password
   DB_NAME=emp_portal
   PORT=3000
   JWT_SECRET=your_secret_key
   ```

4. **Start the server**
   ```bash
   npm start
   ```

5. **Access the application**
   - Open your browser and navigate to `http://localhost:3000`
   - Log in with your credentials

## Database

The application automatically creates the required MySQL database and tables on first run:

- **employees**: Stores employee records
- **users**: Stores user credentials for authentication

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login

### Employees
- `GET /api/employees` - Fetch all employees
- `POST /api/employees` - Add new employee
- `PUT /api/employees/:id` - Update employee
- `DELETE /api/employees/:id` - Delete employee

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DB_HOST` | MySQL server host |
| `DB_USER` | MySQL database user |
| `DB_PASSWORD` | MySQL database password |
| `DB_NAME` | MySQL database name |
| `PORT` | Server port (default: 3000) |
| `JWT_SECRET` | Secret key for JWT token signing |

## Security Notes

⚠️ **Important**: Never commit the `.env` file to version control. The `.gitignore` file is configured to exclude it.

For production deployment:
- Change the `JWT_SECRET` to a strong, unique value
- Use environment-specific configurations
- Enable HTTPS
- Set strong database passwords
- Review CORS settings

## Contributing

Contributions are welcome! Please follow these steps:
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

ISC License

## Support

For issues or questions, please open an issue in the repository.
