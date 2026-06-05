import mongoose from 'mongoose';
import app from './app.js';
import { config } from './config/environment.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  try {
    logger.info({ message: 'Starting server bootstrap sequence...' });
    
    // Connect to MongoDB
    await mongoose.connect(config.mongodbUri);
    logger.info('Database connection established successfully.');

    // Sync indexes to remove outdated unique constraints (e.g. orderNumber)
    const { Order } = await import('./models/orderModel.js');
    await Order.syncIndexes();
    logger.info('Database indexes synchronized.');

    // Start HTTP listener
    app.listen(config.port, () => {
      logger.info({
        message: 'Application started successfully.',
        port: config.port,
        environment: config.nodeEnv
      });
    });
  } catch (error: any) {
    logger.error({
      message: 'Critical error during bootstrap sequence. Exiting.',
      error: error.message || error,
      stack: error.stack
    });
    process.exit(1);
  }
}

// Global unhandled rejection trap
process.on('unhandledRejection', (reason: any) => {
  logger.error({
    message: 'Unhandled Promise Rejection detected',
    reason: reason?.message || reason,
    stack: reason?.stack
  });
});

// Global uncaught exception trap
process.on('uncaughtException', (error: Error) => {
  logger.error({
    message: 'Uncaught Exception detected. Shutting down.',
    error: error.message,
    stack: error.stack
  });
  process.exit(1);
});

bootstrap();
