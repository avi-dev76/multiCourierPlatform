import express, { Request, Response, NextFunction } from 'express';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './swagger/swagger.config.js';
import { orderRoutes } from './routes/orderRoutes.js';
import { AppError, NotFoundError, ErrorCode } from './utils/error.js';
import { logger } from './utils/logger.js';

const app = express();

// Standard middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Swagger UI mount
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// API version 1 routing
app.use('/api/v1/orders', orderRoutes);

// Catch-all route handler for undefined paths
app.use((req: Request, res: Response, next: NextFunction) => {
  next(new NotFoundError(`Requested path '${req.originalUrl}' does not exist.`));
});

// Centralized Senior-Level Express Error-Handling Middleware
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof AppError) {
    logger.warn({
      message: err.message,
      errorCode: err.errorCode,
      statusCode: err.statusCode,
      details: err.details,
      path: req.path,
      method: req.method,
      stack: err.stack
    });

    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.errorCode,
        message: err.message,
        details: err.details || null
      }
    });
    return;
  }

  // Handle mongoose validation/cast errors cleanly
  if (err.name === 'ValidationError') {
    logger.warn({ message: 'Mongoose validation error occurred', error: err.message, stack: err.stack, path: req.path, method: req.method });
    res.status(400).json({
      success: false,
      error: {
        code: ErrorCode.VALIDATION_ERROR,
        message: err.message,
        details: err
      }
    });
    return;
  }

  // Fallback for unhandled internal exceptions
  logger.error({
    message: 'Unhandled System Exception',
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });

  res.status(500).json({
    success: false,
    error: {
      code: ErrorCode.INTERNAL_SERVER_ERROR,
      message: 'An unexpected internal system error occurred.',
      details: null
    }
  });
});

export default app;
