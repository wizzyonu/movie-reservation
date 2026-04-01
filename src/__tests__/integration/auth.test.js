// src/__tests__/integration/auth.test.js
import request from 'supertest';
import app from '../../index.js';

describe('Auth API Tests', () => {
  
  it('should return health check', async () => {
    const res = await request(app)
      .get('/health');
    
    expect(res.statusCode).toEqual(200);
    expect(res.body.status).toEqual('ok');
  });

  it('should return 400 if email is invalid', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'invalid', password: 'password123' });
    
    expect(res.statusCode).toEqual(400);
    expect(res.body.success).toBe(false);
  });

  it('should return 400 if password is too short', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'test@example.com', password: '123' });
    
    expect(res.statusCode).toEqual(400);
  });
});