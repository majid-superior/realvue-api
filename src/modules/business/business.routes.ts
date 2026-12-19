import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth';
import { uploadItemVideo } from '../../middleware/upload';
import {
  createItemHandler,
  listBusinessItemsHandler,
  listMyItemsHandler,
} from '../item/item.controller';
import {
  getBusinessByIdHandler,
  getMyBusinessHandler,
  getPublicBusinessByIdHandler,
  regenerateMyBusinessQrHandler,
  updateMyBusinessHandler,
} from './business.controller';

export const businessRouter = Router();

businessRouter.get('/public/:id', getPublicBusinessByIdHandler);

businessRouter.use(requireAuth);

businessRouter.get('/', getMyBusinessHandler);
businessRouter.get('/me', getMyBusinessHandler);
businessRouter.put('/', updateMyBusinessHandler);
businessRouter.patch('/', updateMyBusinessHandler);
businessRouter.post('/qr', regenerateMyBusinessQrHandler);
businessRouter.post('/item', uploadItemVideo, createItemHandler);
businessRouter.get('/items', listMyItemsHandler);
businessRouter.get('/:businessId/items', listBusinessItemsHandler);
businessRouter.get('/:id', getBusinessByIdHandler);
