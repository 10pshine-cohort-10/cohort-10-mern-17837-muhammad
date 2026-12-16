import '../setup';
import { expect } from 'chai';
import request from 'supertest';
import app from '../../src/app';

describe('Health & 404 API', () => {
  it('GET /api/health returns 200 with ok status and timestamp', async (): Promise<void> => {
    try {
      const res = await request(app).get('/api/health');

      expect(res.status).to.equal(200);
      expect(res.body.success).to.equal(true);
      expect(res.body.status).to.equal('ok');
      expect(res.body.timestamp).to.be.a('string');
    } catch (err: unknown) {
      throw err;
    }
  });

  it('returns 404 JSON error for unknown routes', async (): Promise<void> => {
    try {
      const res = await request(app).get('/api/does-not-exist');

      expect(res.status).to.equal(404);
      expect(res.body.success).to.equal(false);
      expect(res.body.message).to.include('not found');
    } catch (err: unknown) {
      throw err;
    }
  });
});
