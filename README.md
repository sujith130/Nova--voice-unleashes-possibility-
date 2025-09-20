# Voice Gemini Agent - Fullstack Ready-to-Run Starter

This repository contains a fullstack starter for a **Voice Gemini Agent** with enterprise-grade features:

- **frontend/**: React app (voice input, TTS, UI, tools registry, authentication)
- **backend/**: Node + Express server with authentication, rate limiting, and logging

## ✨ Features

### Core Functionality
- 🎤 Browser voice input (Web Speech API) and TTS
- 🧠 Persistent local memory (localStorage)
- 🔧 Dynamic tools registry with validation
- 🌤️ Example API connector (OpenWeather)
- 🔒 Secure server-side LLM calls (Gemini)

### Security & Authentication
- 🔐 JWT-based user authentication
- 🛡️ Rate limiting (general, auth, and AI-specific)
- 🔒 Password hashing with bcrypt
- 🚫 Input validation and sanitization

### Error Handling & Monitoring
- 📊 Comprehensive logging with Winston
- ⚠️ Detailed error handling for voice recognition
- 🌐 Browser compatibility checks
- 📝 Request/response logging

### User Experience
- 🎨 Modern, responsive UI
- 🔄 Real-time system notifications
- 📱 Mobile-friendly design
- 🎯 Tool call validation and error recovery

## 🚀 Quickstart (development)

1. **Clone and setup backend:**
   ```bash
   cd backend
   npm install
   cp env.example .env
   # Edit .env with your GEMINI_API_KEY and JWT_SECRET
   npm run dev
   ```

2. **Setup frontend:**
   ```bash
   cd frontend
   npm install
   cp env.example .env
   # Edit .env with your REACT_APP_WEATHER_API_KEY (optional)
   npm start
   ```

3. **Access the application:**
   - Frontend: http://localhost:3000
   - Backend: http://localhost:4000

## 🔧 Environment Configuration

### Backend (.env)
```env
GEMINI_API_KEY=your_gemini_api_key_here
JWT_SECRET=your_super_secret_jwt_key_here
PORT=4000
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
LOG_LEVEL=info
```

### Frontend (.env)
```env
REACT_APP_BACKEND_URL=http://localhost:4000
REACT_APP_WEATHER_API_KEY=your_openweather_api_key_here
```

## 🏗️ Architecture

### Backend Structure
```
backend/
├── middleware/
│   ├── auth.js          # JWT authentication
│   ├── logger.js        # Winston logging
│   └── rateLimiter.js   # Rate limiting
├── models/
│   └── User.js          # User model with bcrypt
├── logs/                # Log files
└── index.js             # Main server
```

### Frontend Structure
```
frontend/src/
├── components/
│   ├── Auth.jsx                    # Authentication UI
│   ├── BrowserCompatibility.jsx    # Browser checks
│   └── ChatBubble.jsx              # Message display
├── tools/                          # Tool registry
└── App.jsx                         # Main application
```

## 🔒 Security Features

- **Authentication**: JWT tokens with 24h expiration
- **Rate Limiting**: 
  - General: 100 requests/15min
  - Auth: 5 attempts/15min
  - AI: 10 requests/1min
- **Input Validation**: Tool call sanitization
- **Error Handling**: Comprehensive error recovery
- **Logging**: All requests and errors logged

## 🎯 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/user/profile` - Get user profile

### AI Generation
- `POST /api/generate` - Generate AI response (requires auth)

### System
- `GET /health` - Health check

## 🚀 Production Deployment

### Environment Variables
- Set `NODE_ENV=production`
- Use strong `JWT_SECRET`
- Configure proper `FRONTEND_URL`
- Set up log rotation

### Security Considerations
- Use HTTPS in production
- Implement proper CORS policies
- Set up database for user storage
- Add monitoring and alerting
- Implement backup strategies

## 🔮 Next Steps

- [ ] Database integration (PostgreSQL/MongoDB)
- [ ] Firebase for cross-device memory
- [ ] Tool marketplace and plugin validation
- [ ] Real-time collaboration features
- [ ] Advanced analytics and monitoring
- [ ] Multi-language support
- [ ] Voice command customization
