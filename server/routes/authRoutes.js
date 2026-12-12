import express from 'express';
import {
  register,
  login,
  logout,
  getMe,
  getAssignableUsers
} from '../controllers/authController.js';
import { protect, authorize } from '../middleware/auth.js';
import { loginLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', loginLimiter, login);
router.post('/logout', logout);
router.get('/me', protect, getMe);
router.get('/users', protect, authorize('admin'), getAssignableUsers);

export default router;