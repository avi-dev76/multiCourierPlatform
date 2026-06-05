import swaggerJSDoc from 'swagger-jsdoc';
import { config } from '../config/environment.js';

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Multi-Courier Integration Platform API',
      version: '1.0.0',
      description: 'Unified courier-agnostic shipping integration platform providing manifest creation, cancellation, real-time tracking, and bulk operations.',
      contact: {
        name: 'Logistics Platform Support',
        email: 'support@multi-courier.com'
      }
    },
    servers: [
      {
        url: `http://localhost:${config.port}`,
        description: 'Local Development Server'
      }
    ]
  },
  // Parse JSDocs from routes and swagger schema files
  apis: ['./src/routes/*.ts', './src/routes/*.js', './src/swagger/*.ts', './src/swagger/*.js']
};

export const swaggerSpec = swaggerJSDoc(options);
