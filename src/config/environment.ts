import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/multi_courier_platform',
  urbanebolt: {
    apiUrl: process.env.URBANEBOLT_API_URL || 'https://uat.urbanebolt.in/api/v1',
    username: process.env.URBANEBOLT_USERNAME || 'username type here',
    password: process.env.URBANEBOLT_PASSWORD || 'password type here',
  }
};

// Validate critical configurations
if (!config.mongodbUri) {
  throw new Error('Critical configuration error: MONGODB_URI is not defined.');
}

if (!config.urbanebolt.password) {
  throw new Error('Critical configuration error: URBANEBOLT_PASSWORD is not defined.');
}
