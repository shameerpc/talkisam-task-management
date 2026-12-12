import express from 'express';
import {
  createTask,
  getTasks,
  updateTaskStatus,
  updateTask,
  deleteTask,
  getTaskStats
} from '../controllers/taskController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/stats', authorize('admin'), getTaskStats);

router
  .route('/')
  .get(getTasks)
  .post(authorize('admin'), createTask);

router.patch('/:id/status', updateTaskStatus);

router
  .route('/:id')
  .put(authorize('admin'), updateTask)
  .delete(authorize('admin'), deleteTask);

export default router;