import swaggerJSDoc from 'swagger-jsdoc';

export const swaggerSpec = swaggerJSDoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Techvant Construction ERP API',
      version: '1.0.0',
      description: 'Centralized REST API for Web Application and Flutter Mobile App',
    },
    servers: [{ url: '/api/v1' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [{ bearerAuth: [] }],
    paths: {
      '/auth/login': { post: { tags: ['Auth'], summary: 'Sign in with email and password' } },
      '/auth/refresh': { post: { tags: ['Auth'], summary: 'Rotate refresh token' } },
      '/auth/me': { get: { tags: ['Auth'], summary: 'Get authenticated user and 12x5 permissions' } },
      '/dashboard/summary': { get: { tags: ['Dashboard'], summary: 'Management KPIs, charts, exceptions' } },
      '/projects': { get: { tags: ['Projects'], summary: 'List projects' }, post: { tags: ['Projects'], summary: 'Create project' } },
      '/sales/ra-bills': { get: { tags: ['Sales'], summary: 'RA Bills register' }, post: { tags: ['Sales'], summary: 'Create RA Bill' } },
      '/purchase/orders': { get: { tags: ['Purchase'], summary: 'PO register' }, post: { tags: ['Purchase'], summary: 'Create PO' } },
      '/purchase/grn/{id}/confirm': { post: { tags: ['Purchase'], summary: 'Confirm GRN and post stock ledger' } },
      '/inventory/items': { get: { tags: ['Inventory'], summary: 'Material Master' }, post: { tags: ['Inventory'], summary: 'Create material' } },
      '/dpr': { get: { tags: ['DPR'], summary: 'Daily Progress Reports' }, post: { tags: ['DPR'], summary: 'Submit DPR' } },
      '/finance/bg': { get: { tags: ['Finance'], summary: 'Bank Guarantees' }, post: { tags: ['Finance'], summary: 'Create BG' } },
      '/mobile/sync': { post: { tags: ['Mobile Sync'], summary: 'Batch idempotent offline sync' } },
    },
  },
  apis: [],
});
