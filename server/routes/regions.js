import { Router } from 'express';
import { listRegions, getRegion, regionsGeoJSON } from '../controllers/regionController.js';

const router = Router();
router.get('/', listRegions);
router.get('/geojson', regionsGeoJSON); // must stay above '/:id'
router.get('/:id', getRegion);

export default router;