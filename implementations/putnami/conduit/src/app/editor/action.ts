import { action } from '@putnami/web';
import { publish } from '../../server/editor';

export default action((ctx) => publish(ctx));
